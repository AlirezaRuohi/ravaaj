import assert from "node:assert/strict";
import test from "node:test";
import { isGrowthActivationBlocked, isSpecialOfferVisible, normalizePerformanceAlertWindow, performanceAlertMatches } from "./growth-policy";

test("activation quota blocks only new activations", () => {
  assert.equal(isGrowthActivationBlocked({ activeCount: 1, limit: 1 }), true);
  assert.equal(isGrowthActivationBlocked({ activeCount: 5, limit: 5 }), true);
  assert.equal(isGrowthActivationBlocked({ activeCount: 5, limit: 5, targetAlreadyActive: true }), false);
});

test("performance alert comparison is deterministic", () => {
  assert.equal(performanceAlertMatches("gte", 10, 10), true);
  assert.equal(performanceAlertMatches("gte", 9, 10), false);
  assert.equal(performanceAlertMatches("lte", 10, 10), true);
  assert.equal(performanceAlertMatches("lte", 11, 10), false);
});

test("performance alert windows are bounded", () => {
  assert.equal(normalizePerformanceAlertWindow(1), 1);
  assert.equal(normalizePerformanceAlertWindow("30"), 30);
  assert.equal(normalizePerformanceAlertWindow(14), 7);
});

test("special offers use inclusive start and exclusive end", () => {
  const offer = { status: "active", startsAt: new Date("2026-10-01T00:00:00Z"), endsAt: new Date("2026-10-02T00:00:00Z") };
  assert.equal(isSpecialOfferVisible(offer, new Date("2026-10-01T00:00:00Z")), true);
  assert.equal(isSpecialOfferVisible(offer, new Date("2026-10-02T00:00:00Z")), false);
});
