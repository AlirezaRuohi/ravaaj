import assert from "node:assert/strict";
import test, { after, beforeEach } from "node:test";
import { redis } from "@/lib/redis";
import { prisma } from "@/lib/db/prisma";
import { POST as requestOtp } from "../../app/api/auth/request-otp/route";
import { POST as verifyOtpRoute } from "../../app/api/auth/verify-otp/route";
import { consumeRateLimit } from "@/lib/security/rate-limit";
import { OTP_POLICY, OTP_TIMING_SECONDS } from "@/lib/auth/otp-policy";
import {
  blockOtpSend,
  completeOtpSend,
  createOtp,
  getOtpSendBlock,
  releaseOtpSend,
  reserveOtpSend,
  verifyOtp,
} from "./otp";

type Entry = { value: string; expiresAt: number | null };
const env = process.env as Record<string, string | undefined>;

class FakeRedis {
  private readonly entries = new Map<string, Entry>();
  private now = 0;
  private evalCalls = 0;

  reset() {
    this.entries.clear();
    this.now = 0;
    this.evalCalls = 0;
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
    this.put(name, String(value), seconds);
    return Promise.resolve("OK");
  }

  ttl(key: unknown) {
    return Promise.resolve(this.ttlValue(String(key)));
  }

  pttl(key: unknown) {
    this.removeExpired();
    const entry = this.entries.get(String(key));
    return Promise.resolve(entry?.expiresAt != null ? entry.expiresAt - this.now : entry ? -1 : -2);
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
    this.evalCalls += 1;
    this.removeExpired();
    const keys = args.slice(0, numKeys).map(String);
    const argv = args.slice(numKeys).map(String);

    // createOtp: create a challenge once, then reuse its challengeId + TTL.
    if (script.includes("data.challengeId") && script.includes("codeHash = ARGV[2]")) {
      if (this.entries.has(keys[1])) return Promise.resolve([-1, "", this.ttlValue(keys[1])]);
      const existing = this.entries.get(keys[0]);
      if (existing) {
        const data = JSON.parse(existing.value) as { challengeId?: string };
        if (data.challengeId) return Promise.resolve([0, data.challengeId, Math.max(1, this.ttlValue(keys[0]))]);
      }
      this.put(keys[0], JSON.stringify({ challengeId: argv[0], codeHash: argv[1], attempts: 0 }), Number(argv[2]));
      return Promise.resolve([1, argv[0], Number(argv[2])]);
    }

    if (script.includes("'KEEPTTL'") && script.includes("data.codeHash")) {
      if (this.entries.has(keys[1])) return Promise.resolve([-2, this.ttlValue(keys[1])]);
      const entry = this.entries.get(keys[0]);
      if (!entry) return Promise.resolve([0, 0]);
      const data = JSON.parse(entry.value) as { attempts: number; codeHash: string };
      const matches = data.codeHash === argv[0];
      const limit = Number(argv[1]);
      if (data.attempts >= limit || (!matches && data.attempts + 1 >= limit)) {
        this.entries.delete(keys[0]);
        this.put(keys[1], "1", Number(argv[2]));
        return Promise.resolve([-2, Number(argv[2])]);
      }
      if (!matches) {
        data.attempts += 1;
        entry.value = JSON.stringify(data);
        return Promise.resolve([-1, 0]);
      }
      if (argv[3] === "1") this.entries.delete(keys[0]);
      return Promise.resolve([1, 0]);
    }

    // reserveOtpSend: fixed block/cooldown/uncertainty + delivery budgets + NX lease.
    if (script.includes("shortLimited") && script.includes("KEYS[6]") && script.includes("'NX'")) {
      const [reservationKey, cooldownKey, uncertainKey, shortKey, dailyKey, blockKey] = keys;
      const tokenValue = argv[0];
      const cooldownRepair = Number(argv[1]);
      const uncertainRepair = Number(argv[2]);
      const shortMax = Number(argv[3]);
      const dailyMax = Number(argv[4]);
      const blockRepair = Number(argv[5]);
      const shortRepair = Number(argv[6]);
      const dailyRepair = Number(argv[7]);
      const lease = Number(argv[8]);

      if (this.entries.has(blockKey)) return Promise.resolve([-1, this.activeTtl(blockKey, blockRepair)]);
      if (this.entries.has(uncertainKey)) return Promise.resolve([-2, this.activeTtl(uncertainKey, uncertainRepair)]);
      if (this.entries.has(cooldownKey)) return Promise.resolve([-3, this.activeTtl(cooldownKey, cooldownRepair)]);

      const shortCount = Number(this.entries.get(shortKey)?.value ?? 0);
      const dailyCount = Number(this.entries.get(dailyKey)?.value ?? 0);
      if (shortCount >= shortMax || dailyCount >= dailyMax) {
        let retry = 1;
        if (shortCount >= shortMax) retry = Math.max(retry, this.activeTtl(shortKey, shortRepair));
        if (dailyCount >= dailyMax) retry = Math.max(retry, this.activeTtl(dailyKey, dailyRepair));
        return Promise.resolve([-4, retry]);
      }
      if (this.entries.has(reservationKey)) return Promise.resolve([0, Math.max(1, this.ttlValue(reservationKey))]);
      this.put(reservationKey, tokenValue, lease);
      return Promise.resolve([1, 0]);
    }

    // completeOtpSend: charge budget only for accepted/possibly accepted sends.
    if (script.includes("shortCount = redis.call('INCR', KEYS[4])")) {
      const [reservationKey, cooldownKey, uncertainKey, shortKey, dailyKey] = keys;
      const [token, outcome] = argv;
      if (this.entries.get(reservationKey)?.value !== token) return Promise.resolve(0);
      this.increment(shortKey, Number(argv[3]));
      this.increment(dailyKey, Number(argv[4]));
      if (outcome === "unknown") this.put(uncertainKey, "1", Number(argv[2]));
      else this.put(cooldownKey, "1", Number(argv[5]));
      this.entries.delete(reservationKey);
      return Promise.resolve(1);
    }

    // Fixed manual block: an existing block keeps its original expiry.
    if (script.includes("local existing = redis.call('TTL', KEYS[1])")) {
      const existingTtl = this.ttlValue(keys[0]);
      const requested = Number(argv[0]);
      if (existingTtl !== -2) return Promise.resolve(existingTtl > 0 ? existingTtl : requested);
      this.put(keys[0], "1", requested);
      return Promise.resolve(requested);
    }

    // Application Redis rate limiter: once a fixed-window budget is exhausted,
    // denied requests read the existing deadline without incrementing it.
    if (script.includes("current >= tonumber(ARGV[2])") && script.includes("local count = redis.call('INCR', KEYS[1])")) {
      const windowSeconds = Math.max(1, Number(argv[0] ?? 1));
      const limit = Math.max(1, Number(argv[1] ?? 1));
      const existing = this.entries.get(keys[0]);
      const current = Number(existing?.value ?? 0);
      if (current >= limit) return Promise.resolve([limit + 1, Math.max(1, this.ttlValue(keys[0]))]);
      const next = current + 1;
      this.entries.set(keys[0], {
        value: String(next),
        expiresAt: existing?.expiresAt ?? this.now + windowSeconds * 1000,
      });
      return Promise.resolve([next, Math.max(1, this.ttlValue(keys[0]))]);
    }

    // releaseOtpSend compare-and-delete.
    if (script.includes("redis.call('GET', KEYS[1]) == ARGV[1]") && script.includes("redis.call('DEL', KEYS[1])")) {
      if (this.entries.get(keys[0])?.value === argv[0]) {
        this.entries.delete(keys[0]);
        return Promise.resolve(1);
      }
      return Promise.resolve(0);
    }

    throw new Error(`Unexpected Redis script in OTP test fake: ${script.slice(0, 80)}`);
  }

