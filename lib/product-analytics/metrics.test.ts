import assert from "node:assert/strict";
import test from "node:test";
import { calculateGrowth } from "./metrics";
import type { ProductAnalyticsRange } from "./time";

const range: ProductAnalyticsRange = {
  from: new Date("2026-09-01T00:00:00.000Z"),
  to: new Date("2026-10-01T00:00:00.000Z"),
  previousFrom: new Date("2026-08-02T00:00:00.000Z"),
  previousTo: new Date("2026-09-01T00:00:00.000Z"),
  timezone: "Asia/Tehran",
};

test("does not fabricate a percentage when previous coverage is missing", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 20,
      previous: 0,
      coverageStartAt: new Date("2026-09-10T00:00:00.000Z"),
      range,
    }),
    { state: "insufficient", delta: 20, percent: null },
  );
});

test("marks a product published in the current range as new", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 20,
      previous: 0,
      coverageStartAt: new Date("2026-08-01T00:00:00.000Z"),
      publishedAt: new Date("2026-09-05T00:00:00.000Z"),
      range,
    }),
    { state: "new", delta: 20, percent: null },
  );
});

test("calculates comparable temporal growth", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 120,
      previous: 80,
      coverageStartAt: new Date("2026-07-01T00:00:00.000Z"),
      range,
    }),
    { state: "comparable", delta: 40, percent: 50 },
  );
});


test("does not compare a full current range against a partial previous product lifetime", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 60,
      previous: 10,
      coverageStartAt: new Date("2026-07-01T00:00:00.000Z"),
      publishedAt: new Date("2026-08-20T00:00:00.000Z"),
      range,
    }),
    { state: "insufficient", delta: 50, percent: null },
  );
});

test("marks zero-to-positive as new only when the previous range is actually covered", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 20,
      previous: 0,
      coverageStartAt: new Date("2026-07-01T00:00:00.000Z"),
      publishedAt: new Date("2026-07-01T00:00:00.000Z"),
      range,
    }),
    { state: "new", delta: 20, percent: null },
  );
});

test("keeps a fully-covered zero-to-zero range unchanged", () => {
  assert.deepEqual(
    calculateGrowth({
      current: 0,
      previous: 0,
      coverageStartAt: new Date("2026-07-01T00:00:00.000Z"),
      publishedAt: new Date("2026-07-01T00:00:00.000Z"),
      range,
    }),
    { state: "unchanged", delta: 0, percent: 0 },
  );
});
