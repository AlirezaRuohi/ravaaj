import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { scheduleAdminServiceRefresh } from "../services/schedule-admin-refresh.ts";

test("refresh starts after the effect returns and aborts on cleanup", async () => {
  let called = false;
  let refreshSignal;
  let finish;
  const started = new Promise((resolve) => { finish = resolve; });
  const cleanup = scheduleAdminServiceRefresh(async (signal) => {
    called = true;
    refreshSignal = signal;
    finish();
  });
  assert.equal(called, false);
  await started;
  assert.equal(refreshSignal.aborted, false);
  cleanup();
  assert.equal(refreshSignal.aborted, true);
});

test("cleanup before dispatch prevents the stale refresh", async () => {
  let called = false;
  const cleanup = scheduleAdminServiceRefresh(async () => { called = true; });
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(called, false);
});

test("the services panel cancels both effect requests and discards aborted results", () => {
  const panel = readFileSync("app/admin/_components/ServiceManagementClient.tsx", "utf8");
  assert.match(panel, /useEffect\(\(\) => scheduleAdminServiceRefresh\(refresh\), \[refresh\]\)/);
  assert.match(panel, /readJson\("\/api\/admin\/services\?" \+ params\.toString\(\), \{ signal \}\)/);
  assert.match(panel, /readJson\("\/api\/admin\/services\/slots", \{ signal \}\)/);
  assert.match(panel, /if \(signal\?\.aborted\) return;/);
});
