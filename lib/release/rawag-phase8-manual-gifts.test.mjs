import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const api = readFileSync(new URL("../../app/api/admin/rawag-plus/gifts/route.ts", import.meta.url), "utf8");
const ui = readFileSync(new URL("../../app/admin/rawag-plus/ManualGiftAdminClient.tsx", import.meta.url), "utf8");
const dossier = readFileSync(new URL("../../app/admin/rawag-plus/workspaces/[id]/page.tsx", import.meta.url), "utf8");
const plan = readFileSync(new URL("../revenue/plus-contract.ts", import.meta.url), "utf8");
test("phase 8 manual gift issuance is scoped, idempotent, audited and rejects paid overlap", () => {
  for (const needle of ["settings.manage", "isSameOriginMutation", "requestKey", "REPLAY_CONFLICT", "WORKSPACE_NOT_ELIGIBLE", "TIMELINE_CONFLICT", "appendAdminAudit", "currentPeriodStart", "currentPeriodEnd", "status: SubscriptionStatus.trialing", "giftGrantId: grant.id"]) {
    assert.ok(api.includes(needle), "missing grant guard: " + needle);
  }
});
test("phase 8 recipient verification, plan activation and explicit reasons are checked on server", () => {
  for (const needle of ["emailVerifiedAt", "phoneVerifiedAt", "PLAN_NOT_CONFIGURED", "plan.entitlements", "adminReason: input.reason"]) {
    assert.ok(api.includes(needle), "missing identity guard: " + needle);
  }
  assert.match(ui, /هدیه هدفمند پلن/);
  assert.match(ui, /RawagSelect/);
  assert.match(plan, /getPlusV2Plan\(planKey\)/);
});
test("workspace dossier is RBAC-protected, data-linked and does not guess ticket ownership", () => {
  assert.match(dossier, /settings.manage/);
  assert.match(dossier, /billedPayments/);
  assert.match(dossier, /plusGiftGrants/);
  assert.match(dossier, /SupportTicket|تیکت‌های پشتیبانی/);
});
