import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { calculateSettlement, closeCampaign, type CampaignFundingModel } from "@/lib/campaign-finance";

type LifecycleRunResult = {
  published: number;
  endingSoon: number;
  closed: number;
  refundedPayments: number;
  reconciled: number;
};

const BATCH_SIZE = 100;
const PUBLIC_LIFECYCLES = ["active", "paused", "stop_requested", "successful", "failed", "ended"];

async function notifyCampaignUsers(input: {
  userIds: Array<string | null | undefined>;
  type: string;
  title: string;
  body: string;
  slug: string;
  dedupeSuffix: string;
}) {
  const ids = [...new Set(input.userIds.filter((id): id is string => Boolean(id)))];
  await Promise.all(ids.map((userId) => dbCreateNotification({
    userId,
    type: input.type,
    title: input.title,
    body: input.body,
    entityType: "campaign",
    entitySlug: input.slug,
    targetHref: `/hamrahi/${encodeURIComponent(input.slug)}`,
    dedupeKey: `campaign:${input.slug}:${input.dedupeSuffix}:${userId}`,
  })));
}

/**
 * Idempotent lifecycle worker. Every changing phase is processed in batches
 * until no matching row remains, so a large data set is not silently truncated.
 */
export async function runCampaignLifecycle(now = new Date()): Promise<LifecycleRunResult> {
  const result: LifecycleRunResult = { published: 0, endingSoon: 0, closed: 0, refundedPayments: 0, reconciled: 0 };

  // Scheduled publications: state changes remove processed rows from the query.
  while (true) {
    const duePublications = await prisma.campaign.findMany({
      where: { lifecycleStatus: "scheduled", scheduledPublishAt: { lte: now } },
      select: { id: true, slug: true, title: true, creatorId: true, endAt: true, scheduledPublishAt: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
    });
    if (!duePublications.length) break;
    for (const campaign of duePublications) {
      const start = campaign.scheduledPublishAt ?? now;
      const endAt = campaign.endAt && campaign.endAt > start ? campaign.endAt : new Date(start.getTime() + 30 * 86_400_000);
      const changed = await prisma.campaign.updateMany({
        where: { id: campaign.id, lifecycleStatus: "scheduled" },
        data: {
          status: ReviewStatus.published,
          lifecycleStatus: "active",
          publishedAt: start,
          endAt,
          paymentEnabled: true,
          fundStatus: "collecting",
        },
      });
      result.published += changed.count;
      if (changed.count && campaign.creatorId) {
        await notifyCampaignUsers({
          userIds: [campaign.creatorId],
          type: "campaign_published",
          title: "همراهی منتشر شد",
          body: `«${campaign.title}» طبق زمان‌بندی منتشر شد.`,
          slug: campaign.slug,
          dedupeSuffix: "published",
        });
      }
    }
  }

  // A 24-hour reminder. dedupeKey makes repeated cron runs safe.
  let nearCursor: string | undefined;
  const nearEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  while (true) {
    const rows = await prisma.campaign.findMany({
      where: { lifecycleStatus: "active", endAt: { gt: now, lte: nearEnd } },
      select: { id: true, slug: true, title: true, creatorId: true, endAt: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
      ...(nearCursor ? { cursor: { id: nearCursor }, skip: 1 } : {}),
    });
    if (!rows.length) break;
    for (const campaign of rows) {
      const supporterRows = await prisma.payment.groupBy({
        where: { campaignId: campaign.id, status: PaymentStatus.success, userId: { not: null } },
        by: ["userId"],
      });
      await notifyCampaignUsers({
        userIds: [campaign.creatorId, ...supporterRows.map((row) => row.userId)],
        type: "campaign_ending_soon",
        title: "پایان همراهی نزدیک است",
        body: `کمتر از یک روز تا پایان «${campaign.title}» باقی مانده است.`,
        slug: campaign.slug,
        dedupeSuffix: `ending-soon:${campaign.endAt?.toISOString().slice(0, 10) ?? "unknown"}`,
      });
      result.endingSoon += 1;
    }
    nearCursor = rows.at(-1)?.id;
    if (rows.length < BATCH_SIZE) break;
  }

  // Expired campaigns: state changes remove processed rows from the query.
  while (true) {
    const expired = await prisma.campaign.findMany({
      where: { lifecycleStatus: "active", endAt: { lte: now } },
      select: { id: true, slug: true, title: true, creatorId: true, targetAmount: true, fundingModel: true, feePercent: true },
      orderBy: { id: "asc" },
      take: BATCH_SIZE,
    });
    if (!expired.length) break;
    for (const campaign of expired) {
      const closed = await prisma.$transaction(async (tx) => {
        const payments = await tx.payment.findMany({
          where: { campaignId: campaign.id, status: PaymentStatus.success },
          select: { id: true, amount: true, userId: true },
        });
        const collected = payments.reduce((sum, payment) => sum + Math.max(0, payment.amount), 0);
        const supporterCount = new Set(payments.map((payment) => payment.userId || payment.id)).size;
        const outcome = closeCampaign({
          fundingModel: (campaign.fundingModel === "keep-what-you-raise" ? "keep-what-you-raise" : "all-or-nothing") as CampaignFundingModel,
          collected,
          target: campaign.targetAmount ?? 0,
        });
        const settlement = calculateSettlement(collected, campaign.feePercent);

        const changed = await tx.campaign.updateMany({
          where: { id: campaign.id, lifecycleStatus: "active" },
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
        if (!changed.count) return null;

        let refundedCount = 0;
        if (outcome.refund) {
          const refunded = await tx.payment.updateMany({
            where: { campaignId: campaign.id, status: PaymentStatus.success },
            data: { status: PaymentStatus.refunded, refundedAt: now, refundReason: "campaign_goal_not_reached" },
          });
          refundedCount = refunded.count;
          await tx.campaignOrder.updateMany({
            where: { campaignId: campaign.id, fulfillmentStatus: { notIn: ["delivered", "canceled", "returned"] } },
            data: { fulfillmentStatus: "canceled", fulfillmentNote: "بازپرداخت آزمایشی به‌علت نرسیدن همراهی به هدف" },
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
        return {
          lifecycle: outcome.lifecycle,
          refund: outcome.refund,
          supporterUserIds: payments.map((payment) => payment.userId),
          refundedCount,
        };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

      if (!closed) continue;
      result.closed += 1;
      result.refundedPayments += closed.refundedCount;
      const success = closed.lifecycle === "successful" || closed.lifecycle === "ended";
      await notifyCampaignUsers({
        userIds: [campaign.creatorId],
        type: success ? "campaign_successful" : "campaign_failed",
        title: success ? "همراهی با موفقیت پایان یافت" : "همراهی به هدف نرسید",
        body: success ? `«${campaign.title}» آماده بررسی تسویه است.` : `«${campaign.title}» پایان یافت و بازپرداخت‌های آزمایشی ثبت شدند.`,
        slug: campaign.slug,
        dedupeSuffix: `closed:${closed.lifecycle}:creator`,
      });
      await notifyCampaignUsers({
        userIds: closed.supporterUserIds,
        type: closed.refund ? "refund" : "campaign_ended",
        title: closed.refund ? "بازپرداخت همراهی ثبت شد" : "همراهی پایان یافت",
        body: closed.refund ? `بازپرداخت آزمایشی «${campaign.title}» ثبت شد.` : `«${campaign.title}» با موفقیت پایان یافت.`,
        slug: campaign.slug,
        dedupeSuffix: `closed:${closed.lifecycle}:supporter`,
      });
    }
  }

  // Successful payments remain the source of truth for cached counters.
  let reconcileCursor: string | undefined;
  while (true) {
    const campaigns = await prisma.campaign.findMany({
      where: { lifecycleStatus: { in: PUBLIC_LIFECYCLES } },
      select: { id: true },
      orderBy: { id: "asc" },
      take: 200,
      ...(reconcileCursor ? { cursor: { id: reconcileCursor }, skip: 1 } : {}),
    });
    if (!campaigns.length) break;
    for (const campaign of campaigns) {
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
    reconcileCursor = campaigns.at(-1)?.id;
    if (campaigns.length < 200) break;
  }

  return result;
}
