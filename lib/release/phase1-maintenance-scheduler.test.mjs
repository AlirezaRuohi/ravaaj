import assert from "node:assert/strict";
import test from "node:test";
import { runDailyMaintenanceJob } from "../../scripts/run-daily-maintenance-job.mjs";

const origin = "https://staging.example.test";
const secret = "staging-fixture-cron-secret";
const healthy = { ok: true, skipped: false, status: "healthy" };

test("scheduler calls the existing authenticated route, once and without following redirects", async () => {
  const calls = [];
  const result = await runDailyMaintenanceJob({
    origin, secret,
    fetcher: async (url, init) => {
      calls.push([url.href, init.method, init.headers.authorization, init.redirect]);
      assert.ok(init.signal instanceof AbortSignal);
      return Response.json(healthy);
    },
  });
  assert.deepEqual(result, { ok: true, status: "healthy" });
  assert.deepEqual(calls, [[`${origin}/api/cron/daily-maintenance`, "GET", `Bearer ${secret}`, "error"]]);
});

test("wrong origin or missing secret stops before network access", async () => {
  const fetcher = async () => assert.fail("unexpected network access");
  for (const url of ["http://example.test", "https://example.test/other", "https://user@example.test", "https://example.test/?q=1"]) {
    assert.equal((await runDailyMaintenanceJob({ origin: url, secret, fetcher })).status, "invalid-origin");
  }
  assert.equal((await runDailyMaintenanceJob({ origin, secret: " ", fetcher })).status, "missing-or-invalid-secret");
});

test("overlap, partial work, exhausted budget and proxy responses do not count as success", async () => {
  const cases = [
    [Response.json({ ok: true, skipped: true }, { status: 202 }), "already-running"],
    [Response.json({ ok: false, status: "partial" }), "partial"],
    [Response.json({ ok: true, skipped: false, status: "budget-limited" }), "budget-limited"],
    [new Response("<html>upstream</html>"), "unconfirmed"],
    [new Response(null, { status: 401 }), "http-401"],
    [new Response(null, { status: 503 }), "http-503"],
  ];
  for (const [response, status] of cases) {
    assert.deepEqual(await runDailyMaintenanceJob({ origin, secret, fetcher: async () => response }), { ok: false, status });
  }
});

test("connection failures yield a bounded status without revealing a sensitive cause", async () => {
  const result = await runDailyMaintenanceJob({
    origin, secret, fetcher: async () => { throw new Error(secret); },
  });
  assert.deepEqual(result, { ok: false, status: "request-failed" });
});
