import assert from "node:assert/strict";
import test from "node:test";
import { validateManualGift } from "./manual-plus-gift";

const now = new Date("2026-10-19T08:00:00.000Z");
test("manual gifts always have bounded duration, approved tier, and reason", () => {
  assert.equal(validateManualGift({ planKey: "growth", days: 30, reason: "هدیه آزمایشی تیم" }, now).ok, true);
  for (const value of [0, -1, 366, 1.5]) {
    assert.equal(validateManualGift({ planKey: "growth", days: value, reason: "دلیل ثبت هدیه" }, now).ok, false);
  }
  assert.equal(validateManualGift({ planKey: "pro", days: 30, reason: "هدیه آزمایشی" }, now).ok, false);
  assert.equal(validateManualGift({ planKey: "peak", days: 30, reason: "کم" }, now).ok, false);
});
test("manual gifts reject old starts and future dates beyond six months", () => {
  assert.equal(validateManualGift({ planKey: "discover", days: 7, reason: "هدیه بر اساس توافق", startAt: "2026-10-18T00:00:00Z" }, now).ok, false);
  assert.equal(validateManualGift({ planKey: "discover", days: 7, reason: "هدیه بر اساس توافق", startAt: "2027-12-01T00:00:00Z" }, now).ok, false);
  const valid = validateManualGift({ planKey: "peak", days: 14, reason: "هدیه همکاری ویژه" }, now);
  assert.equal(valid.ok, true);
  if (valid.ok) assert.equal(valid.end.getTime() - valid.start.getTime(), 14 * 86400000);
});
