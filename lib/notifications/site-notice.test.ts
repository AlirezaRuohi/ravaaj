import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_SITE_NOTICE, isSiteNoticeVisible, validateSiteNotice } from "./site-notice";

const valid = {
  ...EMPTY_SITE_NOTICE,
  enabled: true,
  title: "زمان تعمیرات",
  body: "سایت در دست تعمیر است.",
  startsAt: "2026-11-15T12:00:00.000Z",
  endsAt: "2026-11-15T13:00:00.000Z",
};

test("public notice is visible to guests and members inside its window", () => {
  const notice = validateSiteNotice(valid);
  assert.equal(notice.ok, true);
  if (!notice.ok) return;
  const now = Date.parse("2026-11-15T12:30:00Z");
  assert.equal(isSiteNoticeVisible(notice.data, false, now), true);
  assert.equal(isSiteNoticeVisible(notice.data, true, now), true);
  assert.equal(isSiteNoticeVisible(notice.data, false, Date.parse("2026-11-15T13:00:00Z")), false);
});

test("audience is enforced without account enumeration", () => {
  assert.equal(isSiteNoticeVisible({ ...valid, audience: "signed_in" }, false, Date.parse("2026-11-15T12:30:00Z")), false);
  assert.equal(isSiteNoticeVisible({ ...valid, audience: "guests" }, true, Date.parse("2026-11-15T12:30:00Z")), false);
  assert.equal(isSiteNoticeVisible({ ...valid, audience: "guests" }, false, Date.parse("2026-11-15T12:30:00Z")), true);
});

test("maintenance notice requires an end date and rejects invalid ranges", () => {
  assert.equal(validateSiteNotice({ ...valid, endsAt: null }).ok, false);
  assert.equal(validateSiteNotice({ ...valid, endsAt: valid.startsAt }).ok, false);
  assert.equal(validateSiteNotice({ ...valid, audience: "unknown" }).ok, false);
  assert.equal(validateSiteNotice({ ...valid, title: "x".repeat(121) }).ok, false);
  assert.equal(validateSiteNotice({ ...valid, enabled: false, title: "", body: "" }).ok, true);
});
