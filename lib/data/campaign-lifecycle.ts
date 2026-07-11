import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { calculateSettlement, closeCampaign, type CampaignFundingModel } from "@/lib/campaign-finance";

type LifecycleRunResult = {
  published: number;
  closed: number;
  refundedPayments: number;
  reconciled: number;
};

/**
 * Idempotent lifecycle worker. It is safe to call every few minutes: due
 * publications and expirations are selected by state and all writes are made
 * inside serializable transactions.
 */
export async function runCampaignLifecycle(now = new Date()): Promise<LifecycleRunResult> {
  const result: LifecycleRunResult = { published: 0, closed: 0, refundedPayments: 0, reconciled: 0 };

  const duePublications = await prisma.campaign.findMany({
    where: {
      lifecycleStatus: "scheduled",
      scheduledPublishAt: { lte: now },
    },
    select: { id: true, endAt: true, scheduledPublishAt: true },
    take: 100,
  });
  for (const campaign of duePublications) {
    const start = campaign.scheduledPublishAt ?? now;
    const endAt = campaign.endAt && campaign.endAt > start
      ? campaign.endAt
      : new Date(start.getTime() + 30 * 86_400_000);
    const changed = await prisma.campaign.updateMany({
      where: { id: campaign.id, lifecycleStatus: "scheduled" },
      data: { status: ReviewStatus.published, lifecycleStatus: "active", publishedAt: start, endAt, paymentEnabled: true, fundStatus: "collecting" },
    });
    result.published += changed.count;
  }

  const expired = await prisma.campaign.findMany({
    where: { lifecycleStatus: "active", endAt: { lte: now } },
    select: { id: true, targetAmount: true, fundingModel: true, feePercent: true },
    take: 100,
  });
  for (const campaign of expired) {
    await prisma.$transaction(async (tx) => {
      const payments = await tx.payment.findMany({
        where: { campaignId: campaign.id, status: PaymentStatus.success },
        select: { id: true, amount: true, userId: true },
      });
      const collected = payments.reduce((sum, payment) => sum + Math.max(0, payment.amount), 0);
      const supporterCount = new Set(payments.map((payment) => payment.userId || payment.id)).size;
      const outcome = closeCampaign({
        fundingModel: campaign.fundingModel === "keep-what-you-raise" ? "keep-what-you-raise" : "all-or-nothing" as CampaignFundingModel,
        collected,
        target: campaign.targetAmount ?? 0,
      });
      const settlement = calculateSettlement(collected, campaign.feePercent);

      await tx.campaign.update({
        where: { id: campaign.id },
        data: {
          lifecycleStatus: outcome.lifecycle,
          fundStatus: outcome.fundStatus,
          paymentEnabled: false,
          currentAmount: outcome.refund ? 0 : collected,
          supporterCount,
          platformFeeAmount: outcome.refund ? 0 : settlement.fee,
          creatorNetAmount: outcome.refund ? 0 : settlement.net,
          endedAt: now,
          failedAt: outcome.lifecycle === "failed" ? now : null,
        },
      });

      if (outcome.refund) {
        const refunded = await tx.payment.updateMany({
          where: { campaignId: campaign.id, status: PaymentStatus.success },
          data: { status: PaymentStatus.refunded, refundedAt: now, refundReason: "campaign_goal_not_reached" },
        });
        result.refundedPayments += refunded.count;
        await tx.campaignOrder.updateMany({
          where: { campaignId: campaign.id, fulfillmentStatus: { notIn: ["delivered", "canceled", "returned"] } },
          data: { fulfillmentStatus: "canceled", fulfillmentNote: "بازپرداخت خودکار به‌علت نرسیدن همراهی به هدف" },
        });
        await tx.campaignReward.updateMany({ where: { campaignId: campaign.id }, data: { reservedCount: 0 } });
      }

      await tx.campaignSettlement.upsert({
        where: { campaignId: campaign.id },
        create: {
          campaignId: campaign.id,
          status: outcome.refund ? "refunded" : outcome.fundStatus === "settlement_pending" ? "eligible" : "pending",
          grossAmount: collected,
          feeAmount: outcome.refund ? 0 : settlement.fee,
          netAmount: outcome.refund ? 0 : settlement.net,
          refundedAmount: outcome.refund ? collected : 0,
          eligibleAt: outcome.refund ? null : now,
          processedAt: outcome.refund ? now : null,
        },
        update: {
          status: outcome.refund ? "refunded" : outcome.fundStatus === "settlement_pending" ? "eligible" : "pending",
          grossAmount: collected,
          feeAmount: outcome.refund ? 0 : settlement.fee,
          netAmount: outcome.refund ? 0 : settlement.net,
          refundedAmount: outcome.refund ? collected : 0,
          eligibleAt: outcome.refund ? null : now,
          processedAt: outcome.refund ? now : undefined,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    result.closed += 1;
  }

  // Cache reconciliation: successful payments are the source of truth. This
  // prevents a failed post-payment counter update from corrupting public data.
  const activeCampaigns = await prisma.campaign.findMany({
    where: { lifecycleStatus: { in: ["active", "paused", "stop_requested", "successful", "ended"] } },
    select: { id: true },
    take: 500,
  });
  for (const campaign of activeCampaigns) {
    const [sum, grouped] = await Promise.all([
      prisma.payment.aggregate({ where: { campaignId: campaign.id, status: PaymentStatus.success }, _sum: { amount: true } }),
      prisma.payment.groupBy({ where: { campaignId: campaign.id, status: PaymentStatus.success }, by: ["userId"], _count: { _all: true } }),
    ]);
    const guests = grouped.find((row) => row.userId === null)?._count._all ?? 0;
    const registered = grouped.filter((row) => row.userId !== null).length;
    await prisma.campaign.update({
      where: { id: campaign.id },
      data: { currentAmount: sum._sum.amount ?? 0, supporterCount: registered + guests },
    });
    result.reconciled += 1;
  }

  return result;
}
