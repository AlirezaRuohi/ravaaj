import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import {
  calculateSettlement,
  closeCampaign,
  type CampaignFundingModel,
} from "@/lib/campaign-finance";

export type LifecycleRunOptions = {
  maxScheduled?: number;
  maxEndingSoon?: number;
  maxExpired?: number;
  maxReconciled?: number;
  nearEndCursor?: string | null;
  reconcileCursor?: string | null;
  deadlineAt?: number;
};

export type LifecycleRunResult = {
  published: number;
  endingSoon: number;
  closed: number;
  refundedPayments: number;
  reconciled: number;
  checkpoint: {
    nearEndCursor: string | null;
    reconcileCursor: string | null;
  };
  budgetExhausted: boolean;
};

const BATCH_SIZE = 100;
const PUBLIC_LIFECYCLES = [
  "active",
  "paused",
  "stop_requested",
  "successful",
  "failed",
  "ended",
];

function normalizeLimit(value: number | undefined, fallback = Number.MAX_SAFE_INTEGER) {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value as number)) : fallback;
}

function parseNearEndCursor(value: string | null | undefined) {
  const raw = String(value ?? "").trim();
  const separator = raw.lastIndexOf("|");
  if (separator <= 0 || separator === raw.length - 1) return null;
  const endAt = new Date(raw.slice(0, separator));
  const id = raw.slice(separator + 1);
  return Number.isNaN(endAt.getTime()) || !id ? null : { endAt, id };
}

function nearEndCursor(endAt: Date | null, id: string) {
  return endAt ? `${endAt.toISOString()}|${id}` : null;
}

async function notifyCampaignUsers(input: {
  userIds: Array<string | null | undefined>;
  type: string;
  title: string;
  body: string;
  slug: string;
  dedupeSuffix: string;
}) {
  const ids = [...new Set(input.userIds.filter((id): id is string => Boolean(id)))];
  await Promise.all(
    ids.map((userId) =>
      dbCreateNotification({
        userId,
        type: input.type,
        title: input.title,
        body: input.body,
        entityType: "campaign",
        entitySlug: input.slug,
        targetHref: `/hamrahi/${encodeURIComponent(input.slug)}`,
        dedupeKey: `campaign:${input.slug}:${input.dedupeSuffix}:${userId}`,
      }),
    ),
  );
}

/**
 * Idempotent lifecycle worker. Limits and cursors let the single daily Vercel
 * cron share its execution window fairly with the other maintenance jobs.
 * Calls without options retain the original full-scan behaviour.
 */
