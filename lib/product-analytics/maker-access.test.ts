import assert from "node:assert/strict";
import test from "node:test";
import {
  MakerAnalyticsRangeError,
  makerAnalyticsComparisonAvailable,
  makerAnalyticsRangeForDays,
  resolveMakerAnalyticsDays,
} from "./maker-access";

test("free analytics history clamps to 30 days", () => {
  assert.deepEqual(
    resolveMakerAnalyticsDays({ requested: "90", maxDays: 30 }),
    { requested: 90, effective: 30, clamped: true, maxDays: 30 },
  );
});

test("plus analytics allows the 365 day preset", () => {
  assert.deepEqual(
    resolveMakerAnalyticsDays({ requested: "365", maxDays: 365 }),
    { requested: 365, effective: 365, clamped: false, maxDays: 365 },
  );
});

test("strict history guard rejects requests beyond the current plan", () => {
  assert.throws(
    () => resolveMakerAnalyticsDays({ requested: "365", maxDays: 30, strict: true }),
    (error) => error instanceof MakerAnalyticsRangeError
      && error.requestedDays === 365
      && error.maxDays === 30,
  );
});

test("maker analytics range supports 365 days without widening the admin default", () => {
  const now = new Date("2026-09-30T12:00:00.000Z");
  const range = makerAnalyticsRangeForDays(365, now);
  assert.equal((range.to.getTime() - range.from.getTime()) / 86_400_000, 365);
});


test("maker ranges end at the start of the current Tehran day", () => {
  const now = new Date("2026-09-30T12:00:00.000Z");
  const range = makerAnalyticsRangeForDays(30, now);
  assert.equal(range.to.toISOString(), "2026-09-29T20:30:00.000Z");
  assert.ok(range.to.getTime() < now.getTime());
});

test("comparison never reaches behind the plan history boundary", () => {
  assert.equal(makerAnalyticsComparisonAvailable({ selectedDays: 7, historyDays: 30 }), true);
  assert.equal(makerAnalyticsComparisonAvailable({ selectedDays: 30, historyDays: 30 }), false);
  assert.equal(makerAnalyticsComparisonAvailable({ selectedDays: 180, historyDays: 365 }), true);
  assert.equal(makerAnalyticsComparisonAvailable({ selectedDays: 365, historyDays: 365 }), false);
});
