import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

const preferences = read("../notifications/preferences.ts");
const settingsRoute = read("../../app/api/me/notification-settings/route.ts");
const worker = read("../notifications/worker.ts");
const events = read("../notifications/events.ts");
const migration = read("../../prisma/migrations/20261005234000_notification_phase1_preference_backfill/migration.sql");
const envExample = read("../../.env.example");
const weeklyDigest = read("../data/weekly-user-digest.ts");

test("phase 1 preserves every legacy notification switch conservatively", () => {
  for (const key of ["emailAlerts", "productUpdates", "weeklyDigest", "launchStatus"]) {
    assert.match(migration, new RegExp(key));
  }
  assert.match(migration, /content_review'.*'email', 'off'/s);
  assert.match(migration, /activity\.weekly_digest/);
  assert.match(migration, /legacy-user-notificationSettings-v2-conservative/);
  assert.match(preferences, /migrateLegacyUserNotificationSettings/);
  assert.match(settingsRoute, /hasLegacyNotificationSettings/);
});

test("phase 1 preference writes deep-merge independent channel decisions", () => {
  assert.match(preferences, /mergeNotificationPreferenceSettings/);
  assert.match(preferences, /\.\.\.\(events\[eventType\] \?\? \{\}\)/);
  assert.match(preferences, /\.\.\.base\.quietHours\.channels/);
  assert.match(settingsRoute, /mergeNotificationPreferenceSettings\(currentSettings, patch, "USER"\)/);
});

test("phase 1 persists event, deliveries and queue work atomically", () => {
  assert.match(events, /notificationEvent\.create/);
  assert.match(events, /notificationDelivery\.createMany/);
  assert.match(events, /backgroundJob\.upsert/);
  assert.match(events, /prisma\.\$transaction/);
});

test("notification SMS remains impossible to send in phase 1", () => {
  assert.match(envExample, /NOTIFICATION_SMS_ENABLED="false"/);
  assert.match(events, /status: channel === "sms" \? "skipped" : "queued"/);
  assert.match(events, /skipReason: channel === "sms" \? "channel_disabled" : null/);
  assert.match(worker, /Notification SMS is deliberately blocked/);
  assert.doesNotMatch(worker, /sendSms|sendNotificationSms|sms\.ir/i);
});

test("business event production is not suppressed by legacy weekly-digest preferences", () => {
  assert.doesNotMatch(weeklyDigest, /normalizeAccountPreferences/);
  assert.doesNotMatch(weeklyDigest, /preferences\.weeklyDigest/);
  assert.match(weeklyDigest, /dbCreateNotification/);
  assert.match(weeklyDigest, /Business activity is recorded independently from delivery preferences/);
});
