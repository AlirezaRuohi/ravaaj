import { PaymentPurpose, PaymentStatus, Prisma } from "@prisma/client";
import { refundWalletPaymentAllocations, reverseWalletTopup } from "@/lib/wallet/service";
import { buildPaymentRefundPlan } from "@/lib/payments/refund-policy";
import { persistPaymentRefundNotification } from "@/lib/notifications/phase4-events";

type Tx = Prisma.TransactionClient;

function object(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function campaignPaymentContributionAmount(payment: { amount: number; campaignOrder: { rewardShippingCost: number } | null }) {
  return Math.max(0, payment.amount - Math.max(0, payment.campaignOrder?.rewardShippingCost ?? 0));
}

export function campaignPaymentShippingAmount(payment: { campaignOrder: { rewardShippingCost: number } | null }) {
  return Math.max(0, payment.campaignOrder?.rewardShippingCost ?? 0);
}

export function campaignSettlementState(input: {
  lifecycleStatus: string;
  fundingModel: string;
  gross: number;
  refundedAmount: number;
  payoutAmount: number;
  paidAmount: number;
  existingStatus?: string | null;
}) {
  if (input.paidAmount > input.payoutAmount) return "recovery_due";
  if (input.lifecycleStatus === "failed") return input.gross > 0 ? "refunding" : "refunded";
  if (["successful", "ended"].includes(input.lifecycleStatus)) {
    if (input.gross === 0) return input.refundedAmount > 0 ? "refunded" : "pending";
    if (input.refundedAmount > 0 && ["processing", "settled"].includes(input.existingStatus ?? "")) return "refunding";
    if (["processing", "settled", "rejected"].includes(input.existingStatus ?? "")) {
      return input.existingStatus!;
    }
    return "eligible";
  }
  return input.fundingModel === "all-or-nothing" ? "held" : "collecting";
}

/** Rebuild every campaign financial counter from the payment/order source of truth. */
export async function reconcileCampaignFinancials(tx: Tx, campaignId: string) {
  // All writers that rebuild cached campaign finance state share one lock. This
  // prevents a daily reconciliation from overwriting a concurrent payment,
  // refund, order transition, or settlement decision with a stale snapshot.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaignId}`}))`;
  const campaign = await tx.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      feePercent: true,
      platformFeeBps: true,
      fundingModel: true,
      lifecycleStatus: true,
      settlement: { select: { status: true, eligibleAt: true, processedAt: true, paidAmount: true, recoveryAmount: true } },
    },
  });
  if (!campaign) return null;

  const [successful, refunded] = await Promise.all([
    tx.payment.findMany({
      where: { campaignId, status: PaymentStatus.success },
      select: {
        id: true,
        userId: true,
        amount: true,
        campaignOrder: { select: { rewardShippingCost: true } },
      },
    }),
    tx.payment.findMany({
      where: { campaignId, status: PaymentStatus.refunded },
      select: {
        amount: true,
        campaignOrder: { select: { rewardShippingCost: true } },
      },
    }),
  ]);
  // Shipping is collected as part of checkout but is not campaign funding and
  // must not inflate goal progress or platform fee. It is paid to the creator
  // as a separate reimbursement alongside the campaign settlement.
  const gross = successful.reduce((sum, payment) => sum + campaignPaymentContributionAmount(payment), 0);
  const shippingAmount = successful.reduce((sum, payment) => sum + campaignPaymentShippingAmount(payment), 0);
  const supporterCount = new Set(successful.map((payment) => payment.userId || payment.id)).size;
  const feeBps = campaign.platformFeeBps > 0 ? Math.min(10_000, Math.max(0, campaign.platformFeeBps)) : Math.round(Math.min(100, Math.max(0, campaign.feePercent)) * 100);
  const fee = Math.round((gross * feeBps) / 10_000);
  const refundedAmount = refunded.reduce((sum, payment) => sum + campaignPaymentContributionAmount(payment), 0);
  const refundedShippingAmount = refunded.reduce((sum, payment) => sum + campaignPaymentShippingAmount(payment), 0);
  const payoutAmount = Math.max(0, gross - fee + shippingAmount);
  const paidAmount = Math.max(0, campaign.settlement?.paidAmount ?? 0);
  const recoveryAmount = Math.max(0, paidAmount - payoutAmount);
  const terminal = ["successful", "ended"].includes(campaign.lifecycleStatus);
  const settlementStatus = campaignSettlementState({
    lifecycleStatus: campaign.lifecycleStatus,
    fundingModel: campaign.fundingModel,
    gross,
    refundedAmount,
    payoutAmount,
    paidAmount,
    existingStatus: campaign.settlement?.status,
  });
  const fundStatus = campaign.lifecycleStatus === "failed"
    ? recoveryAmount > 0
      ? "recovery_due"
      : (gross > 0 ? "refund_pending" : "refunded")
    : terminal
      ? gross === 0 && refundedAmount === 0
        ? "closed"
        : ({
            refunding: "refund_pending",
            refunded: "refunded",
            processing: "processing",
            settled: "settled",
            rejected: "rejected",
            recovery_due: "recovery_due",
            eligible: "settlement_pending",
            pending: "settlement_pending",
          } as Record<string, string>)[settlementStatus] ?? "settlement_pending"
      : settlementStatus;

  await tx.campaign.update({
    where: { id: campaignId },
    data: {
      currentAmount: gross,
      supporterCount,
      fundStatus,
      platformFeeAmount: terminal ? fee : 0,
      creatorNetAmount: terminal ? payoutAmount : 0,
    },
  });

  // Reward reservations are derived from successful orders, avoiding blind
  // decrement bugs when one supporter has multiple payments or retries.
  const activeOrders = await tx.campaignOrder.findMany({
    where: {
      campaignId,
      rewardId: { not: null },
      payment: { status: PaymentStatus.success },
      fulfillmentStatus: { notIn: ["canceled", "returned"] },
    },
    select: { rewardId: true },
  });
  const reservations = new Map<string, number>();
  for (const order of activeOrders) {
    if (order.rewardId) reservations.set(order.rewardId, (reservations.get(order.rewardId) ?? 0) + 1);
  }
  await tx.campaignReward.updateMany({ where: { campaignId }, data: { reservedCount: 0 } });
  for (const [rewardId, reservedCount] of reservations) {
    await tx.campaignReward.update({ where: { id: rewardId }, data: { reservedCount } });
  }

  const transitionNow = new Date();
  const eligibleAt = settlementStatus === "eligible"
    ? campaign.settlement?.eligibleAt ?? transitionNow
    : campaign.settlement?.eligibleAt ?? null;
  const processedAt = settlementStatus === "refunded"
    ? campaign.settlement?.processedAt ?? transitionNow
    : campaign.settlement?.processedAt ?? null;
  await tx.campaignSettlement.upsert({
    where: { campaignId },
    create: {
      campaignId,
      status: settlementStatus,
      grossAmount: gross,
      feeAmount: fee,
      netAmount: gross - fee,
      shippingAmount,
      payoutAmount,
      refundedAmount,
      refundedShippingAmount,
      paidAmount: 0,
      recoveryAmount: 0,
      eligibleAt,
      processedAt,
    },
    update: {
      status: settlementStatus,
      grossAmount: gross,
      feeAmount: fee,
      netAmount: gross - fee,
      shippingAmount,
      payoutAmount,
      refundedAmount,
      refundedShippingAmount,
      recoveryAmount,
      eligibleAt,
      processedAt,
    },
  });
  return { gross, shippingAmount, payoutAmount, paidAmount, recoveryAmount, supporterCount, fee, refundedAmount, refundedShippingAmount, settlementStatus };
}

