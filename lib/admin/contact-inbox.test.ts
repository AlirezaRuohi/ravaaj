import assert from "node:assert/strict";
import test from "node:test";
import {
  contactMessageExcerpt,
  contactMessageStatusLabel,
  contactMessageStatusTone,
  contactReplyStatusLabel,
  isContactMessageStatus,
  isEmailableContact,
  normalizeContactMessageStatusFilter,
  parseIsoDateOnly,
  tehranDayBounds,
} from "./contact-inbox";

test("inbox statuses accept only the documented workflow", () => {
  for (const status of ["new", "read", "awaiting_reply", "replied", "closed"]) {
    assert.equal(isContactMessageStatus(status), true);
    assert.notEqual(contactMessageStatusLabel(status), status);
  }
  assert.equal(isContactMessageStatus("archived"), false);
  assert.equal(isContactMessageStatus(null), false);
  assert.equal(normalizeContactMessageStatusFilter(" CLOSED "), "closed");
  assert.equal(normalizeContactMessageStatusFilter("deleted"), "");
  assert.equal(normalizeContactMessageStatusFilter(undefined), "");
});

test("unknown legacy statuses stay readable instead of crashing", () => {
  assert.equal(contactMessageStatusLabel("legacy_pending"), "legacy_pending");
  assert.equal(contactMessageStatusTone("legacy_pending"), "slate");
  assert.equal(contactMessageStatusLabel(null), "نامشخص");
});

test("reply statuses map to Persian labels", () => {
  assert.equal(contactReplyStatusLabel("draft"), "پیش‌نویس");
  assert.equal(contactReplyStatusLabel("sent"), "ارسال‌شده");
  assert.equal(contactReplyStatusLabel("failed"), "ارسال ناموفق");
});

test("date filters accept real calendar days only", () => {
  assert.equal(parseIsoDateOnly("2026-02-28"), "2026-02-28");
  assert.equal(parseIsoDateOnly("2026-02-30"), null);
  assert.equal(parseIsoDateOnly("2026-13-01"), null);
  assert.equal(parseIsoDateOnly("26-01-01"), null);
  assert.equal(parseIsoDateOnly("2026-01-01T10:00:00Z"), null);
  assert.equal(parseIsoDateOnly(null), null);
});

test("Tehran day bounds cover a full local day", () => {
  const bounds = tehranDayBounds("2026-12-16");
  assert.ok(bounds);
  assert.equal(bounds!.start.toISOString(), "2026-12-15T20:30:00.000Z");
  assert.equal(bounds!.end.toISOString(), "2026-12-16T20:30:00.000Z");
  assert.equal(bounds!.end.getTime() - bounds!.start.getTime(), 24 * 60 * 60 * 1000);
  assert.equal(tehranDayBounds("not-a-date"), null);
});

test("excerpts collapse whitespace and respect the character budget", () => {
  assert.equal(contactMessageExcerpt("  سلام\n\nجهان  "), "سلام جهان");
  const long = "ا".repeat(200);
  const excerpt = contactMessageExcerpt(long, 20);
  assert.equal(Array.from(excerpt).length, 21);
  assert.ok(excerpt.endsWith("…"));
  assert.equal(contactMessageExcerpt(null), "");
});

test("emailable contacts require a single-@ address with a dot", () => {
  assert.equal(isEmailableContact("user@example.com"), true);
  assert.equal(isEmailableContact("user@localhost"), false);
  assert.equal(isEmailableContact("user@@example.com"), false);
  assert.equal(isEmailableContact("@example.com"), false);
  assert.equal(isEmailableContact("0912 345 6789"), false);
  assert.equal(isEmailableContact(null), false);
});
