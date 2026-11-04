import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PaymentStatus } from "@prisma/client";
import { isEffectivePayment } from "./policy";
import { campaignGatewayCanProcess, gatewayProviderImplemented } from "./gateways";

test("successful demo payments intentionally participate in acceptance-test data", () => {
  assert.equal(isEffectivePayment({ status: PaymentStatus.success }), true);
  assert.equal(isEffectivePayment({ status: PaymentStatus.failed }), false);
});

test("only implemented gateway adapters can be activated", () => {
  assert.equal(gatewayProviderImplemented("demo"), true);
  assert.equal(gatewayProviderImplemented("zarinpal"), false);
  assert.equal(gatewayProviderImplemented("custom"), false);
});


test("sandbox gateways can exercise campaign checkout while live money remains settlement-gated", () => {
  const campaign = {
    lifecycleStatus: "active",
    paymentEnabled: false,
    endAt: new Date(Date.now() + 60_000),
    metadata: { enablePaymentsOnPublish: true },
  };
  assert.equal(campaignGatewayCanProcess({ mode: "sandbox" }, campaign, false), true);
  assert.equal(campaignGatewayCanProcess({ mode: "live" }, campaign, false), false);
  assert.equal(campaignGatewayCanProcess({ mode: "live" }, { ...campaign, paymentEnabled: true }, true), true);
});

test("payment route enforces gateway authorization and valid payment targets", () => {
  const route = readFileSync(new URL("../../app/api/payments/route.ts", import.meta.url), "utf8");
  const landing = readFileSync(new URL("../../app/(checkout)/payment/page.tsx", import.meta.url), "utf8");
  assert.match(route, /getAuthorizedPaymentGateway/);
  assert.match(route, /gatewayId:\s*gateway\?\.id\s*\?\?\s*null/);
  assert.match(route, /mock:\s*sandboxGateway/);
  assert.match(route, /campaignOrder\.create/);
  assert.match(route, /NEED_PAYMENT_METHOD_UNAVAILABLE/);
  assert.match(route, /NEED_PAYMENTS_NOT_READY/);
  assert.match(route, /process\.env\.NEED_REAL_PAYMENTS_ENABLED !== "true"/);
  assert.match(route, /manualNeedTransfer/);
  assert.match(route, /PaymentPurpose\.need_support/);
  assert.match(route, /PaymentMethod\.manual_card_to_card/);
  assert.match(route, /privateBlobCommandOptions/);
  assert.match(route, /PaymentPurpose\.promotion_purchase/);
  assert.match(route, /PaymentPurpose\.subscription_payment/);
  assert.match(route, /PaymentPurpose\.b2b_purchase/);
  assert.match(route, /پرداخت فقط باید از یک همراهی یا خرید معتبر آغاز شود/);
  assert.doesNotMatch(route, /productSlug/);
  assert.doesNotMatch(route, /entityKind === "product"/);
  // Real need funding must be enabled explicitly and bank-verified; historic need fields remain compatible.
  assert.match(route, /needId/);
  assert.match(route, /willing_to_pay/);
  assert.doesNotMatch(landing, /href:\s*"\/products"/);
  assert.match(landing, /href:\s*"\/needs"/);
  assert.match(landing, /href:\s*"\/me\/revenue"/);
  assert.match(landing, /پرداخت باید از کیف پول، یک همراهی، یک نیاز یا یکی از خریدهای معتبر رواج شروع شود/);
  assert.match(landing, /کارت‌به‌کارت با بررسی واقعی واریز/);
  assert.match(landing, /تا زمانی که Adapter یک درگاه واقعی فعال نشده باشد/);
  assert.match(route, /reconcileCampaignFinancials/);
  assert.match(route, /reconcileNeedFinancials/);
  const reconciliation = readFileSync(new URL("./reconciliation.ts", import.meta.url), "utf8");
  assert.match(reconciliation, /campaignSettlement\.upsert/);
});

test("manual payments include demo payments when rebuilding acceptance data", () => {
  const operations = readFileSync(new URL("../admin/operations.ts", import.meta.url), "utf8");
  assert.match(operations, /reconcileCampaignFinancials/);
  assert.match(operations, /reconcileNeedFinancials/);
  assert.doesNotMatch(operations, /status: PaymentStatus\.success, mock: false/);
});

test("refunds are atomic and external payments cannot be silently refunded", () => {
  const reconciliation = readFileSync(new URL("./reconciliation.ts", import.meta.url), "utf8");
  const store = readFileSync(new URL("../admin/store.ts", import.meta.url), "utf8");
  assert.match(reconciliation, /ExternalRefundConfirmationRequiredError/);
  assert.match(reconciliation, /externalRefundReference/);
  assert.match(reconciliation, /campaignOrder\.update/);
  assert.match(reconciliation, /campaignReward\.updateMany/);
  assert.match(store, /refundPaymentAndReconcile/);
  const operations = readFileSync(new URL("../admin/operations.ts", import.meta.url), "utf8");
  assert.match(operations, /confirmExternalRefund/);
  assert.match(operations, /allowExternal:\s*true/);
  assert.doesNotMatch(store, /currentAmount:\s*\{\s*decrement/);
});

test("database schema prevents duplicate product reactions and models gateway allowlists", () => {
  const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  assert.match(schema, /@@unique\(\[productId, userId\]\)/);
  assert.match(schema, /model PaymentGateway\s*{/);
  assert.match(schema, /model PaymentGatewayAccess\s*{/);
  assert.match(schema, /gatewayId\s+String\?/);
  const paymentModel = schema.match(/model Payment\s*\{[\s\S]*?\n\}/)?.[0] ?? "";
  assert.match(paymentModel, /needId\s+String\?/);
  assert.doesNotMatch(paymentModel, /productId/);
});
