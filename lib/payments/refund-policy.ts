import { PaymentAllocationSource } from "@prisma/client";

export type RefundAllocation = {
  source: PaymentAllocationSource;
  amount: number;
};

export type PaymentRefundPlan = {
  walletBonusAmount: number;
  walletCashAmount: number;
  gatewayAmount: number;
  totalAmount: number;
  requiresExternalConfirmation: boolean;
};

/**
 * Canonical full-refund policy: every rial returns to the same source bucket.
 * The function rejects malformed/duplicate-negative allocation input instead of
 * guessing, because a financial refund must never silently change provenance.
 */
export function buildPaymentRefundPlan(
  allocations: RefundAllocation[],
  options: { paymentAmount?: number; mockGateway?: boolean } = {},
): PaymentRefundPlan {
  const totals = new Map<PaymentAllocationSource, number>();
  for (const allocation of allocations) {
    const amount = Math.trunc(allocation.amount);
    if (amount <= 0) throw new Error("سهم بازپرداخت باید مبلغ مثبت داشته باشد.");
    totals.set(allocation.source, (totals.get(allocation.source) ?? 0) + amount);
  }

  const walletBonusAmount = totals.get(PaymentAllocationSource.wallet_bonus) ?? 0;
  const walletCashAmount = totals.get(PaymentAllocationSource.wallet_cash) ?? 0;
  const gatewayAmount = totals.get(PaymentAllocationSource.gateway) ?? 0;
  const totalAmount = walletBonusAmount + walletCashAmount + gatewayAmount;

  if (options.paymentAmount != null && totalAmount !== Math.trunc(options.paymentAmount)) {
    throw new Error("جمع سهم‌های پرداخت با مبلغ پرداخت برابر نیست؛ Refund متوقف شد.");
  }

  return {
    walletBonusAmount,
    walletCashAmount,
    gatewayAmount,
    totalAmount,
    requiresExternalConfirmation: gatewayAmount > 0 && options.mockGateway !== true,
  };
}
