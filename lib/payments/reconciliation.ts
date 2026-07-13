import { PaymentStatus, Prisma } from "@prisma/client";

type Tx = Prisma.TransactionClient;

function object(value: Prisma.JsonValue | null | undefined): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function campaignSettlementState(input: {
  lifecycleStatus: string;
  fundingModel: string;
  gross: number;
  refundedAmount: number;
  existingStatus?: string | null;
}) {
  if (input.lifecycleStatus === "failed") return input.gross > 0 ? "refunding" : "refunded";
  if (["successful", "ended"].includes(input.lifecycleStatus)) {
    if (input.refundedAmount > 0 && input.gross === 0) return "refunded";
    if (input.refundedAmount > 0 && input.existingStatus === "settled") return "refunding";
    return input.existingStatus === "settled" ? "settled" : "eligible";
  }
  return input.fundingModel === "all-or-nothing" ? "held" : "collecting";
}

/** Rebuild every campaign financial counter from the payment/order source of truth. */
export async function reconcileCampaignFinancials(tx: Tx, campaignId: string) {
  const campaign = await tx.campaign.findUnique({
    where: { id: campaignId },
    select: {
      id: true,
      feePercent: true,
      fundingModel: true,
      lifecycleStatus: true,
      settlement: { select: { status: true } },
    },
  });
  if (!campaign) return null;

  const [successful, refunded] = await Promise.all([
    tx.payment.findMany({
      where: { campaignId, status: PaymentStatus.success },
      select: { id: true, userId: true, amount: true },
    }),
    tx.payment.aggregate({
      where: { campaignId, status: PaymentStatus.refunded },
      _sum: { amount: true },
    }),
  ]);
  const gross = successful.reduce((sum, payment) => sum + Math.max(0, payment.amount), 0);
  const supporterCount = new Set(successful.map((payment) => payment.userId || payment.id)).size;
  const fee = Math.round((gross * Math.max(0, campaign.feePercent)) / 100);
  const refundedAmount = refunded._sum.amount ?? 0;
  const terminal = ["successful", "ended"].includes(campaign.lifecycleStatus);
  const settlementStatus = campaignSettlementState({
    lifecycleStatus: campaign.lifecycleStatus,
    fundingModel: campaign.fundingModel,
    gross,
    refundedAmount,
    existingStatus: campaign.settlement?.status,
  });
  const fundStatus = campaign.lifecycleStatus === "failed"
    ? (gross > 0 ? "refund_pending" : "refunded")
    : terminal
      ? settlementStatus === "refunding"
        ? "refund_pending"
        : settlementStatus === "refunded"
          ? "refunded"
          : "settlement_pending"
      : settlementStatus;

  await tx.campaign.update({
    where: { id: campaignId },
    data: {
      currentAmount: gross,
      supporterCount,
      fundStatus,
      platformFeeAmount: terminal ? fee : 0,
      creatorNetAmount: terminal ? gross - fee : 0,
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

  const processedAt = settlementStatus === "refunded" ? new Date() : undefined;
  await tx.campaignSettlement.upsert({
    where: { campaignId },
    create: {
      campaignId,
      status: settlementStatus,
      grossAmount: gross,
      feeAmount: fee,
      netAmount: gross - fee,
      refundedAmount,
      eligibleAt: settlementStatus === "eligible" ? new Date() : null,
      processedAt: processedAt ?? null,
    },
    update: {
      status: settlementStatus,
      grossAmount: gross,
      feeAmount: fee,
      netAmount: gross - fee,
      refundedAmount,
      ...(settlementStatus === "eligible" ? { eligibleAt: new Date() } : {}),
      ...(processedAt ? { processedAt } : {}),
    },
  });
  return { gross, supporterCount, fee, refundedAmount, settlementStatus };
}

/** Rebuild collected amount and the cached willingness counter for a need. */
export async function reconcileNeedFinancials(tx: Tx, needSlug: string) {
  const need = await tx.need.findUnique({ where: { slug: needSlug }, select: { id: true } });
  if (!need) return null;
  const [sum, willingToPayCount] = await Promise.all([
    tx.payment.aggregate({
      where: {
        needId: need.id,
        status: PaymentStatus.success,
      },
      _sum: { amount: true },
    }),
    tx.entityInteraction.count({ where: { entityType: "need", slug: needSlug, type: "willing_to_pay" } }),
  ]);
  const collectedAmount = sum._sum.amount ?? 0;
  await tx.need.update({ where: { slug: needSlug }, data: { collectedAmount, willingToPayCount } });
  return { collectedAmount, willingToPayCount };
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
  const payment = await tx.payment.findUnique({
    where: { id: paymentId },
    select: {
      id: true,
      status: true,
      mock: true,
      userId: true,
      campaignId: true,
      needId: true,
      need: { select: { slug: true } },
      metadata: true,
      campaignOrder: { select: { id: true, fulfillmentStatus: true } },
    },
  });
  if (!payment) return null;
  if (payment.status === PaymentStatus.refunded) return { beforeStatus: payment.status, alreadyRefunded: true };
  if (payment.status !== PaymentStatus.success) throw new Error("فقط پرداخت موفق قابل Refund است.");
  if (!payment.mock && !options.allowExternal) throw new ExternalRefundConfirmationRequiredError();

  const metadata = object(payment.metadata);
  const entityKind = payment.campaignId ? "campaign" : payment.needId ? "need" : typeof metadata.entityKind === "string" ? metadata.entityKind : "";
  const entitySlug = payment.need?.slug ?? (typeof metadata.entitySlug === "string" ? metadata.entitySlug : "");
  const interactionCreatedByPayment = metadata.interactionCreatedByPayment === true;
  const now = new Date();

  await tx.payment.update({
    where: { id: payment.id },
    data: {
      status: PaymentStatus.refunded,
      refundedAt: now,
      refundReason: options.reason,
      ...(options.externalReference
        ? { metadata: { ...metadata, externalRefundReference: options.externalReference, externalRefundConfirmedAt: now.toISOString() } as Prisma.InputJsonValue }
        : {}),
    },
  });
  if (payment.campaignOrder) {
    await tx.campaignOrder.update({
      where: { id: payment.campaignOrder.id },
      data: {
        fulfillmentStatus: payment.campaignOrder.fulfillmentStatus === "delivered" ? "returned" : "canceled",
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
