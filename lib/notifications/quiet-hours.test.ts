import assert from "node:assert/strict";
import test from "node:test";
import { defaultNotificationSettings } from "@/lib/notifications/preferences";
import { notificationQuietHoursUntil } from "@/lib/notifications/quiet-hours";

test("quiet hours defer email and push across midnight in the configured IANA timezone", () => {
  const settings = defaultNotificationSettings("USER");
  settings.quietHours = {
    enabled: true,
    start: "22:00",
    end: "08:00",
    timezone: "Asia/Tehran",
    channels: { email: true, push: true },
  };
  const inside = new Date("2026-10-06T20:30:00.000Z");
  const deferred = notificationQuietHoursUntil(settings, "email", inside);
  assert.ok(deferred);
  assert.ok(deferred!.getTime() > inside.getTime());
  assert.equal(notificationQuietHoursUntil(settings, "in_app", inside), null);
});

test("quiet hours do not defer outside the selected window", () => {
  const settings = defaultNotificationSettings("USER");
  settings.quietHours = {
    enabled: true,
    start: "22:00",
    end: "08:00",
    timezone: "Asia/Tehran",
    channels: { email: true, push: true },
  };
  assert.equal(notificationQuietHoursUntil(settings, "push", new Date("2026-10-06T10:00:00.000Z")), null);
});
