import assert from "node:assert/strict";
import test from "node:test";
import { isCronCheckpointFresh } from "./route";

const hour = 60 * 60_000;
const now = Date.UTC(2026, 6, 13, 12);

test("missing cron checkpoint is healthy only during first-run grace", () => {
  assert.equal(isCronCheckpointFresh({ checkpointExists: false, completedAt: null, status: "", anchorCreatedAt: new Date(now - 12 * hour), now, graceHours: 36 }), true);
  assert.equal(isCronCheckpointFresh({ checkpointExists: false, completedAt: null, status: "", anchorCreatedAt: new Date(now - 40 * hour), now, graceHours: 36 }), false);
});

test("cron checkpoint must be recent and successful", () => {
  assert.equal(isCronCheckpointFresh({ checkpointExists: true, completedAt: new Date(now - 2 * hour), status: "healthy", anchorCreatedAt: new Date(0), now, graceHours: 36 }), true);
  assert.equal(isCronCheckpointFresh({ checkpointExists: true, completedAt: new Date(now - 40 * hour), status: "healthy", anchorCreatedAt: new Date(0), now, graceHours: 36 }), false);
  assert.equal(isCronCheckpointFresh({ checkpointExists: true, completedAt: new Date(now - hour), status: "failed", anchorCreatedAt: new Date(0), now, graceHours: 36 }), false);
});
