import assert from "node:assert/strict";
import test from "node:test";
import {
  contentEventGroup,
  effectiveNotificationSelection,
  normalizeNotificationSettingsTab,
  normalizeNotificationSettingsTabParams,
  quietHoursSummary,
} from "@/lib/notifications/settings-ui";

test("notification settings tab normalization is deterministic and preserves unrelated params", () => {
  assert.equal(normalizeNotificationSettingsTab(null), "channels");
  assert.equal(normalizeNotificationSettingsTab("topics"), "topics");
  assert.equal(normalizeNotificationSettingsTab("unknown"), "channels");

  const source = new URLSearchParams("view=notification-settings&notificationTab=unknown&workspace=team-1");
  const normalized = normalizeNotificationSettingsTabParams(source);
  assert.equal(normalized.tab, "channels");
  assert.equal(normalized.params.has("notificationTab"), false);
  assert.equal(normalized.params.get("view"), "notification-settings");
  assert.equal(normalized.params.get("workspace"), "team-1");
});

test("effective notification selection respects global channel before event, category and default", () => {
  assert.deepEqual(effectiveNotificationSelection({
    channelEnabled: false,
    eventOverride: "on",
    categoryOverride: "on",
    defaultEnabled: true,
  }), { enabled: false, source: "channel" });

  assert.deepEqual(effectiveNotificationSelection({
    channelEnabled: true,
    eventOverride: "off",
    categoryOverride: "on",
    defaultEnabled: true,
  }), { enabled: false, source: "event" });

  assert.deepEqual(effectiveNotificationSelection({
    channelEnabled: true,
    eventOverride: "inherit",
    categoryOverride: "on",
    defaultEnabled: false,
  }), { enabled: true, source: "category" });

  assert.deepEqual(effectiveNotificationSelection({
    channelEnabled: true,
    eventOverride: "inherit",
    categoryOverride: "inherit",
    defaultEnabled: false,
  }), { enabled: false, source: "default" });
});

test("content review event grouping is derived from event ids", () => {
  assert.equal(contentEventGroup("content.product.published"), "product");
  assert.equal(contentEventGroup("content.need.review.rejected"), "need");
  assert.equal(contentEventGroup("content.campaign.submitted"), "campaign");
});

test("quiet hours summary identifies midnight crossing and Tehran label", () => {
  assert.equal(
    quietHoursSummary({ enabled: true, start: "22:00", end: "08:00", timezone: "Asia/Tehran" }),
    "از 22:00 تا 08:00 روز بعد، به‌وقت تهران",
  );
  assert.equal(
    quietHoursSummary({ enabled: false, start: "09:00", end: "17:00", timezone: "Europe/Berlin" }),
    "از 09:00 تا 17:00، به‌وقت Europe/Berlin",
  );
});