  getEvalCalls() {
    return this.evalCalls;
  }

  private put(key: string, value: string, seconds: number) {
    this.entries.set(key, {
      value,
      expiresAt: seconds > 0 ? this.now + seconds * 1000 : null,
    });
  }

  private increment(key: string, expirySeconds: number) {
    const existing = this.entries.get(key);
    const next = Number(existing?.value ?? 0) + 1;
    this.entries.set(key, {
      value: String(next),
      expiresAt: existing?.expiresAt ?? this.now + expirySeconds * 1000,
    });
  }

  private activeTtl(key: string, repairSeconds: number) {
    const ttl = this.ttlValue(key);
    if (ttl === -1) {
      const entry = this.entries.get(key);
      if (entry) entry.expiresAt = this.now + repairSeconds * 1000;
      return repairSeconds;
    }
    return ttl === 0 ? 1 : ttl;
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
  pttl: (key: unknown) => unknown;
  get: (key: unknown) => unknown;
  del: (...keys: unknown[]) => unknown;
  eval: (script: string, numKeys: number, ...args: unknown[]) => unknown;
};
const redisMethods = redis as unknown as RedisMethods;
const originalMethods = {
  set: redisMethods.set,
  ttl: redisMethods.ttl,
  pttl: redisMethods.pttl,
  get: redisMethods.get,
  del: redisMethods.del,
  eval: redisMethods.eval,
};

beforeEach(() => {
  fakeRedis.reset();
  redisMethods.set = fakeRedis.set.bind(fakeRedis);
  redisMethods.ttl = fakeRedis.ttl.bind(fakeRedis);
  redisMethods.pttl = fakeRedis.pttl.bind(fakeRedis);
  redisMethods.get = fakeRedis.get.bind(fakeRedis);
  redisMethods.del = fakeRedis.del.bind(fakeRedis);
  redisMethods.eval = fakeRedis.eval.bind(fakeRedis);
});

after(() => {
  redisMethods.set = originalMethods.set;
  redisMethods.ttl = originalMethods.ttl;
  redisMethods.pttl = originalMethods.pttl;
  redisMethods.get = originalMethods.get;
  redisMethods.del = originalMethods.del;
  redisMethods.eval = originalMethods.eval;
});

test("only one concurrent request reserves an OTP provider slot", async () => {
  const reservations = await Promise.all(
    Array.from({ length: 50 }, () => reserveOtpSend("sms:09123456789", 120)),
  );
  assert.equal(reservations.filter((item) => item.acquired).length, 1);
  assert.equal(reservations.filter((item) => !item.acquired).length, 49);
});

test("a reservation can only be released by its owner", async () => {
  const first = await reserveOtpSend("sms:09120000001", 120);
  assert.equal(first.acquired, true);
  if (!first.acquired) return;
  await releaseOtpSend("sms:09120000001", "stale-token");
  assert.equal((await reserveOtpSend("sms:09120000001", 120)).acquired, false);
  await releaseOtpSend("sms:09120000001", first.token);
  assert.equal((await reserveOtpSend("sms:09120000001", 120)).acquired, true);
});

test("manual recipient blocks are absolute and denied traffic never refreshes them", async () => {
  const recipient = "sms:09120000002";
  await blockOtpSend(recipient, 60);
  fakeRedis.advance(30);
  const denied = await reserveOtpSend(recipient, 120);
  assert.equal(denied.acquired, false);
  if (!denied.acquired) {
    assert.equal(denied.reason, "blocked");
    assert.ok(denied.retryAfter <= 30);
  }
  // A second block request also preserves the original deadline.
  const remaining = await blockOtpSend(recipient, 60);
  assert.ok(remaining <= 30);
  fakeRedis.advance(31);
  assert.deepEqual(await getOtpSendBlock(recipient), { blocked: false, retryAfter: 0 });
  assert.equal((await reserveOtpSend(recipient, 120)).acquired, true);
});

test("authentication OTP timing is one clean 90-second lifecycle", async () => {
  assert.equal(OTP_TIMING_SECONDS, 90);
  assert.equal(OTP_POLICY.challengeTtlSeconds, 90);
  assert.equal(OTP_POLICY.resendCooldownSeconds, 90);
  assert.equal(OTP_POLICY.deliveryUncertainSeconds, 90);
  assert.equal(OTP_POLICY.sendReservationSeconds, 90);

  const first = await createOtp("09120000005");
  assert.equal(first.createdNew, true);
  assert.equal(first.expiresIn, 90);
  fakeRedis.advance(89);
  const stillLive = await createOtp("09120000005");
  assert.equal(stillLive.createdNew, false);
  assert.equal(stillLive.code, first.code);
  fakeRedis.advance(2);
  const fresh = await createOtp("09120000005");
  assert.equal(fresh.createdNew, true);
  assert.notEqual(fresh.code, first.code);
});

test("the fourth wrong OTP locks verification and resend for two minutes", async () => {
  const identifier = "09120001234";
  const { code } = await createOtp(identifier);
  const wrongCode = code === "11111" ? "22222" : "11111";
  const request = (operation: "request" | "verify", value?: string) => new Request(`http://localhost/api/auth/${operation}-otp`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.214" },
    body: JSON.stringify({ identifier, channel: "sms", code: value }),
  });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const wrong = await verifyOtpRoute(request("verify", wrongCode));
    assert.equal(wrong.status, 400);
    assert.equal((await wrong.json()).code, "OTP_INVALID_CODE");
  }

