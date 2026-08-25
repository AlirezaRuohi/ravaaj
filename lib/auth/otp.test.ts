import assert from "node:assert/strict";
import test, { after, beforeEach } from "node:test";
import { redis } from "@/lib/redis";
import { POST as requestOtp } from "../../app/api/auth/request-otp/route";
import {
  OTP_SEND_BLOCK_SECONDS,
  blockOtpSend,
  getOtpSendBlock,
  releaseOtpSend,
  reserveOtpSend,
} from "./otp";

type Entry = { value: string; expiresAt: number | null };

// Next.js types `process.env.NODE_ENV` as read-only, so the delivery-path
// overrides below go through a mutable view of the same object.
const env = process.env as Record<string, string | undefined>;

/**
 * The OTP primitives only need a handful of Redis commands. Keeping this
 * fake local makes the concurrency tests deterministic and independent of a
 * developer's Docker/Redis setup.
 */
class FakeRedis {
  private readonly entries = new Map<string, Entry>();
  private now = 0;

  reset() {
    this.entries.clear();
    this.now = 0;
  }

  advance(seconds: number) {
    this.now += seconds * 1000;
    this.removeExpired();
  }

  set(key: unknown, value: unknown, ...args: unknown[]) {
    this.removeExpired();
    const name = String(key);
    if (args.includes("NX") && this.entries.has(name)) return Promise.resolve(null);

    const exIndex = args.indexOf("EX");
    const seconds = exIndex >= 0 ? Number(args[exIndex + 1]) : 0;
    this.entries.set(name, {
      value: String(value),
      expiresAt: seconds > 0 ? this.now + seconds * 1000 : null,
    });
    return Promise.resolve("OK");
  }

  ttl(key: unknown) {
    this.removeExpired();
    const entry = this.entries.get(String(key));
    if (!entry) return Promise.resolve(-2);
    if (entry.expiresAt === null) return Promise.resolve(-1);
    return Promise.resolve(Math.max(0, Math.ceil((entry.expiresAt - this.now) / 1000)));
  }

  get(key: unknown) {
    this.removeExpired();
    return Promise.resolve(this.entries.get(String(key))?.value ?? null);
  }

  del(...keys: unknown[]) {
    this.removeExpired();
    let deleted = 0;
    for (const key of keys) {
      if (this.entries.delete(String(key))) deleted += 1;
    }
    return Promise.resolve(deleted);
  }

  eval(script: string, numKeys: number, ...args: unknown[]) {
    this.removeExpired();
    const key = String(args[0]);

    // reserveOtpSend checks the abuse block and acquires the send slot in one
    // Lua transaction. Model the same atomic decision in the fake Redis.
    if (script.includes("redis.call('EXISTS', KEYS[2])") && script.includes("'NX'")) {
      const blockKey = String(args[1]);
      const token = String(args[2]);
      const ttlSeconds = Math.max(1, Number(args[3] ?? 1));
      const blockSeconds = Math.max(1, Number(args[4] ?? 1));
      if (this.entries.has(blockKey)) {
        this.entries.set(blockKey, {
          value: "1",
          expiresAt: this.now + blockSeconds * 1000,
        });
        return Promise.resolve([-1, blockSeconds]);
      }

      const current = this.entries.get(key);
      if (current) {
        return Promise.resolve([0, Math.max(1, this.ttlValue(key))]);
      }

      this.entries.set(key, {
        value: token,
        expiresAt: this.now + ttlSeconds * 1000,
      });
      return Promise.resolve([1, 0]);
    }

    if (script.includes("redis.call('INCR'")) {
      const current = Number(this.entries.get(key)?.value ?? 0) + 1;
      const existing = this.entries.get(key);
      const windowSeconds = Math.max(1, Number(args[numKeys] ?? 1));
      this.entries.set(key, {
        value: String(current),
        expiresAt: existing?.expiresAt ?? this.now + windowSeconds * 1000,
      });
      return Promise.resolve([current, Math.max(1, Math.ceil(((existing?.expiresAt ?? this.now + windowSeconds * 1000) - this.now) / 1000))]);
    }

    // releaseOtpSend uses a compare-and-delete Lua script. Model that script
    // atomically so a stale request cannot release a newer reservation.
    if (script.includes("ARGV[1]") && script.includes("redis.call('GET'")) {
      const expectedToken = String(args[numKeys]);
      const current = this.entries.get(key)?.value;
      if (current === expectedToken) {
        this.entries.delete(key);
        return Promise.resolve(1);
      }
      return Promise.resolve(0);
    }

    throw new Error("Unexpected Redis script in OTP test fake");
  }

