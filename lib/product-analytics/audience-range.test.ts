import assert from "node:assert/strict";
import { test } from "node:test";
import { parseAudiencePage, parseAudienceReportRange } from "./audience-range";
import { localDateString } from "./time";

const now = new Date("2026-10-19T08:00:00.000Z");
const local = (date: Date) => localDateString(date, "Asia/Tehran");

test("default audience history includes current day and 30 consecutive local calendar days", () => {
  const range = parseAudienceReportRange(new URLSearchParams(), now);
  assert.equal(local(range.from), "2026-09-20");
  assert.equal(local(range.to), "2026-10-20");
  assert.equal(range.previousTo.getTime(), range.from.getTime());
});

test("end date is inclusive, and a single start or end date remains a usable filter", () => {
  const endOnly = parseAudienceReportRange(new URLSearchParams({ to: "2026-10-18" }), now);
  assert.equal(local(endOnly.from), "2026-09-19");
  assert.equal(local(endOnly.to), "2026-10-19");
  const startOnly = parseAudienceReportRange(new URLSearchParams({ from: "2026-10-17" }), now);
  assert.equal(local(startOnly.from), "2026-10-17");
  assert.equal(local(startOnly.to), "2026-10-20");
  const both = parseAudienceReportRange(new URLSearchParams({ from: "2026-10-18", to: "2026-10-18" }), now);
  assert.equal(local(both.from), "2026-10-18");
  assert.equal(local(both.to), "2026-10-19");
});

test("invalid, reversed and overlong ranges fail closed", () => {
  for (const params of [
    { from: "2026-02-30" },
    { to: "invalid" },
    { from: "2026-10-20", to: "2026-10-19" },
    { from: "2024-01-01", to: "2026-10-19" },
    { from: "2026-10-01T00:00:00Z" },
  ]) {
    const search = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") search.set(key, value);
    }
    assert.throws(() => parseAudienceReportRange(search, now), /INVALID_DATE_RANGE/);
  }
});

test("pagination never accepts zero, non-integers or unsafe page numbers", () => {
  for (const input of [null, "", "0", "-5", "1.2", "NaN", "999999999999999999999999"]) {
    assert.equal(parseAudiencePage(input), 1);
  }
  assert.equal(parseAudiencePage("5"), 5);
  assert.equal(parseAudiencePage("10001"), 10_000);
});
