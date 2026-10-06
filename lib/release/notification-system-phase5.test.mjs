import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read=(relative)=>readFileSync(new URL(relative,import.meta.url),"utf8");

const schema=read("../../prisma/schema.prisma");
const migration=read("../../prisma/migrations/20261006173000_notification_phase5_delivery_observability/migration.sql");
const webhook=read("../notifications/resend-webhook.ts");
const route=read("../../app/api/webhooks/resend/route.ts");
const worker=read("../notifications/worker.ts");
const email=read("../communications/email.ts");
const readiness=read("../notifications/readiness.ts");
const page=read("../../app/admin/communications/page.tsx");
const env=read("../../.env.example");

test("phase 5 persists provider events and suppression state",()=>{
  assert.match(schema,/model NotificationProviderEvent/);
  assert.match(schema,/model NotificationEmailSuppression/);
  assert.match(migration,/notification_provider_events/);
  assert.match(migration,/notification_email_suppressions/);
  assert.match(webhook,/providerEventId/);
  assert.match(webhook,/destinationHash/);
});

test("phase 5 verifies raw signed Resend webhook and deduplicates provider events",()=>{
  assert.match(route,/await request\.text\(\)/);
  assert.match(route,/svix-id/);
  assert.match(route,/svix-timestamp/);
  assert.match(route,/svix-signature/);
  assert.match(webhook,/timingSafeEqual/);
  assert.match(webhook,/P2002/);
});

test("phase 5 distinguishes accepted delivered unknown and suppression",()=>{
  assert.match(worker,/status: "unknown"/);
  assert.match(worker,/provider_acceptance_unknown/);
  assert.match(worker,/provider_suppressed/);
  assert.match(worker,/retryDelayFromHeader/);
  assert.match(email,/rawag_delivery_id/);
  assert.match(email,/EmailDeliveryUncertainError/);
  assert.match(webhook,/email\.delivered/);
  assert.match(webhook,/email\.bounced/);
  assert.match(webhook,/email\.complained/);
});

test("phase 5 exposes operational readiness and keeps notification SMS network locked",()=>{
  assert.match(readiness,/webhookConfigured/);
  assert.match(readiness,/dispatchNetworkEnabled: false/);
  assert.match(page,/NotificationPhase5ReadinessPanel/);
  assert.match(page,/NotificationPhase4AdminPanel/);
  assert.match(env,/NOTIFICATION_RESEND_WEBHOOK_SECRET/);
  assert.match(worker,/Notification SMS is deliberately blocked/);
  assert.doesNotMatch(worker,/sendSms|sendOtpSms|sms\.ir/i);
});