  setRemainingMilliseconds(keyFragment: string, milliseconds: number) {
    const match = [...this.entries.entries()].find(([name]) => name.includes(keyFragment));
    if (!match) throw new Error(`Missing fake Redis key containing ${keyFragment}`);
    match[1].expiresAt = this.now + milliseconds;
  }

  private removeExpired() {
    for (const [key, entry] of this.entries) {
      if (entry.expiresAt !== null && entry.expiresAt <= this.now) this.entries.delete(key);
    }
  }

  private ttlValue(key: string) {
    this.removeExpired();
    const entry = this.entries.get(key);
    if (!entry) return -2;
    if (entry.expiresAt === null) return -1;
    return Math.max(0, Math.ceil((entry.expiresAt - this.now) / 1000));
  }
}

const fakeRedis = new FakeRedis();
type RedisMethods = {
  set: (key: unknown, value: unknown, ...args: unknown[]) => unknown;
  ttl: (key: unknown) => unknown;
  get: (key: unknown) => unknown;
  del: (...keys: unknown[]) => unknown;
  eval: (script: string, numKeys: number, ...args: unknown[]) => unknown;
};
const redisMethods = redis as unknown as RedisMethods;
const originalMethods = {
  set: redisMethods.set,
  ttl: redisMethods.ttl,
  get: redisMethods.get,
  del: redisMethods.del,
  eval: redisMethods.eval,
};

beforeEach(() => {
  fakeRedis.reset();
  redisMethods.set = fakeRedis.set.bind(fakeRedis);
  redisMethods.ttl = fakeRedis.ttl.bind(fakeRedis);
  redisMethods.get = fakeRedis.get.bind(fakeRedis);
  redisMethods.del = fakeRedis.del.bind(fakeRedis);
  redisMethods.eval = fakeRedis.eval.bind(fakeRedis);
});

after(() => {
  redisMethods.set = originalMethods.set;
  redisMethods.ttl = originalMethods.ttl;
  redisMethods.get = originalMethods.get;
  redisMethods.del = originalMethods.del;
  redisMethods.eval = originalMethods.eval;
});

test("only one concurrent request reserves an OTP send slot", async () => {
  const reservations = await Promise.all(
    Array.from({ length: 50 }, () => reserveOtpSend("09123456789", 60)),
  );

  assert.equal(reservations.filter((item) => item.acquired).length, 1);
  assert.equal(reservations.filter((item) => !item.acquired).length, 49);
  assert.ok(reservations.filter((item) => !item.acquired).every((item) => item.retryAfter > 0));
});

test("a reservation can only be released by its owner", async () => {
  const first = await reserveOtpSend("09120000001", 60);
  assert.equal(first.acquired, true);
  if (!first.acquired) return;

  await releaseOtpSend("09120000001", "stale-token");
  assert.equal((await reserveOtpSend("09120000001", 60)).acquired, false);

  await releaseOtpSend("09120000001", first.token);
  assert.equal((await reserveOtpSend("09120000001", 60)).acquired, true);
});

test("an abuse block outlives the five-minute OTP", async () => {
  const identity = "09120000002";
  assert.ok(OTP_SEND_BLOCK_SECONDS >= 15 * 60);
  assert.deepEqual(await getOtpSendBlock(identity), { blocked: false, retryAfter: 0 });

  const ttl = await blockOtpSend(identity);
  assert.ok(ttl >= 15 * 60);
  const active = await getOtpSendBlock(identity);
  assert.equal(active.blocked, true);
  assert.ok(active.retryAfter > 0);

  // The block must still be active when the default five-minute OTP would
  // have expired; this is the regression that previously caused a new SMS.
  fakeRedis.advance(5 * 60);
  const afterOtpExpiry = await getOtpSendBlock(identity);
  assert.equal(afterOtpExpiry.blocked, true);
  assert.ok(afterOtpExpiry.retryAfter > 0);
});

