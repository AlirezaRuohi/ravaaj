import assert from "node:assert/strict";
import test from "node:test";
import { iranDayTime, iranLocalToUtc, permittedSlot } from "./availability";

test("Tehran wall-clock converts to UTC without treating client timezone as Iran", () => {
  const value = iranLocalToUtc("2026-11-25", "10:30");
  assert.equal(value?.toISOString(), "2026-11-25T07:00:00.000Z");
  assert.deepEqual(iranDayTime(value!), { day: "2026-11-25", time: "10:30" });
});

test("invalid dates and times cannot create slots", () => {
  assert.equal(iranLocalToUtc("2026-02-30", "10:00"), null);
  assert.equal(iranLocalToUtc("2026-11-25", "25:30"), null);
  assert.equal(iranLocalToUtc("۱۴۰۵-۰۹-۰۴", "10:00"), null);
});

test("availability respects notice and horizon", () => {
  const now = new Date("2026-11-22T00:00:00.000Z");
  assert.equal(permittedSlot(new Date("2026-11-22T01:00:00.000Z"), now), false);
  assert.equal(permittedSlot(new Date("2026-11-23T00:00:00.000Z"), now), true);
  assert.equal(permittedSlot(new Date("2027-06-01T00:00:00.000Z"), now), false);
});
