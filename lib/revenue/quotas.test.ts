import assert from "node:assert/strict";
import test from "node:test";
import { isQuotaIncreaseBlocked } from "./quotas";

test("quota blocks only a new increase beyond the plan limit", () => {
  assert.equal(isQuotaIncreaseBlocked({ current: 8, next: 11, limit: 10 }), true);
  assert.equal(isQuotaIncreaseBlocked({ current: 11, next: 12, limit: 10 }), true);
});

test("downgrade overage can remain or shrink without deleting existing data", () => {
  assert.equal(isQuotaIncreaseBlocked({ current: 12, next: 12, limit: 10 }), false);
  assert.equal(isQuotaIncreaseBlocked({ current: 12, next: 10, limit: 10 }), false);
  assert.equal(isQuotaIncreaseBlocked({ current: 12, next: 11, limit: 10 }), false);
});

test("usage at or below the limit remains available", () => {
  assert.equal(isQuotaIncreaseBlocked({ current: 8, next: 10, limit: 10 }), false);
  assert.equal(isQuotaIncreaseBlocked({ current: 3, next: 4, limit: 10 }), false);
});
