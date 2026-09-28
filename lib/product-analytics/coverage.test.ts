import assert from "node:assert/strict";
import test from "node:test";
import {
  coverageStateForRange,
  coverageValue,
} from "./coverage";
import { classifyProductAnalyticsCollectionHealth } from "./health";
import { zonedMidnightToUtc } from "./time";

const d = (value: string) => new Date(value);

test("a later error in the same five-minute bucket is not treated as recovered", () => {
  const health = classifyProductAnalyticsCollectionHealth(
    { accepted: 1, error: 1 },
    {
      ingestionEnabled: true,
      latestAcceptedAt: d("2026-09-28T10:01:00.000Z"),
      latestErrorAt: d("2026-09-28T10:04:00.000Z"),
    },
  );
  assert.equal(health.state, "degraded");
  assert.equal(health.reason, "ingestion_errors");
});

test("a later accepted signal may restore current health without changing historical coverage", () => {
  const health = classifyProductAnalyticsCollectionHealth(
    { accepted: 2, error: 1 },
    {
      ingestionEnabled: true,
      latestAcceptedAt: d("2026-09-28T10:10:00.000Z"),
      latestErrorAt: d("2026-09-28T10:04:00.000Z"),
    },
  );
  assert.equal(health.state, "healthy");

  const coverage = coverageStateForRange({
    dataStartAt: d("2026-09-01T00:00:00.000Z"),
    from: d("2026-09-28T00:00:00.000Z"),
    to: d("2026-09-29T00:00:00.000Z"),
    incidents: [{
      startedAt: d("2026-09-28T10:00:00.000Z"),
      endedAt: d("2026-09-28T10:10:00.000Z"),
      affectsCoverage: true,
    }],
  });
  assert.equal(coverage, "partial");
});

test("historical incident remains partial after it is older than the health window", () => {
  const coverage = coverageStateForRange({
    dataStartAt: d("2026-08-01T00:00:00.000Z"),
    from: d("2026-08-10T00:00:00.000Z"),
    to: d("2026-08-11T00:00:00.000Z"),
    incidents: [{
      startedAt: d("2026-08-10T03:00:00.000Z"),
      endedAt: d("2026-08-10T04:00:00.000Z"),
      affectsCoverage: true,
    }],
  });
  assert.equal(coverage, "partial");
});

test("multiple incidents preserve healthy gaps and do not turn the whole report into no-data", () => {
  const coverage = coverageStateForRange({
    dataStartAt: d("2026-09-01T00:00:00.000Z"),
    from: d("2026-09-10T00:00:00.000Z"),
    to: d("2026-09-11T00:00:00.000Z"),
    incidents: [
      {
        startedAt: d("2026-09-10T01:00:00.000Z"),
        endedAt: d("2026-09-10T02:00:00.000Z"),
        affectsCoverage: true,
      },
      {
        startedAt: d("2026-09-10T18:00:00.000Z"),
        endedAt: d("2026-09-10T19:00:00.000Z"),
        affectsCoverage: true,
      },
    ],
  });
  assert.equal(coverage, "partial");
});

test("a report outside an incident remains complete", () => {
  assert.equal(
    coverageStateForRange({
      dataStartAt: d("2026-09-01T00:00:00.000Z"),
      from: d("2026-09-12T00:00:00.000Z"),
      to: d("2026-09-13T00:00:00.000Z"),
      incidents: [{
        startedAt: d("2026-09-10T01:00:00.000Z"),
        endedAt: d("2026-09-10T02:00:00.000Z"),
        affectsCoverage: true,
      }],
    }),
    "complete",
  );
});

test("an incident covering the whole selected range is no-data", () => {
  assert.equal(
    coverageStateForRange({
      dataStartAt: d("2026-09-01T00:00:00.000Z"),
      from: d("2026-09-10T00:00:00.000Z"),
      to: d("2026-09-11T00:00:00.000Z"),
      incidents: [{
        startedAt: d("2026-09-09T23:00:00.000Z"),
        endedAt: d("2026-09-11T01:00:00.000Z"),
        affectsCoverage: true,
      }],
    }),
    "no_data",
  );
});

test("partial coverage keeps observed values but never invents missing zeroes", () => {
  assert.equal(coverageValue("partial", 7, 0), 7);
  assert.equal(coverageValue("partial", undefined, 0), null);
  assert.equal(coverageValue("no_data", undefined, 0), null);
  assert.equal(coverageValue("complete", undefined, 0), 0);
});

test("Tehran midnight boundaries can split an incident into the correct local day", () => {
  const dayFrom = zonedMidnightToUtc("2026-09-28", "Asia/Tehran");
  const nextDay = zonedMidnightToUtc("2026-09-29", "Asia/Tehran");
  assert.equal(dayFrom.toISOString(), "2026-09-27T20:30:00.000Z");
  assert.equal(nextDay.toISOString(), "2026-09-28T20:30:00.000Z");

  assert.equal(
    coverageStateForRange({
      dataStartAt: d("2026-09-01T00:00:00.000Z"),
      from: dayFrom,
      to: nextDay,
      incidents: [{
        startedAt: d("2026-09-28T20:20:00.000Z"),
        endedAt: d("2026-09-28T20:40:00.000Z"),
        affectsCoverage: true,
      }],
    }),
    "partial",
  );
});


test("equal accepted/error timestamps remain degraded because ordering is ambiguous", () => {
  const health = classifyProductAnalyticsCollectionHealth(
    { accepted: 1, error: 1 },
    {
      ingestionEnabled: true,
      latestAcceptedAt: d("2026-09-28T10:04:00.000Z"),
      latestErrorAt: d("2026-09-28T10:04:00.000Z"),
    },
  );
  assert.equal(health.state, "degraded");
  assert.equal(health.reason, "ingestion_errors");
});

test("current and comparison coverage are evaluated independently", () => {
  const incident = {
    startedAt: d("2026-09-10T02:00:00.000Z"),
    endedAt: d("2026-09-10T03:00:00.000Z"),
    affectsCoverage: true,
  };
  const dataStartAt = d("2026-09-01T00:00:00.000Z");

  const comparison = coverageStateForRange({
    dataStartAt,
    from: d("2026-09-10T00:00:00.000Z"),
    to: d("2026-09-11T00:00:00.000Z"),
    incidents: [incident],
  });
  const current = coverageStateForRange({
    dataStartAt,
    from: d("2026-09-11T00:00:00.000Z"),
    to: d("2026-09-12T00:00:00.000Z"),
    incidents: [incident],
  });

  assert.equal(comparison, "partial");
  assert.equal(current, "complete");
});
