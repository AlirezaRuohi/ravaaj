import assert from "node:assert/strict";
import test from "node:test";
import { computeWeeklyActivityTrend } from "./weekly-activity-trend";

test("large week-over-week increases are a bounded activity index, not raw growth percent", () => {
  assert.deepEqual(computeWeeklyActivityTrend(80, 10), { growth: 88, growthTrend: "up" });
  assert.deepEqual(computeWeeklyActivityTrend(10, 80), { growth: 88, growthTrend: "down" });
});

test("new activity does not invent a 100 percent growth baseline", () => {
  assert.deepEqual(computeWeeklyActivityTrend(80, 0), { growth: 0, growthTrend: "new" });
  assert.deepEqual(computeWeeklyActivityTrend(0, 0), { growth: 0, growthTrend: "steady" });
});

test("activity index never leaves 0–100, even for unusual or invalid metrics", () => {
  for (const [current, previous] of [[1, 1000000], [1e16, 1], [-10, 100], [NaN, 50], [Infinity, 0], [25.5, 25.5], [0, 8]]) {
    const trend = computeWeeklyActivityTrend(current, previous);
    assert.ok(Number.isInteger(trend.growth));
    assert.ok(trend.growth >= 0 && trend.growth <= 100);
  }
});
