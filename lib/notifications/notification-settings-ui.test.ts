import assert from "node:assert/strict";
import test from "node:test";
import {
  contentReviewGroup,
  effectiveNotificationSetting,
  normalizeNotificationSettingsTab,
  quietHoursSummary,
} from "@/lib/notifications/notification-settings-ui";

test("notification settings tab normalization always falls back to channels", () => {
  assert.equal(normalizeNotificationSettingsTab("channels"), "channels");
  assert.equal(normalizeNotificationSettingsTab("devices"), "devices");
  assert.equal(normalizeNotificationSettingsTab("topics"), "topics");
  assert.equal(normalizeNotificationSettingsTab("privacy"), "privacy");
  assert.equal(normalizeNotificationSettingsTab("invalid"), "channels");
  assert.equal(normalizeNotificationSettingsTab(null), "channels");
});

test("effective notification setting follows global, event, category, then catalog priority", () => {
  assert.deepEqual(effectiveNotificationSetting({
    globalEnabled: false,
    eventOverride: "on",
    categoryOverride: "on",
    catalogDefault: true,
  }), { enabled: false, source: "channel" });

  assert.deepEqual(effectiveNotificationSetting({
    globalEnabled: true,
    eventOverride: "off",
    categoryOverride: "on",
    catalogDefault: true,
  }), { enabled: false, source: "event" });

  assert.deepEqual(effectiveNotificationSetting({
    globalEnabled: true,
    eventOverride: "inherit",
    categoryOverride: "on",
    catalogDefault: false,
  }), { enabled: true, source: "category" });

  assert.deepEqual(effectiveNotificationSetting({
    globalEnabled: true,
    eventOverride: "inherit",
    categoryOverride: "inherit",
    catalogDefault: false,
  }), { enabled: false, source: "catalog" });
});

test("content review event groups are derived from event identifiers", () => {
  assert.equal(contentReviewGroup("content.product.published"), "product");
  assert.equal(contentReviewGroup("content.need.review.approved"), "need");
  assert.equal(contentReviewGroup("content.campaign.submitted"), "campaign");
  assert.equal(contentReviewGroup("support.reply"), null);
});

test("quiet hours summary handles an overnight Tehran schedule", () => {
  assert.equal(
    quietHoursSummary({ start: "22:00", end: "08:00", timezone: "Asia/Tehran" }),
    "از ۲۲:۰۰ تا ۰۸:۰۰ روز بعد، به‌وقت تهران",
  );
});
