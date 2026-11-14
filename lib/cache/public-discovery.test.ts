import assert from "node:assert/strict";
import test from "node:test";
import { createPublicDiscoveryCache, discoveryTag, type DiscoveryCacheBackend } from "./public-discovery-core";

function fixture() {
  const values = new Map<string, { data: unknown; tags: string[] }>();
  let time = 1_000;
  let writes = 0;
  const expired: string[][] = [];
  const backend: DiscoveryCacheBackend = {
    get: async (key) => values.get(key)?.data,
    set: async (key, value, options) => {
      writes++;
      assert.equal(options.ttl, 60);
      values.set(key, { data: JSON.parse(JSON.stringify(value)), tags: options.tags });
    },
    expireTag: async (tags) => {
      expired.push(tags);
      for (const [key, entry] of values) if (entry.tags.some((tag) => tags.includes(tag))) values.delete(key);
    },
  };
  return { backend, cache: createPublicDiscoveryCache(backend, () => time), expired,
    advance: (ms: number) => { time += ms; }, writes: () => writes };
}

test("ranking entries survive JSON caching, hits avoid recomputation and values do not leak mutations", async () => {
  const f = fixture(); let queries = 0;
  const load = async (): Promise<[string, { rank: number }][]> => { queries++; return [["first", { rank: 1 }]]; };
  const first = new Map(await f.cache.read("ranking", "product", load));
  first.get("first")!.rank = 99;
  const second = new Map(await f.cache.read("ranking", "product", load));
  assert.equal(second.get("first")?.rank, 1);
  assert.equal(queries, 1);
  f.advance(60_001);
  await f.cache.read("ranking", "product", load);
  assert.equal(queries, 2);
});

test("simultaneous misses collapse and entity/filter keys stay separate", async () => {
  const f = fixture(); let calls = 0;
  const load = async () => { calls++; await new Promise((resolve) => setImmediate(resolve)); return ["public"]; };
  await Promise.all(Array.from({ length: 30 }, () => f.cache.read("all", "product", load)));
  assert.equal(calls, 1);
  await f.cache.read("all", "need", load);
  await f.cache.read("category:tools", "product", load);
  assert.equal(calls, 3);
});

test("writes invalidate only after commit and failed/denied writes preserve valid cache", async () => {
  const f = fixture(); let version = 1;
  const load = async () => ({ version });
  await f.cache.read("initial", "product", load);
  await assert.rejects(f.cache.mutate(["product"], async () => { throw new Error("rollback"); }));
  await f.cache.mutate(["product"], async () => ({ ok: false }));
  await f.cache.mutate(["product"], async () => ({ ok: true, pendingReview: true }));
  await f.cache.mutate(["product"], async () => ({ ok: true, duplicate: true }));
  await f.cache.mutate(["product"], async () => ({ published: 0 }), (result) => result.published > 0);
  assert.equal(f.expired.length, 0);
  await f.cache.mutate(["product", "product"], async () => {
    assert.equal(f.expired.length, 0);
    version = 2; return { ok: true };
  });
  assert.deepEqual(f.expired, [[discoveryTag("product")]]);
  assert.deepEqual(await f.cache.read("initial", "product", load), { version: 2 });
});

test("a query failure is not cached and cache failures do not undo reads or committed mutations", async () => {
  const f = fixture();
  await assert.rejects(f.cache.read("initial", "need", async () => { throw new Error("database unavailable"); }));
  assert.equal(f.writes(), 0);
  assert.deepEqual(await f.cache.read("initial", "need", async () => ["recovered"]), ["recovered"]);
  const failed = createPublicDiscoveryCache({
    get: async () => { throw new Error("cache unavailable"); },
    set: async () => { throw new Error("cache unavailable"); },
    expireTag: async () => { throw new Error("cache unavailable"); },
  });
  assert.equal(await failed.read("rank", "product", async () => 42), 42);
  assert.deepEqual(await failed.mutate(["product"], async () => ({ ok: true })), { ok: true });
});

test("invalidating during a cold computation prevents that old snapshot being stored again", async () => {
  const f = fixture();
  let finish: (() => void) | undefined;
  const pending = f.cache.read("ranking", "product", async () => {
    await new Promise<void>((resolve) => { finish = resolve; }); return "old";
  });
  await new Promise((resolve) => setImmediate(resolve));
  await f.cache.invalidate(["product"]);
  finish?.(); await pending;
  assert.equal(f.writes(), 0);
  assert.equal(await f.cache.read("ranking", "product", async () => "new"), "new");
});
