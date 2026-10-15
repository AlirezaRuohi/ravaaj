import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { fulfillPlusV2VerifiedPayment, PlusV2BillingError } from "./plus-v2-billing";

test("V2 fulfillment defaults to disabled and cannot mint grants without release approval", async () => {
  const before = process.env.RAWAG_PLUS_V2_FULFILLMENT_ENABLED;
  delete process.env.RAWAG_PLUS_V2_FULFILLMENT_ENABLED;
  try {
    await assert.rejects(
      fulfillPlusV2VerifiedPayment({ paymentId: "fake" }),
      (error: unknown) => error instanceof PlusV2BillingError && error.code === "PLUS_V2_FULFILLMENT_DISABLED",
    );
  } finally {
    if (before === undefined) delete process.env.RAWAG_PLUS_V2_FULFILLMENT_ENABLED;
    else process.env.RAWAG_PLUS_V2_FULFILLMENT_ENABLED = before;
  }
});

test("billing design requires verified gateway payment, approved pricing, finance role, serialization and audit", () => {
  const source = readFileSync(new URL("./plus-v2-billing.ts", import.meta.url), "utf8");
  const schema = readFileSync(new URL("../../prisma/schema.prisma", import.meta.url), "utf8");
  const migration = readFileSync(new URL("../../prisma/migrations/20261012230000_plus_v2_price_catalog/migration.sql", import.meta.url), "utf8");
  assert.match(source, /payment\.status !== PaymentStatus\.success/);
  assert.match(source, /payment\.mock/);
  assert.match(source, /payment\.method !== PaymentMethod\.gateway/);
  assert.match(source, /payment\.verifiedAt/);
  assert.match(source, /canManageWorkspaceFinance/);
  assert.match(source, /TransactionIsolationLevel\.Serializable/);
  assert.match(source, /sourcePaymentId: payment\.id/);
  assert.match(source, /verified_purchase_activated/);
  assert.match(source, /REFUND_NOT_VERIFIED/);
  assert.ok(source.includes('plan: { key: "pro" }'));
  assert.match(schema, /model PlusV2Price/);
  assert.match(migration, /"termMonths" IN \(1,3,6,12\)/);
  assert.match(migration, /"active" BOOLEAN NOT NULL DEFAULT false/);
});

test("live provider gate and legacy checkout share one transactional timeline lock", () => {
  const v2 = readFileSync(new URL("./plus-v2-billing.ts", import.meta.url), "utf8");
  const legacy = readFileSync(new URL("../../app/api/payments/route.ts", import.meta.url), "utf8");
  assert.ok(v2.includes("rawag-subscription:"));
  assert.ok(legacy.includes("rawag-subscription:"));
  assert.ok(v2.includes('payment.gateway.mode !== "live"'));
  assert.ok(v2.includes('payment.gateway.provider === "demo"'));
  assert.ok(legacy.includes('if (v2Overlap) throw new PaymentTargetChangedError()'));
  assert.ok(legacy.includes('RAWAG_PLUS_V2_FULFILLMENT_ENABLED === "true"'));
});
