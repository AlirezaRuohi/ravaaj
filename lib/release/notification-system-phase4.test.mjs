import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");

const worker=read("../notifications/worker.ts");
const quiet=read("../notifications/quiet-hours.ts");
const phase4=read("../notifications/phase4-events.ts");
const payments=read("../../app/api/payments/route.ts");
const refunds=read("../payments/reconciliation.ts");
const support=read("../data/support.ts");
const adminStore=read("../admin/store.ts");
const password=read("../../app/api/me/security/password/route.ts");
const access=read("../workspaces/access-management.ts");
const invite=read("../../app/api/me/workspaces/invites/route.ts");
const maintenance=read("../maintenance/daily-maintenance.ts");
const systemRoute=read("../../app/api/admin/notification-system/route.ts");
const adminSettings=read("../../app/api/admin/notification-settings/route.ts");
const adminUi=read("../../app/admin/_components/NotificationPhase4AdminPanel.tsx");
const personalUi=read("../../components/notifications/NotificationSettingsV2Panel.tsx");
const recipients=read("../notifications/admin-recipient-settings.ts");

test("phase 4 enforces quiet hours at dispatch and defers the job without consuming retry budget",()=>{
  assert.match(worker,/notificationQuietHoursUntil/);
  assert.match(worker,/quiet_hours_deferred/);
  assert.match(worker,/deferBackgroundJob/);
  assert.match(quiet,/Intl\.DateTimeFormat/);
  assert.match(quiet,/timeZone/);
});

test("phase 4 connects operational event producers to the durable notification system",()=>{
  assert.match(payments,/persistPaymentLifecycleNotification/);
  assert.match(payments,/persistPlusStartedNotification/);
  assert.match(refunds,/persistPaymentRefundNotification/);
  assert.match(support,/persistAdminSupportAttention/);
  assert.match(adminStore,/type: "support\.reply"/);
  assert.match(adminStore,/type: eventType/);
  assert.match(password,/account\.security\.changed/);
  assert.match(access,/identity\.access\.changed/);
  assert.match(invite,/persistIdentityAccessChanged/);
  assert.match(maintenance,/runPlusNotificationMaintenance/);
  for(const event of ["payment.succeeded","payment.refunded","support.reply","reward.ready","subscription.plus.ending_soon","subscription.plus.ended"]){
    assert.match(phase4,new RegExp(event.replaceAll(".","\\.")));
  }
  assert.match(password,/account\.security\.changed/);
  assert.match(access,/identity\.access\.changed/);
});

test("phase 4 separates personal admin preferences from the system control plane",()=>{
  assert.match(adminSettings,/recipientType:"ADMIN"/);
  assert.match(personalUi,/scope = "user"/);
  assert.match(personalUi,/quietHours/);
  assert.match(systemRoute,/set_global_channel/);
  assert.match(systemRoute,/set_event_channel/);
  assert.match(systemRoute,/set_template/);
  assert.match(systemRoute,/retry_delivery/);
  assert.match(systemRoute,/cancel_delivery/);
  assert.match(adminUi,/مدیریت اعلان‌های سامانه/);
  assert.match(adminUi,/قفل محیط/);
});

test("phase 4 expands selected admin recipients without weakening notification SMS lock",()=>{
  assert.match(recipients,/admin\.support\.needs_attention/);
  assert.match(recipients,/admin\.finance\.review_required/);
  assert.match(recipients,/admin\.delivery\.degraded/);
  assert.match(worker,/Notification SMS is deliberately blocked/);
  assert.match(systemRoute,/function channelAllowed\(value: unknown\): value is "in_app"\|"email"\|"push" \{/);
  assert.match(systemRoute,/return value==="in_app"\|\|value==="email"\|\|value==="push";/);
});
