import assert from "node:assert/strict";
import test from "node:test";
import {
  getRankingArchiveOldestActivityOffset,
  getRankingArchiveRangeMaxOffset,
  isRankingArchiveRange,
} from "../data/ranking-archive-range";

test("archive accepts only supported date ranges", () => {
  for (const value of ["1m", "3m", "6m", "all"]) assert.equal(isRankingArchiveRange(value), true);
  for (const value of [null, "12m", "", "forever", "01m"]) assert.equal(isRankingArchiveRange(value), false);
});

test("archive month ranges are cumulative, bounded and never request all history", () => {
  const now = new Date("2026-10-19T12:00:00Z");
  const one = getRankingArchiveRangeMaxOffset("1m", now);
  const three = getRankingArchiveRangeMaxOffset("3m", now);
  const six = getRankingArchiveRangeMaxOffset("6m", now);
  assert.ok(one !== null && three !== null && six !== null);
  assert.ok(one >= 4 && one <= 6);
  assert.ok(one < three && three < six && six <= 32);
  assert.equal(getRankingArchiveRangeMaxOffset("all", now), null);
});

test("all-time oldest activity is bounded by the earliest weekly period", () => {
  const now = new Date("2026-10-19T12:00:00Z");
  assert.equal(getRankingArchiveOldestActivityOffset(null, now), 0);
  assert.equal(getRankingArchiveOldestActivityOffset(now, now), 0);
  const sixWeeksAgo = new Date(now.getTime() - 6 * 7 * 24 * 60 * 60 * 1000);
  assert.equal(getRankingArchiveOldestActivityOffset(sixWeeksAgo, now), 6);
});
