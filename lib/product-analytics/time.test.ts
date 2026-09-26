import assert from "node:assert/strict";
import test from "node:test";
import {
  addCalendarDays,
  localDateString,
  parseProductAnalyticsRange,
  zonedMidnightToUtc,
} from "./time";

test("uses complete local days for the default 30-day report", () => {
  const params = new URLSearchParams("timezone=Asia/Tehran");
  const range = parseProductAnalyticsRange(params, new Date("2026-09-26T12:00:00.000Z"));
  assert.equal(range.to.toISOString(), "2026-09-25T20:30:00.000Z");
  assert.equal(range.from.toISOString(), "2026-08-26T20:30:00.000Z");
  assert.equal(range.previousTo.toISOString(), range.from.toISOString());
});

test("converts Tehran local midnight to UTC without a fixed offset in code", () => {
  assert.equal(
    zonedMidnightToUtc("2026-09-26", "Asia/Tehran").toISOString(),
    "2026-09-25T20:30:00.000Z",
  );
});

test("rejects unsupported report timezones", () => {
  assert.throws(
    () => parseProductAnalyticsRange(new URLSearchParams("timezone=Europe/London")),
    /INVALID_TIMEZONE/,
  );
});

test("keeps calendar-day math independent from runtime timezone", () => {
  assert.equal(addCalendarDays("2026-03-01", -1), "2026-02-28");
  assert.equal(localDateString(new Date("2026-09-25T21:00:00.000Z"), "Asia/Tehran"), "2026-09-26");
});