  const locked = await verifyOtpRoute(request("verify", wrongCode));
  assert.equal(locked.status, 429);
  assert.equal(locked.headers.get("Retry-After"), "120");
  assert.equal((await locked.json()).code, "OTP_VERIFICATION_LOCKED");
  await assert.rejects(createOtp(identifier), { name: "OtpVerificationLockedError" });

  fakeRedis.advance(91);
  const resend = await requestOtp(request("request"));
  assert.equal(resend.status, 429);
  assert.equal(resend.headers.get("Retry-After"), "29");
  assert.equal((await resend.json()).code, "OTP_VERIFICATION_LOCKED");
  const correctDuringLock = await verifyOtpRoute(request("verify", code));
  assert.equal(correctDuringLock.status, 429);
  assert.equal(correctDuringLock.headers.get("Retry-After"), "29");

  const other = "09120001235";
  const otherOtp = await createOtp(other);
  assert.deepEqual(await verifyOtp(other, otherOtp.code), { ok: true });
  fakeRedis.advance(29);
  const expired = await verifyOtp(identifier, code);
  assert.ok(!expired.ok && expired.reason === "expired");
  const fresh = await createOtp(identifier);
  assert.deepEqual(await verifyOtp(identifier, fresh.code), { ok: true });
});

test("accepted sends create a fixed 90-second cooldown that rejected retries do not extend", async () => {
  const recipient = "sms:09120000003";
  const first = await reserveOtpSend(recipient);
  assert.equal(first.acquired, true);
  if (!first.acquired) return;
  await completeOtpSend(recipient, first.token, "accepted");

  fakeRedis.advance(45);
  const denied = await reserveOtpSend(recipient);
  assert.equal(denied.acquired, false);
  if (!denied.acquired) {
    assert.equal(denied.reason, "cooldown");
    assert.ok(denied.retryAfter <= 45);
  }
  // Repeated denied requests do not touch the deadline.
  await Promise.all(Array.from({ length: 20 }, () => reserveOtpSend(recipient)));
  fakeRedis.advance(46);
  assert.equal((await reserveOtpSend(recipient)).acquired, true);
});

