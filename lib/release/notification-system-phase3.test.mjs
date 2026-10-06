import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");

const worker=read("../notifications/worker.ts");
const webPush=read("../notifications/web-push.ts");
const subscriptions=read("../notifications/push-subscriptions.ts");
const sw=read("../../app/sw.js/route.ts");
const manager=read("../../components/notifications/PushDeviceManager.tsx");
const settings=read("../../components/notifications/NotificationSettingsV2Panel.tsx");
const account=read("../../app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
const notificationCenter=read("../../app/(dashboard)/me/_components/NotificationCenterPanel.tsx");
const adminAccount=read("../../app/admin/_components/AdminAccountClient.tsx");
const userRoute=read("../../app/api/me/push-subscriptions/route.ts");
const adminRoute=read("../../app/api/admin/push-subscriptions/route.ts");
const schema=read("../../prisma/schema.prisma");
const migration=read("../../prisma/migrations/20261006002500_notification_phase3_push_recipient_scope/migration.sql");
const env=read("../../.env.example");

test("phase 3 sends encrypted RFC8291 payloads with VAPID instead of a placeholder",()=>{
  assert.match(webPush,/Content-Encoding: aes128gcm/);
  assert.match(webPush,/vapid t=/);
  assert.match(webPush,/aes-128-gcm/);
  assert.match(worker,/sendWebPushMessage/);
  assert.match(worker,/expanded_to_devices/);
  assert.doesNotMatch(worker,/Phase 3 resolves this placeholder/);
});

test("push subscription secrets are encrypted at rest and device ownership is scoped",()=>{
  assert.match(subscriptions,/encryptStoredPushField/);
  assert.match(subscriptions,/decryptStoredPushField/);
  assert.match(webPush,/isAllowedPushEndpointHost/);
  assert.match(webPush,/Push endpoint provider is not allowed/);
  assert.match(schema,/@@unique\(\[recipientKey, origin, installationId\]/);
  assert.match(schema,/@@unique\(\[recipientKey, endpointHash\]/);
  assert.match(migration,/DROP INDEX IF EXISTS "push_subscriptions_endpointHash_key"/);
});

test("service worker handles push and notificationclick with same-origin navigation",()=>{
  assert.match(sw,/addEventListener\("push"/);
  assert.match(sw,/showNotification/);
  assert.match(sw,/addEventListener\("notificationclick"/);
  assert.match(sw,/safeNotificationPath/);
});

test("USER and ADMIN device management are both wired and iOS home-screen limitation is explicit",()=>{
  assert.match(userRoute,/registerPushSubscription/);
  assert.match(adminRoute,/registerPushSubscription/);
  assert.match(manager,/Add to Home Screen/);
  assert.match(manager,/pushManager\.subscribe/);
  assert.match(manager,/sameApplicationServerKey/);
  assert.match(manager,/Do not call PushSubscription\.unsubscribe\(\) here/);
  assert.match(manager,/\/test/);
  assert.match(settings,/PushDeviceManager scope=\{scope\}/);
  assert.match(notificationCenter,/<NotificationSettingsV2Panel \/>/);
  assert.doesNotMatch(account,/NotificationSettingsV2Panel/);
  assert.match(adminAccount,/NotificationSettingsV2Panel scope="admin"/);
});

test("VAPID is environment-backed and notification SMS remains untouched",()=>{
  for(const key of ["WEB_PUSH_VAPID_PUBLIC_KEY","WEB_PUSH_VAPID_PRIVATE_KEY","WEB_PUSH_VAPID_SUBJECT"]){
    assert.match(env,new RegExp(key));
  }
  assert.match(worker,/Notification SMS is deliberately blocked/);
  assert.doesNotMatch(webPush,/sms\.ir|SMS_IR_API_KEY/i);
  assert.doesNotMatch(subscriptions,/sms\.ir|SMS_IR_API_KEY/i);
});
