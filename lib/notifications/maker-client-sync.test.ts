import assert from "node:assert/strict";
import test from "node:test";
import { createMakerActivitySync } from "./maker-client-sync";

test("concurrent consumers share one POST and only newly generated events trigger a refresh", async () => {
  let calls = 0; let changes = 0; let at = 1_000;
  const activity = createMakerActivitySync({ now: () => at, changed: () => { changes++; }, request: (async (url, options) => {
    calls++; assert.equal(url, "/api/me/notifications/sync"); assert.equal(options?.method, "POST");
    await new Promise((resolve) => setImmediate(resolve)); return Response.json({ ok: true, created: calls === 1 ? 2 : 0 });
  }) as typeof fetch });
  await Promise.all([activity.sync(), activity.sync(), activity.sync()]);
  assert.equal(calls, 1); assert.equal(changes, 1);
  await activity.sync(); assert.equal(calls, 1);
  at += 300_001; await activity.sync(); assert.equal(calls, 2); assert.equal(changes, 1);
});

test("failed requests stay independent from inbox reads and use a short retry delay", async () => {
  let calls = 0; let at = 1_000;
  const activity = createMakerActivitySync({ now: () => at, changed: () => assert.fail("failed sync refresh"), request: (async () => {
    calls++; throw new Error("offline");
  }) as typeof fetch });
  await activity.sync(); await activity.sync(); assert.equal(calls, 1);
  at += 30_001; await activity.sync(); assert.equal(calls, 2);
});

test("resetting the session suppresses completion callbacks from an old session", async () => {
  let finish: ((response: Response) => void) | undefined; let changes = 0;
  const activity = createMakerActivitySync({ changed: () => { changes++; }, request: (() => new Promise<Response>((resolve) => { finish = resolve; })) as typeof fetch });
  const pending = activity.sync(); activity.reset();
  finish?.(Response.json({ ok: true, created: 1 })); await pending;
  assert.equal(changes, 0);
});
