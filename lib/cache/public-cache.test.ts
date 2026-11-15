import assert from "node:assert/strict";
import { before, beforeEach, mock, test } from "node:test";
import { withRequestMemo } from "./request-memo";

let now = 0;
let missingNext = false;
const stored = new Map<string, { value: unknown; until: number; tags: string[] }>();
const invalidations: { tag: string; profile: unknown }[] = [];
let cache: typeof import("./public-discovery");
before(async () => {
  mock.module("next/cache", { namedExports: {
    unstable_cache: (load: (...args: string[]) => Promise<unknown>, parts: string[], options: { revalidate: number; tags: string[] }) => async (...args: string[]) => {
      if (missingNext) throw new Error("Invariant: incrementalCache missing in unstable_cache");
      const key = JSON.stringify([parts, args]);
      const hit = stored.get(key);
      if (hit && hit.until > now) return hit.value;
      const value = await load(...args);
      stored.set(key, { value, until: now + options.revalidate * 1000, tags: options.tags });
      return value;
    },
    revalidateTag: (tag: string, profile: unknown) => {
      invalidations.push({ tag, profile });
      for (const [key, value] of stored) if (value.tags.includes(tag)) stored.delete(key);
    },
  } });
  cache = await import("./public-discovery");
});
beforeEach(() => { now = 0; missingNext = false; stored.clear(); invalidations.length = 0; });

test("shared public snapshots retain data types and cannot be mutated by the preceding reader", async () => {
  let reads = 0;
  const read = cache.publicReadCache("typed", async () => { reads++; return new Map([["p", { score: 1, at: new Date("2026-11-15") }]]); }, 15);
  const first = await withRequestMemo(() => read()); first.get("p")!.score = 100;
  assert.equal((await withRequestMemo(() => read())).get("p")!.score, 1);
  assert.equal(reads, 1);
  now = 15_001; await withRequestMemo(() => read()); assert.equal(reads, 2);
});

test("committed writes expire shared data immediately; rejected writes retain it", async () => {
  let value = "before";
  const read = cache.publicReadCache("invalidation", async () => value);
  assert.equal(await withRequestMemo(() => read()), "before");
  await cache.withPublicDiscoveryMutation(async () => { value = "after"; return new Response(null, { status: 401 }); });
  assert.equal(await withRequestMemo(() => read()), "before"); assert.equal(invalidations.length, 0);
  await cache.withPublicDiscoveryMutation(async () => new Response(null, { status: 200 }));
  assert.equal(await withRequestMemo(() => read()), "after");
  assert.deepEqual(invalidations, [{ tag: cache.PUBLIC_DISCOVERY_TAG, profile: { expire: 0 } }]);
});

test("exceptions after writes still expire public data and propagate the original failure", async () => {
  await assert.rejects(cache.withPublicDiscoveryMutation(async () => { throw new Error("partial failure"); }), /partial failure/);
  assert.equal(invalidations.length, 1);
});

test("public interactions do not evict independent health/schema snapshots", async () => {
  let probes = 0;
  const health = cache.publicReadCache("health", async () => ++probes, 30, ["shared-live-status-v1"]);
  assert.equal(await withRequestMemo(() => health()), 1);
  await cache.withPublicDiscoveryMutation(async () => new Response(null, { status: 200 }));
  assert.equal(await withRequestMemo(() => health()), 1);
  now = 30_001; assert.equal(await withRequestMemo(() => health()), 2);
});

test("large snapshots bypass storage and a missing Next runtime falls back to the real loader", async () => {
  let reads = 0;
  const read = cache.publicReadCache("large", async () => { reads++; return "x".repeat(cache.MAX_PUBLIC_SNAPSHOT_BYTES + 1); });
  assert.equal((await withRequestMemo(() => read())).length, cache.MAX_PUBLIC_SNAPSHOT_BYTES + 1);
  assert.equal(stored.size, 0);
  missingNext = true; await withRequestMemo(() => read()); assert.equal(reads, 2);
});

test("loader failures remain failures and never become successful cached empty results", async () => {
  let reads = 0;
  const read = cache.publicReadCache("failure", async () => { reads++; throw new Error("database down"); });
  await assert.rejects(withRequestMemo(() => read()), /database down/);
  await assert.rejects(withRequestMemo(() => read()), /database down/);
  assert.equal(reads, 2); assert.equal(stored.size, 0);
});
