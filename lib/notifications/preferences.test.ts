import assert from "node:assert/strict";
import test from "node:test";
import {
  defaultNotificationSettings,
  hasLegacyNotificationSettings,
  mergeNotificationPreferenceSettings,
  migrateLegacyUserNotificationSettings,
  notificationPreferenceAllows,
} from "@/lib/notifications/preferences";

test("legacy migration preserves explicit opt-outs and old email scope", () => {
  const settings = migrateLegacyUserNotificationSettings({
    emailAlerts: true,
    productUpdates: false,
    weeklyDigest: false,
    launchStatus: false,
    publicProfile: true,
  });

  assert.equal(settings.channels.email, true);
  assert.equal(settings.channels.push, false);
  assert.equal(settings.channels.sms, false);
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "content.product.review.approved", "in_app"),
    false,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "content.campaign.review.approved", "in_app"),
    false,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "activity.weekly_digest", "in_app"),
    false,
  );

  // Legacy emailAlerts covered payment/support/security alerts, not the newly
  // introduced content-review, reward, subscription or digest email classes.
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "payment.succeeded", "email"),
    true,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "content.product.review.approved", "email"),
    false,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "reward.ready", "email"),
    false,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "activity.weekly_digest", "email"),
    false,
  );
});

test("missing legacy booleans use the behavior users had before v2", () => {
  const settings = migrateLegacyUserNotificationSettings({});
  assert.equal(settings.channels.email, false);
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "content.product.review.approved", "in_app"),
    true,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "content.campaign.review.approved", "in_app"),
    true,
  );
  assert.equal(
    notificationPreferenceAllows(settings, "USER", "activity.weekly_digest", "in_app"),
    true,
  );
  assert.equal(hasLegacyNotificationSettings({}), false);
  assert.equal(hasLegacyNotificationSettings({ emailAlerts: false }), true);
});

test("deep merge keeps unrelated channel overrides for the same event and category", () => {
  const current = defaultNotificationSettings("USER");
  current.events["content.product.review.approved"] = { in_app: "off", email: "on" };
  current.categories.content_review = { in_app: "off", email: "on" };
  current.quietHours.channels = { email: false, push: true };

  const merged = mergeNotificationPreferenceSettings(current, {
    events: {
      "content.product.review.approved": { push: "on" },
    },
    categories: {
      content_review: { push: "off" },
    },
    quietHours: {
      ...current.quietHours,
      start: "23:00",
      channels: { email: false, push: false },
    },
  }, "USER");

  assert.deepEqual(merged.events["content.product.review.approved"], {
    in_app: "off",
    email: "on",
    push: "on",
  });
  assert.deepEqual(merged.categories.content_review, {
    in_app: "off",
    email: "on",
    push: "off",
  });
  assert.equal(merged.quietHours.start, "23:00");
  assert.equal(merged.quietHours.channels.email, false);
  assert.equal(merged.quietHours.channels.push, false);
});

test("category opt-out disables only that topic/channel", () => {
  const settings = defaultNotificationSettings("USER");
  settings.categories.content_review = { email: "off" };
  assert.equal(notificationPreferenceAllows(settings, "USER", "content.product.review.approved", "email"), false);
  assert.equal(notificationPreferenceAllows(settings, "USER", "payment.succeeded", "email"), true);
  settings.events["content.product.review.approved"] = { email: "on" };
  assert.equal(notificationPreferenceAllows(settings, "USER", "content.product.review.approved", "email"), true);
});

test("master channel off cannot be bypassed by an event override", () => {
  const settings = defaultNotificationSettings("USER");
  settings.channels.email = false;
  settings.events["payment.succeeded"] = { email: "on" };
  assert.equal(notificationPreferenceAllows(settings, "USER", "payment.succeeded", "email"), false);
  assert.equal(notificationPreferenceAllows(settings, "USER", "payment.succeeded", "sms"), false);
});