test("recipient budget counts completed deliveries rather than incoming requests", async () => {
  const recipient = "sms:09120000004";
  for (let sent = 0; sent < OTP_POLICY.recipientShortLimit; sent += 1) {
    const reservation = await reserveOtpSend(recipient);
    assert.equal(reservation.acquired, true);
    if (!reservation.acquired) return;
    await completeOtpSend(recipient, reservation.token, "accepted");
    // Hammering during cooldown must not consume extra delivery budget.
    await Promise.all(Array.from({ length: 20 }, () => reserveOtpSend(recipient)));
    fakeRedis.advance(OTP_TIMING_SECONDS + 1);
  }
  const limited = await reserveOtpSend(recipient);
  assert.equal(limited.acquired, false);
  if (!limited.acquired) assert.equal(limited.reason, "recipient-limit");
});

test("distributed rate-limit denials are cached locally and stop repeated Redis calls", async () => {
  const namespace = `otp-cost-test-${Date.now()}`;
  const identifier = "203.0.113.90";
  const first = await consumeRateLimit({ namespace, identifier, limit: 1, windowSeconds: 120 });
  assert.equal(first.allowed, true);
  const second = await consumeRateLimit({ namespace, identifier, limit: 1, windowSeconds: 120 });
  assert.equal(second.allowed, false);
  const callsAfterRedisDenial = fakeRedis.getEvalCalls();

  const repeated = await Promise.all(
    Array.from({ length: 25 }, () => consumeRateLimit({ namespace, identifier, limit: 1, windowSeconds: 120 })),
  );
  assert.ok(repeated.every((item) => !item.allowed));
  assert.equal(fakeRedis.getEvalCalls(), callsAfterRedisDenial);
});

test("request-otp sends once under a 50-request burst without globally blocking the victim", async (t) => {
  // This unit test exercises throttling, not a live account lookup.
  const originalFindUnique = prisma.user.findUnique;
  prisma.user.findUnique = (async () => null) as unknown as typeof originalFindUnique;
  t.after(() => { prisma.user.findUnique = originalFindUnique; });
  const previousExposeDevOtp = process.env.AUTH_EXPOSE_DEV_OTP;
  const previousNodeEnv = process.env.NODE_ENV;
  process.env.AUTH_EXPOSE_DEV_OTP = "true";
  env.NODE_ENV = "test";
  try {
    const request = () => requestOtp(new Request("http://localhost/api/auth/request-otp", {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": "198.51.100.240" },
      body: JSON.stringify({ identifier: "09123334444", channel: "sms" }),
    }));

    const responses = await Promise.all(Array.from({ length: 50 }, request));
    const statuses = responses.map((response) => response.status);
    assert.equal(statuses.filter((status) => status === 200).length, 1);
    assert.equal(statuses.filter((status) => status === 429).length, 49);
    assert.deepEqual(await getOtpSendBlock("sms:09123334444"), { blocked: false, retryAfter: 0 });
  } finally {
    if (previousExposeDevOtp === undefined) delete process.env.AUTH_EXPOSE_DEV_OTP;
    else process.env.AUTH_EXPOSE_DEV_OTP = previousExposeDevOtp;
    if (previousNodeEnv === undefined) delete env.NODE_ENV;
    else env.NODE_ENV = previousNodeEnv;
  }
});
