import assert from "node:assert/strict";
import test from "node:test";
import { runThrottledMakerSync, type MakerSyncStore } from "./maker-sync-policy";

function fixture() {
  const completed = new Map<string, number>();
  const leases = new Map<string, string>();
  let at = 1_000;
  const store: MakerSyncStore = {
    lastSuccess: async (id) => completed.get(id) ?? null,
    claim: async (id, token) => { if (leases.has(id)) return false; leases.set(id, token); return true; },
    complete: async (id, value) => { completed.set(id, value); },
    release: async (id, token) => { if (leases.get(id) === token) leases.delete(id); },
  };
  return { store, completed, leases, now: () => at, advance: (ms: number) => { at += ms; } };
}

test("successful sync is throttled per user and becomes eligible after five minutes", async () => {
  const f = fixture(); let calls = 0;
  const sync = async () => { calls++; return 2; };
  assert.deepEqual(await runThrottledMakerSync("a", f.store, sync, "token", f.now), { status: "synced", created: 2 });
  assert.equal((await runThrottledMakerSync("a", f.store, sync, "token", f.now)).status, "recent");
  await runThrottledMakerSync("b", f.store, sync, "other", f.now);
  assert.equal(calls, 2);
  f.advance(300_001);
  await runThrottledMakerSync("a", f.store, sync, "later", f.now);
  assert.equal(calls, 3);
});

test("concurrent tabs share a lease and cannot duplicate reconciliation", async () => {
  const f = fixture(); let calls = 0; let done: (() => void) | undefined;
  const sync = async () => { calls++; await new Promise<void>((resolve) => { done = resolve; }); return 1; };
  const first = runThrottledMakerSync("a", f.store, sync, "first", f.now);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal((await runThrottledMakerSync("a", f.store, sync, "second", f.now)).status, "running");
  done?.(); await first;
  assert.equal(calls, 1); assert.equal(f.leases.size, 0);
});

test("failed sync releases its lease and never records a successful checkpoint", async () => {
  const f = fixture();
  await assert.rejects(runThrottledMakerSync("a", f.store, async () => { throw new Error("database failed"); }, "failed", f.now));
  assert.equal(f.leases.size, 0); assert.equal(f.completed.size, 0);
  assert.equal((await runThrottledMakerSync("a", f.store, async () => 0, "retry", f.now)).status, "synced");
});
