import assert from "node:assert/strict";
import test from "node:test";
import { dailyMaintenanceWindow } from "./schedule";

test("the maintenance window follows the daily UTC schedule across midnight", () => {
  const before = dailyMaintenanceWindow(new Date("2026-12-06T02:22:59Z"));
  assert.equal(before.dueAt.toISOString(), "2026-12-05T02:23:00.000Z");
  assert.equal(before.nextRunAt.toISOString(), "2026-12-06T02:23:00.000Z");

  const after = dailyMaintenanceWindow(new Date("2026-12-06T02:23:00Z"));
  assert.equal(after.dueAt.toISOString(), "2026-12-06T02:23:00.000Z");
  assert.equal(after.nextRunAt.toISOString(), "2026-12-07T02:23:00.000Z");
});