test("a block is renewed atomically even during its final subsecond", async () => {
  const identity = "09120000003";
  await blockOtpSend(identity, 60);
  fakeRedis.setRemainingMilliseconds(":block", 500);

  const visible = await getOtpSendBlock(identity);
  assert.equal(visible.blocked, true);

  const reservation = await reserveOtpSend(identity, 60);
  assert.equal(reservation.acquired, false);
  if (reservation.acquired) return;
  assert.equal(reservation.reason, "blocked");
  assert.equal(reservation.retryAfter, OTP_SEND_BLOCK_SECONDS);
});

test("request-otp sends once and blocks a concurrent abuse burst", async () => {
  const previousExposeDevOtp = process.env.AUTH_EXPOSE_DEV_OTP;
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.AUTH_EXPOSE_DEV_OTP = "true";
  // Vercel runs the unit suite during a production build. Keep this test on
  // the explicit development delivery path so it never calls SMS.ir.
  env.NODE_ENV = "test";
  try {
    const request = () => requestOtp(new Request("http://localhost/api/auth/request-otp", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.24" },
      body: JSON.stringify({ identifier: "09123334444", channel: "sms" }),
    }));

    const responses = await Promise.all(Array.from({ length: 50 }, request));
    const statuses = responses.map((response) => response.status);
    assert.equal(statuses.filter((status) => status === 200).length, 1);
    assert.equal(statuses.filter((status) => status === 429).length, 49);

    const blocked = await request();
    assert.equal(blocked.status, 429);
    assert.equal(Number((await blocked.json()).retryAfter), OTP_SEND_BLOCK_SECONDS);
    assert.equal((await getOtpSendBlock("09123334444")).blocked, true);

    // The OTP itself expires after five minutes, but an abuse block must not
    // disappear with it and allow the provider to be called again.
    fakeRedis.advance(5 * 60);
    assert.equal((await getOtpSendBlock("09123334444")).blocked, true);
    const stillBlocked = await request();
    assert.equal(stillBlocked.status, 429);
    assert.equal(Number((await stillBlocked.json()).retryAfter), OTP_SEND_BLOCK_SECONDS);

    // The retry above refreshes the deny window. Even after the original
    // fifteen-minute block would have elapsed, another retry must not reopen
    // the provider and send a second OTP.
    fakeRedis.advance(10 * 60);
    const afterOriginalBlockWindow = await request();
    assert.equal(afterOriginalBlockWindow.status, 429);
    assert.equal(Number((await afterOriginalBlockWindow.json()).retryAfter), OTP_SEND_BLOCK_SECONDS);
  } finally {
    if (previousExposeDevOtp === undefined) delete process.env.AUTH_EXPOSE_DEV_OTP;
    else process.env.AUTH_EXPOSE_DEV_OTP = previousExposeDevOtp;
    if (previousNodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previousNodeEnv;
  }
});

test("an exhausted IP limit does not globally block a victim identity", async () => {
  const previousExposeDevOtp = process.env.AUTH_EXPOSE_DEV_OTP;
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.AUTH_EXPOSE_DEV_OTP = "true";
  env.NODE_ENV = "test";
  try {
    const request = (identifier: string) => requestOtp(new Request("http://localhost/api/auth/request-otp", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.44" },
      body: JSON.stringify({ identifier, channel: "sms" }),
    }));

    for (let index = 0; index < 12; index += 1) {
      const response = await request(`0912${String(index).padStart(7, "0")}`);
      assert.equal(response.status, 200);
    }

    const victim = "09129999999";
    const limited = await request(victim);
    assert.equal(limited.status, 429);
    assert.deepEqual(await getOtpSendBlock(victim), { blocked: false, retryAfter: 0 });
  } finally {
    if (previousExposeDevOtp === undefined) delete process.env.AUTH_EXPOSE_DEV_OTP;
    else process.env.AUTH_EXPOSE_DEV_OTP = previousExposeDevOtp;
    if (previousNodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previousNodeEnv;
  }
});