/** Rebuild collected amount and the cached willingness counter for a need. */
export async function reconcileNeedFinancials(tx: Tx, needSlug: string) {
  const need = await tx.need.findUnique({ where: { slug: needSlug }, select: { id: true } });
  if (need) await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`need-payment:${need.id}`}))`;
  if (!need) return null;
  const [sum, willingToPayCount] = await Promise.all([
    tx.payment.aggregate({
      where: {
        needId: need.id,
        purpose: PaymentPurpose.need_support,
        method: "manual_card_to_card",
        status: PaymentStatus.success,
        mock: false,
        verifiedAt: { not: null },
        cardTransferTopup: { status: "approved" },
      },
      _sum: { amount: true },
    }),
    tx.entityInteraction.count({ where: { entityType: "need", slug: needSlug, type: "willing_to_pay" } }),
  ]);
  const collectedAmount = sum._sum.amount ?? 0;
  await tx.need.update({ where: { slug: needSlug }, data: { collectedAmount, willingToPayCount } });
  return { collectedAmount, willingToPayCount };
}


export type CampaignBulkRefundResult = {
  refundedCount: number;
  refundedPaymentIds: string[];
  pendingExternalRefunds: number;
  supporterUserIds: Array<string | null>;
};

/**
 * Refund every internally reversible campaign payment and rebuild all derived
 * state. Wallet-only and demo-gateway payments are reversed immediately;
 * payments with a real gateway allocation remain successful until an external
 * refund reference is confirmed through the dedicated admin flow.
 */
export async function refundCampaignPaymentsAndReconcile(
  tx: Tx,
  campaignId: string,
  options: { reason: string; orderNote: string },
): Promise<CampaignBulkRefundResult> {
  // Keep lock order consistent with payment creation and lifecycle closing:
  // finance first, operation-specific lock second.
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaignId}`}))`;
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-refund:${campaignId}`}))`;
  const campaign = await tx.campaign.findUnique({
    where: { id: campaignId },
    select: { id: true, slug: true },
  });
  if (!campaign) {
    return { refundedCount: 0, refundedPaymentIds: [], pendingExternalRefunds: 0, supporterUserIds: [] };
  }

  const payments = await tx.payment.findMany({
    where: { campaignId, status: PaymentStatus.success },
    select: {
      id: true,
      userId: true,
      amount: true,
      orderCode: true,
      mock: true,
      metadata: true,
      allocations: { select: { source: true, amount: true } },
    },
  });
  // Wallet-only payments and demo-gateway payments are fully reversible inside
  // our own transaction. A real gateway allocation must remain pending until
  // its external refund reference is confirmed; wallet funds in a mixed real
  // payment are returned together with that final confirmed refund, never early.
  const automaticallyRefundable = payments.filter((payment) => {
    const plan = buildPaymentRefundPlan(payment.allocations, {
      paymentAmount: payment.amount,
      mockGateway: payment.mock,
    });
    return !plan.requiresExternalConfirmation;
  });
  const automaticallyRefundableIds = automaticallyRefundable.map((payment) => payment.id);
  const pendingExternalRefunds = payments.length - automaticallyRefundable.length;
  const now = new Date();

  let refundedCount = 0;
  if (automaticallyRefundableIds.length) {
    const changed = await tx.payment.updateMany({
      where: { id: { in: automaticallyRefundableIds }, status: PaymentStatus.success },
      data: {
        status: PaymentStatus.refunded,
        refundedAt: now,
        refundReason: options.reason,
      },
    });
    refundedCount = changed.count;
    // Preserve the semantic difference between an unfulfilled cancellation and
    // a delivered item that came back after refund.
    await tx.campaignOrder.updateMany({
      where: {
        campaignId,
        paymentId: { in: automaticallyRefundableIds },
        fulfillmentStatus: { in: ["delivered", "picked_up"] },
      },
      data: { fulfillmentStatus: "returned", fulfillmentNote: options.orderNote },
    });
    await tx.campaignOrder.updateMany({
      where: {
        campaignId,
        paymentId: { in: automaticallyRefundableIds },
        fulfillmentStatus: { not: "returned" },
      },
      data: { fulfillmentStatus: "canceled", fulfillmentNote: options.orderNote },
    });
    for (const payment of automaticallyRefundable) {
      if (!payment.userId) continue;
      await refundWalletPaymentAllocations(tx, {
        userId: payment.userId,
        paymentId: payment.id,
        reason: options.reason,
      });
      await persistPaymentRefundNotification(tx, {
        id: payment.id,
        userId: payment.userId,
        amount: payment.amount,
        orderCode: payment.orderCode,
      });
    }
  }

  const interactionUsers = Array.from(new Set(
    automaticallyRefundable
      .filter((payment) => object(payment.metadata).interactionCreatedByPayment === true)
      .map((payment) => payment.userId)
      .filter((userId): userId is string => Boolean(userId)),
  ));
  if (interactionUsers.length) {
    const remaining = await tx.payment.findMany({
      where: {
        campaignId,
        userId: { in: interactionUsers },
        status: PaymentStatus.success,
      },
      distinct: ["userId"],
      select: { userId: true },
    });
    const remainingIds = new Set(remaining.map((row) => row.userId).filter(Boolean));
    const removable = interactionUsers.filter((userId) => !remainingIds.has(userId));
    if (removable.length) {
      await tx.entityInteraction.deleteMany({
        where: {
          userId: { in: removable },
          entityType: "campaign",
          slug: campaign.slug,
          type: "support",
        },
      });
    }
  }

  await reconcileCampaignFinancials(tx, campaignId);
  return {
    refundedCount,
    refundedPaymentIds: automaticallyRefundableIds,
    pendingExternalRefunds,
    supporterUserIds: payments.map((payment) => payment.userId),
  };
}

export class ExternalRefundConfirmationRequiredError extends Error {
  constructor() {
    super("پرداخت دستی/واقعی فقط پس از ثبت مرجع بازپرداخت خارجی قابل Refund است.");
  }
}

/** Atomically refund one payment and rebuild every affected aggregate. */
export async function refundPaymentAndReconcile(
  tx: Tx,
  paymentId: string,
  options: { reason: string; allowExternal?: boolean; externalReference?: string } = { reason: "admin_refund" },
) {
  const target = await tx.payment.findUnique({
    where: { id: paymentId },
    select: { campaignId: true, needId: true },
  });
  if (!target) return null;
  if (target.campaignId) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${target.campaignId}`}))`;
  } else if (target.needId) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`need-payment:${target.needId}`}))`;
  }
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`payment-refund:${paymentId}`}))`;
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      status: true,
      mock: true,
      purpose: true,
      amount: true,
      orderCode: true,
      userId: true,
      campaignId: true,
      needId: true,
      need: { select: { slug: true } },
      metadata: true,
      campaignOrder: { select: { id: true, fulfillmentStatus: true } },
      allocations: { select: { source: true, amount: true } },
    },
  });
  if (!payment) return null;
  if (payment.status === PaymentStatus.refunded) return { beforeStatus: payment.status, alreadyRefunded: true };
  if (payment.status !== PaymentStatus.success) throw new Error("فقط پرداخت موفق قابل Refund است.");
  const refundPlan = buildPaymentRefundPlan(payment.allocations, {
    paymentAmount: payment.amount,
    mockGateway: payment.mock,
  });
  if (refundPlan.requiresExternalConfirmation && !options.allowExternal) {
    throw new ExternalRefundConfirmationRequiredError();
  }
  if (refundPlan.requiresExternalConfirmation && options.allowExternal && !options.externalReference?.trim()) {
    throw new ExternalRefundConfirmationRequiredError();
  }

  const metadata = object(payment.metadata);
  const entityKind = payment.campaignId ? "campaign" : payment.needId ? "need" : typeof metadata.entityKind === "string" ? metadata.entityKind : "";
  const entitySlug = payment.need?.slug ?? (typeof metadata.entitySlug === "string" ? metadata.entitySlug : "");
  const interactionCreatedByPayment = metadata.interactionCreatedByPayment === true;
  const now = new Date();

  const changed = await tx.payment.updateMany({
    where: { id: payment.id, status: PaymentStatus.success },
    data: {
      status: PaymentStatus.refunded,
      refundedAt: now,
      refundReason: options.reason,
      ...(options.externalReference
        ? { metadata: { ...metadata, externalRefundReference: options.externalReference, externalRefundConfirmedAt: now.toISOString(), refundPolicy: "same-source-v1", refundGatewayAmount: refundPlan.gatewayAmount, refundWalletCashAmount: refundPlan.walletCashAmount, refundWalletBonusAmount: refundPlan.walletBonusAmount } as Prisma.InputJsonValue }
        : {}),
    },
  });
  if (changed.count !== 1) {
    const latest = await tx.payment.findUnique({ where: { id: payment.id }, select: { status: true } });
    if (latest?.status === PaymentStatus.refunded) {
      return { beforeStatus: latest.status, alreadyRefunded: true };
    }
    throw new Error("وضعیت پرداخت هم‌زمان تغییر کرد؛ عملیات را با داده تازه دوباره اجرا کن.");
  }
  if (payment.userId) {
    if (payment.purpose === PaymentPurpose.wallet_topup) {
      await reverseWalletTopup(tx, {
        userId: payment.userId,
        paymentId: payment.id,
        amount: payment.amount,
        reason: options.reason,
      });
    } else {
      await refundWalletPaymentAllocations(tx, {
        userId: payment.userId,
        paymentId: payment.id,
        reason: options.reason,
      });
    }
  }

  await persistPaymentRefundNotification(tx, {
    id: payment.id,
    userId: payment.userId,
    amount: payment.amount,
    orderCode: payment.orderCode,
  });

  if (payment.campaignOrder) {
    await tx.campaignOrder.update({
      where: { id: payment.campaignOrder.id },
      data: {
        fulfillmentStatus: ["delivered", "picked_up"].includes(payment.campaignOrder.fulfillmentStatus) ? "returned" : "canceled",
        fulfillmentNote: "سفارش به‌دلیل Refund پرداخت لغو شد.",
      },
    });
  }

  if (interactionCreatedByPayment && payment.userId && entitySlug && ["campaign", "need"].includes(entityKind)) {
    const remainingPayments = entityKind === "campaign" && payment.campaignId
      ? await tx.payment.count({ where: { campaignId: payment.campaignId, userId: payment.userId, status: PaymentStatus.success } })
      : payment.needId
        ? await tx.payment.count({ where: { needId: payment.needId, userId: payment.userId, status: PaymentStatus.success } })
        : await tx.payment.count({
          where: {
            userId: payment.userId,
            status: PaymentStatus.success,
            AND: [
              { metadata: { path: ["entityKind"], equals: entityKind } },
              { metadata: { path: ["entitySlug"], equals: entitySlug } },
            ],
          },
          });
    if (remainingPayments === 0) {
      await tx.entityInteraction.deleteMany({
        where: {
          userId: payment.userId,
          entityType: entityKind,
          slug: entitySlug,
          type: entityKind === "need" ? "willing_to_pay" : "support",
        },
      });
    }
  }

  if (payment.campaignId) await reconcileCampaignFinancials(tx, payment.campaignId);
  if (entityKind === "need" && entitySlug) await reconcileNeedFinancials(tx, entitySlug);
  return { beforeStatus: payment.status, alreadyRefunded: false };
}
