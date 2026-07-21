import assert from "node:assert/strict";
import test from "node:test";
import { PaymentAllocationSource } from "@prisma/client";
import { buildPaymentRefundPlan } from "./refund-policy";

test("mixed refund preserves bonus, cash and gateway provenance", () => {
  assert.deepEqual(buildPaymentRefundPlan([
    { source: PaymentAllocationSource.wallet_bonus, amount: 50_000 },
    { source: PaymentAllocationSource.wallet_cash, amount: 100_000 },
    { source: PaymentAllocationSource.gateway, amount: 200_000 },
  ], { paymentAmount: 350_000, mockGateway: false }), {
    walletBonusAmount: 50_000,
    walletCashAmount: 100_000,
    gatewayAmount: 200_000,
    totalAmount: 350_000,
    requiresExternalConfirmation: true,
  });
});

test("refund policy rejects incomplete allocation data", () => {
  assert.throws(() => buildPaymentRefundPlan([
    { source: PaymentAllocationSource.wallet_cash, amount: 90_000 },
  ], { paymentAmount: 100_000 }), /جمع سهم/);
});
