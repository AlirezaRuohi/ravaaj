import { PaymentStatus, type Prisma } from "@prisma/client";

/** Checkout is deliberately a simulation until a real gateway is connected. */
export const PAYMENT_MODE = "demo" as const;

// In the current acceptance-test environment, successful demo payments are
// intentionally counted so the complete campaign/order/settlement workflow
// can be exercised. The `mock` flag keeps them distinguishable and removable.
export const EFFECTIVE_PAYMENT_WHERE = {
  status: PaymentStatus.success,
} satisfies Prisma.PaymentWhereInput;

export function isEffectivePayment(payment: { status: PaymentStatus | string }) {
  return payment.status === PaymentStatus.success;
}
