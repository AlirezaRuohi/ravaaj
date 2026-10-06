import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");
const events=read("../notifications/business-events.ts");
const catalog=read("../notifications/catalog.ts");
const worker=read("../notifications/worker.ts");
const inbox=read("../notifications/admin-inbox.ts");
const recipients=read("../notifications/admin-recipient-settings.ts");
const bell=read("../../app/admin/_components/AdminNotificationBell.tsx");
const panel=read("../../app/admin/_components/NotificationPhase2AdminPanel.tsx");
const shell=read("../../app/admin/_components/AdminShell.tsx");
const comm=read("../../app/admin/communications/page.tsx");
const userSettings=read("../../components/notifications/NotificationSettingsV2Panel.tsx");
const productAdmin=read("../admin/product-management.ts");
const contentAdmin=read("../admin/content-management.ts");
const migration=read("../../prisma/migrations/20261006001000_notification_phase2_admin_inbox/migration.sql");

test("phase 2 uses real review states and covers scheduled approval paths",()=>{
  assert.match(events,/status === "needs_changes" \|\| status === "needs_edit"/);
  assert.match(productAdmin,/persistContentReviewDecision\(tx/);
  assert.match(contentAdmin,/persistContentReviewDecision\(tx/);
  assert.match(catalog,/campaign_published: "content\.campaign\.published"/);
  assert.match(catalog,/campaign_publication_blocked: "content\.campaign\.review\.needs_changes"/);
});
test("selected admin recipients are permission checked and configurable",()=>{
  assert.match(events,/admin-recipients:\$\{eventType\}/);
  assert.match(events,/isSuperAdmin\(admin\)/);
  assert.match(recipients,/adminRecipientIds/);
  assert.match(panel,/گیرندگان مدیریتی/);
  assert.match(comm,/NotificationPhase2AdminPanel/);
});
test("ADMIN in-app delivery has a real readable inbox",()=>{
  assert.match(migration,/"readAt"/);
  assert.match(inbox,/recipientType: "ADMIN"/);
  assert.match(inbox,/readAt: null/);
  assert.match(shell,/AdminNotificationBell/);
  assert.match(bell,/\/api\/admin\/notifications/);
});
test("topic-level user controls are server backed",()=>{
  assert.match(userSettings,/categories: \{ \[category\.key\]: \{ \[channel\]: nextValue \} \}/);
  assert.match(userSettings,/تنظیم موضوع/);
  assert.match(userSettings,/پیش‌فرض رواج/);
  assert.match(userSettings,/function SettingSelect/);
  assert.match(userSettings,/<select/);
});
test("notification SMS remains network-isolated in phase 2",()=>{
  assert.match(worker,/Notification SMS is deliberately blocked/);
  assert.doesNotMatch(worker,/sendSms|sendNotificationSms|sms\.ir/i);
});