export async function runCampaignLifecycle(
  now = new Date(),
  options: LifecycleRunOptions = {},
): Promise<LifecycleRunResult> {
  const result: LifecycleRunResult = {
    published: 0,
    endingSoon: 0,
    closed: 0,
    refundedPayments: 0,
    reconciled: 0,
    checkpoint: {
      nearEndCursor: options.nearEndCursor ?? null,
      reconcileCursor: options.reconcileCursor ?? null,
    },
    budgetExhausted: false,
  };
  const deadlineAt = options.deadlineAt ?? Number.POSITIVE_INFINITY;
  const deadlineReached = () => Date.now() >= deadlineAt;

  const scheduledLimit = normalizeLimit(options.maxScheduled);
  let scheduledChecked = 0;
  while (scheduledChecked < scheduledLimit && !deadlineReached()) {
    const take = Math.min(BATCH_SIZE, scheduledLimit - scheduledChecked);
    const duePublications = await prisma.campaign.findMany({
      where: { lifecycleStatus: "scheduled", scheduledPublishAt: { lte: now } },
      select: {
        id: true,
        slug: true,
        title: true,
        creatorId: true,
        endAt: true,
        scheduledPublishAt: true,
      },
      orderBy: { id: "asc" },
      take,
    });
    if (!duePublications.length) break;
    for (const campaign of duePublications) {
      if (deadlineReached() || scheduledChecked >= scheduledLimit) break;
      scheduledChecked += 1;
      const start = campaign.scheduledPublishAt ?? now;
      const endAt =
        campaign.endAt && campaign.endAt > start
          ? campaign.endAt
          : new Date(start.getTime() + 30 * 86_400_000);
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
    if (duePublications.length < take) break;
  }

  const endingLimit = normalizeLimit(options.maxEndingSoon);
  let endingChecked = 0;
  let nearCursor = parseNearEndCursor(options.nearEndCursor);
  const nearEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  let nearReachedEnd = false;
  while (endingChecked < endingLimit && !deadlineReached()) {
    const take = Math.min(BATCH_SIZE, endingLimit - endingChecked);
    const rows = await prisma.campaign.findMany({
      where: {
        lifecycleStatus: "active",
        endAt: { gt: now, lte: nearEnd },
        ...(nearCursor
          ? {
              OR: [
                { endAt: { gt: nearCursor.endAt, lte: nearEnd } },
                { endAt: nearCursor.endAt, id: { gt: nearCursor.id } },
              ],
            }
          : {}),
      },
      select: { id: true, slug: true, title: true, creatorId: true, endAt: true },
      orderBy: { id: "asc" },
      take,
    });
    if (!rows.length) {
      nearReachedEnd = true;
      break;
    }
    let processedInPage = 0;
    for (const campaign of rows) {
      if (deadlineReached() || endingChecked >= endingLimit) break;
      const supporterRows = await prisma.payment.groupBy({
        where: {
          campaignId: campaign.id,
          status: PaymentStatus.success,
          userId: { not: null },
        },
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
      endingChecked += 1;
      processedInPage += 1;
      result.endingSoon += 1;
      if (campaign.endAt) nearCursor = { endAt: campaign.endAt, id: campaign.id };
    }
    if (processedInPage === rows.length && rows.length < take) {
      nearReachedEnd = true;
      break;
    }
    if (processedInPage < rows.length) break;
  }
  result.checkpoint.nearEndCursor = nearReachedEnd
    ? null
    : nearCursor
      ? nearEndCursor(nearCursor.endAt, nearCursor.id)
      : null;

  const expiredLimit = normalizeLimit(options.maxExpired);
  let expiredChecked = 0;
  while (expiredChecked < expiredLimit && !deadlineReached()) {
    const take = Math.min(BATCH_SIZE, expiredLimit - expiredChecked);
    const expired = await prisma.campaign.findMany({
      where: { lifecycleStatus: "active", endAt: { lte: now } },
      select: {
        id: true,
        slug: true,
        title: true,
        creatorId: true,
        targetAmount: true,
        fundingModel: true,
        feePercent: true,
      },
      orderBy: { id: "asc" },
      take,
    });
    if (!expired.length) break;
    for (const campaign of expired) {
      if (deadlineReached() || expiredChecked >= expiredLimit) break;
      expiredChecked += 1;
      const closed = await prisma.$transaction(
        async (tx) => {
          const payments = await tx.payment.findMany({
            where: { campaignId: campaign.id, status: PaymentStatus.success },
            select: { id: true, amount: true, userId: true },
          });
          const collected = payments.reduce(
            (sum, payment) => sum + Math.max(0, payment.amount),
            0,
          );
          const supporterCount = new Set(
            payments.map((payment) => payment.userId || payment.id),
          ).size;
          const outcome = closeCampaign({
            fundingModel: (
              campaign.fundingModel === "keep-what-you-raise"
                ? "keep-what-you-raise"
                : "all-or-nothing"
            ) as CampaignFundingModel,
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
              data: {
                status: PaymentStatus.refunded,
                refundedAt: now,
                refundReason: "campaign_goal_not_reached",
              },
            });
            refundedCount = refunded.count;
            await tx.campaignOrder.updateMany({
              where: {
                campaignId: campaign.id,
                fulfillmentStatus: {
                  notIn: ["delivered", "canceled", "returned"],
                },
              },
              data: {
                fulfillmentStatus: "canceled",
                fulfillmentNote:
                  "بازپرداخت آزمایشی به‌علت نرسیدن همراهی به هدف",
              },
            });
            await tx.campaignReward.updateMany({
              where: { campaignId: campaign.id },
              data: { reservedCount: 0 },
            });
          }

          await tx.campaignSettlement.upsert({
            where: { campaignId: campaign.id },
            create: {
              campaignId: campaign.id,
              status: outcome.refund
                ? "refunded"
                : outcome.fundStatus === "settlement_pending"
                  ? "eligible"
                  : "pending",
              grossAmount: collected,
              feeAmount: outcome.refund ? 0 : settlement.fee,
              netAmount: outcome.refund ? 0 : settlement.net,
              refundedAmount: outcome.refund ? collected : 0,
              eligibleAt: outcome.refund ? null : now,
              processedAt: outcome.refund ? now : null,
            },
            update: {
              status: outcome.refund
                ? "refunded"
                : outcome.fundStatus === "settlement_pending"
                  ? "eligible"
                  : "pending",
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
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );

      if (!closed) continue;
      result.closed += 1;
      result.refundedPayments += closed.refundedCount;
      const success =
        closed.lifecycle === "successful" || closed.lifecycle === "ended";
      await notifyCampaignUsers({
        userIds: [campaign.creatorId],
        type: success ? "campaign_successful" : "campaign_failed",
        title: success ? "همراهی با موفقیت پایان یافت" : "همراهی به هدف نرسید",
        body: success
          ? `«${campaign.title}» آماده بررسی تسویه است.`
          : `«${campaign.title}» پایان یافت و بازپرداخت‌های آزمایشی ثبت شدند.`,
        slug: campaign.slug,
        dedupeSuffix: `closed:${closed.lifecycle}:creator`,
      });
      await notifyCampaignUsers({
        userIds: closed.supporterUserIds,
        type: closed.refund ? "refund" : "campaign_ended",
        title: closed.refund ? "بازپرداخت همراهی ثبت شد" : "همراهی پایان یافت",
        body: closed.refund
          ? `بازپرداخت آزمایشی «${campaign.title}» ثبت شد.`
          : `«${campaign.title}» با موفقیت پایان یافت.`,
        slug: campaign.slug,
        dedupeSuffix: `closed:${closed.lifecycle}:supporter`,
      });
    }
    if (expired.length < take) break;
  }

  const reconcileLimit = normalizeLimit(options.maxReconciled);
  let reconcileChecked = 0;
  let reconcileCursor = options.reconcileCursor ?? null;
  let reconcileReachedEnd = false;
  while (reconcileChecked < reconcileLimit && !deadlineReached()) {
    const take = Math.min(200, reconcileLimit - reconcileChecked);
    const campaigns = await prisma.campaign.findMany({
      where: {
        lifecycleStatus: { in: PUBLIC_LIFECYCLES },
        ...(reconcileCursor ? { id: { gt: reconcileCursor } } : {}),
      },
      select: { id: true },
      orderBy: { id: "asc" },
      take,
    });
    if (!campaigns.length) {
      reconcileReachedEnd = true;
      break;
    }
    let processedInPage = 0;
    for (const campaign of campaigns) {
      if (deadlineReached() || reconcileChecked >= reconcileLimit) break;
      const [sum, grouped] = await Promise.all([
        prisma.payment.aggregate({
          where: { campaignId: campaign.id, status: PaymentStatus.success },
          _sum: { amount: true },
        }),
        prisma.payment.groupBy({
          where: { campaignId: campaign.id, status: PaymentStatus.success },
          by: ["userId"],
          _count: { _all: true },
        }),
      ]);
      const guests =
        grouped.find((row) => row.userId === null)?._count._all ?? 0;
      const registered = grouped.filter((row) => row.userId !== null).length;
      await prisma.campaign.update({
        where: { id: campaign.id },
        data: {
          currentAmount: sum._sum.amount ?? 0,
          supporterCount: registered + guests,
        },
      });
      reconcileChecked += 1;
      processedInPage += 1;
      result.reconciled += 1;
      reconcileCursor = campaign.id;
    }
    if (processedInPage === campaigns.length && campaigns.length < take) {
      reconcileReachedEnd = true;
      break;
    }
    if (processedInPage < campaigns.length) break;
  }
  result.checkpoint.reconcileCursor = reconcileReachedEnd
    ? null
    : reconcileCursor;
  result.budgetExhausted = deadlineReached();
  return result;
}
