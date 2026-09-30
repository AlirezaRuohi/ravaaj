import assert from "node:assert/strict";
import test from "node:test";
import { isGiftReviewStatus, normalizePlusMonthlyPrice, usagePercent } from "./operations";

test("monthly Plus price accepts only bounded non-negative integers", () => {
  assert.equal(normalizePlusMonthlyPrice("250000"), 250000);
  assert.equal(normalizePlusMonthlyPrice(0), 0);
  assert.equal(normalizePlusMonthlyPrice(-1), null);
  assert.equal(normalizePlusMonthlyPrice(12.5), null);
  assert.equal(normalizePlusMonthlyPrice("not-a-number"), null);
});

test("usage percentage is bounded and handles zero limits", () => {
  assert.equal(usagePercent(5, 10), 50);
  assert.equal(usagePercent(12, 10), 100);
  assert.equal(usagePercent(0, 0), 0);
  assert.equal(usagePercent(1, 0), 100);
});

test("gift review queue includes only unresolved review states", () => {
  assert.equal(isGiftReviewStatus("needs_review"), true);
  assert.equal(isGiftReviewStatus("merged_duplicate"), true);
  assert.equal(isGiftReviewStatus("granted"), false);
  assert.equal(isGiftReviewStatus("reviewed"), false);
});
