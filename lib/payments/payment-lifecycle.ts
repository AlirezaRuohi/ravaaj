import { PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, WalletReservationStatus } from "@prisma/client";
import {
  commitWalletReservation,
  creditWalletTopup,
  recordGatewayAllocation,
  releaseWalletReservation,
} from "@/lib/wallet/service";

type Tx = Prisma.TransactionClient;

function object(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function externalMethod(method: PaymentMethod) {
  return method === PaymentMethod.gateway || method === PaymentMethod.manual_card_to_card
    ? method
    : PaymentMethod.mock_gateway;
}

export async function finalizePaymentAttempt(tx: Tx, input: {
  paymentId: string;
  outcome: "success" | "failed";
  metadataPatch?: Record<string, unknown>;
}) {
  const payment = await tx.payment.findUnique({
    where: { id: input.paymentId },
    select: {
      id: true,
      orderCode: true,
      userId: true,
      amount: true,
      purpose: true,
      method: true,
      status: true,
      metadata: true,
      walletReservation: {
        select: { cashAmount: true, bonusAmount: true, status: true, expiresAt: true },
      },
    },
  });
  if (!payment) throw new Error("پرداخت پیدا نشد.");

  const requestedStatus = input.outcome === "success" ? PaymentStatus.success : PaymentStatus.failed;
  if (payment.status === requestedStatus) {
    return {
      payment: { id: payment.id, orderCode: payment.orderCode, status: payment.status },
      duplicate: true as const,
      allocation: {
        bonusAmount: payment.walletReservation?.bonusAmount ?? 0,
        cashAmount: payment.walletReservation?.cashAmount ?? 0,
        walletAmount: (payment.walletReservation?.bonusAmount ?? 0) + (payment.walletReservation?.cashAmount ?? 0),
        gatewayAmount: Math.max(0, payment.amount - (payment.walletReservation?.bonusAmount ?? 0) - (payment.walletReservation?.cashAmount ?? 0)),
      },
    };
  }
  if (payment.status !== PaymentStatus.created && payment.status !== PaymentStatus.pending_gateway) {
    throw new Error("نتیجه این پرداخت قبلاً نهایی شده و قابل تغییر نیست.");
  }

  if (
    input.outcome === "success"
    && payment.purpose !== PaymentPurpose.wallet_topup
    && (payment.method === PaymentMethod.wallet || payment.method === PaymentMethod.mixed)
    && !payment.walletReservation
  ) {
    throw new Error("پرداخت کیف پول بدون رزرو معتبر قابل نهایی‌سازی نیست.");
  }

  const bonusAmount = payment.purpose === PaymentPurpose.wallet_topup ? 0 : payment.walletReservation?.bonusAmount ?? 0;
  const cashAmount = payment.purpose === PaymentPurpose.wallet_topup ? 0 : payment.walletReservation?.cashAmount ?? 0;
  const walletAmount = bonusAmount + cashAmount;
  const gatewayAmount = payment.amount - walletAmount;
  if (gatewayAmount < 0) throw new Error("جمع رزرو کیف پول از مبلغ پرداخت بیشتر است.");
  const allocation = { bonusAmount, cashAmount, walletAmount, gatewayAmount };
  const method = payment.purpose === PaymentPurpose.wallet_topup
    ? externalMethod(payment.method)
    : walletAmount > 0
      ? gatewayAmount > 0 ? PaymentMethod.mixed : PaymentMethod.wallet
      : externalMethod(payment.method);

  let targetStatus = requestedStatus;
  let gatewayRefundRequired = false;
  if (input.outcome === "success") {
    if (!payment.userId) throw new Error("پرداخت موفق بدون کاربر قابل ثبت نیست.");
    if (payment.purpose === PaymentPurpose.wallet_topup) {
      await recordGatewayAllocation(tx, payment.id, payment.amount);
      await creditWalletTopup(tx, { userId: payment.userId, paymentId: payment.id, amount: payment.amount });
    } else {
      if (walletAmount > 0) {
        const committed = await commitWalletReservation(tx, payment.id);
        if (committed.status === WalletReservationStatus.expired) {
          targetStatus = PaymentStatus.failed;
          gatewayRefundRequired = gatewayAmount > 0;
        }
      }
      await recordGatewayAllocation(tx, payment.id, gatewayAmount);
    }
  } else {
    // A failed gateway attempt did not fund the payment. Only release the
    // wallet hold; allocations represent money that was actually captured.
    await releaseWalletReservation(tx, payment.id);
  }

  const now = new Date();
  const changed = await tx.payment.updateMany({
    where: { id: payment.id, status: payment.status },
    data: {
      status: targetStatus,
      method,
      verifiedAt: targetStatus === PaymentStatus.success ? now : null,
      failedAt: targetStatus === PaymentStatus.failed ? now : null,
      metadata: {
        ...object(payment.metadata),
        walletBonusAmount: allocation.bonusAmount,
        walletCashAmount: allocation.cashAmount,
        gatewayAmount: allocation.gatewayAmount,
        callbackOutcome: input.outcome,
        ...(gatewayRefundRequired
          ? { failureReason: "wallet_reservation_expired", gatewayRefundRequired: true }
          : {}),
        ...(input.metadataPatch ?? {}),
      } as Prisma.InputJsonValue,
    },
  });
  if (changed.count !== 1) throw new Error("وضعیت پرداخت هم‌زمان تغییر کرد؛ نتیجه Callback دوباره بررسی شود.");
  const finalized = await tx.payment.findUniqueOrThrow({
    where: { id: payment.id },
    select: { id: true, orderCode: true, status: true },
  });
  return { payment: finalized, duplicate: false as const, allocation };
}
