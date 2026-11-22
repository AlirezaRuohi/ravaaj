import assert from "node:assert/strict";
import test from "node:test";
import { automaticAvailableDays, automaticSlotForDayTime, automaticSlotFromId, automaticSlotsForDay, iranDayTime, iranLocalToUtc, permittedSlot } from "./availability";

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


test("default consultation slots cover every half-hour of a future Tehran day", () => {
  const now = new Date("2026-11-22T07:00:00.000Z");
  const slots = automaticSlotsForDay("2026-11-23", now);
  assert.equal(slots.length, 48);
  assert.equal(slots[0].time, "00:00");
  assert.equal(slots[47].time, "23:30");
  assert.equal(slots[0].id, "auto-2026-11-23-00:00");
  assert.equal(slots[0].endsAt.getTime() - slots[0].startsAt.getTime(), 30 * 60_000);
  assert.deepEqual(automaticSlotFromId(slots[0].id, now), slots[0]);
});

test("default intervals enforce the booking notice, horizon, and exact half-hour alignment", () => {
  const now = new Date("2026-11-22T07:00:00.000Z");
  assert.equal(automaticSlotForDayTime("2026-11-22", "12:00", now), null);
  assert.ok(automaticSlotForDayTime("2026-11-22", "12:30", now));
  assert.equal(automaticSlotForDayTime("2026-11-22", "12:15", now), null);
  assert.equal(automaticSlotForDayTime("2027-06-01", "10:30", now), null);
  assert.equal(automaticSlotFromId("auto-2026-02-30-10:00", now), null);
  assert.equal(automaticSlotFromId("auto-2026-11-23-10:45", now), null);
  assert.equal(automaticSlotFromId("auto-2026-11-23-10:30-extra", now), null);
});

test("default calendar exposes eligible Tehran dates without constructing or writing rows", () => {
  const now = new Date("2026-11-22T07:00:00.000Z");
  const days = automaticAvailableDays(now);
  assert.ok(days.length >= 89 && days.length <= 91);
  assert.equal(days[0], "2026-11-22");
  assert.ok(days.includes("2026-11-23"));
  assert.ok(!days.includes("2027-06-01"));
});
