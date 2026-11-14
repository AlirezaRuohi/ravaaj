import { mutatePublicDiscovery } from "@/lib/cache/public-discovery";
import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { closeCampaign, type CampaignFundingModel } from "@/lib/campaign-finance";
import { campaignPaymentContributionAmount, reconcileCampaignFinancials, refundCampaignPaymentsAndReconcile } from "@/lib/payments/reconciliation";
import { publishCampaignLifecycle } from "@/lib/campaign-publication";
import { CampaignPublicationValidationError } from "@/lib/campaign-public-content";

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
  await Promise.allSettled(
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
  return mutatePublicDiscovery<LifecycleRunResult>(["campaign", "need"], async () => {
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
          metadata: true,
        },
        orderBy: { id: "asc" },
        take,
      });
      if (!duePublications.length) break;
      for (const campaign of duePublications) {
        if (deadlineReached() || scheduledChecked >= scheduledLimit) break;
        scheduledChecked += 1;
        let publication: { count: number; paymentEnabled: boolean; settlementVerified: boolean; paymentPreference: boolean };
        try {
          publication = await prisma.$transaction(async (tx) => {
            const result = await publishCampaignLifecycle(tx, campaign.id, {
              publishedAt: now,
              expectedLifecycle: "scheduled",
            });
            return {
              count: result ? 1 : 0,
              paymentEnabled: Boolean(result?.paymentEnabled),
              settlementVerified: Boolean(result?.settlementVerified),
              paymentPreference: Boolean(result?.paymentPreference),
            };
          }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
        } catch (error) {
          if (!(error instanceof CampaignPublicationValidationError)) throw error;
          console.warn("[campaign:lifecycle] scheduled publication blocked", {
            campaignId: campaign.id,
            errors: error.errors,
          });
          const metadata = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata)
            ? campaign.metadata as Record<string, unknown>
            : {};
          await prisma.campaign.updateMany({
            where: { id: campaign.id, lifecycleStatus: "scheduled" },
            data: {
              status: ReviewStatus.needs_edit,
              lifecycleStatus: "needs_edit",
              scheduledPublishAt: null,
              metadata: {
                ...metadata,
                publicationValidationErrors: error.errors,
                publicationValidationBlockedAt: now.toISOString(),
              } as Prisma.InputJsonValue,
            },
          });
          if (campaign.creatorId) {
            await notifyCampaignUsers({
              userIds: [campaign.creatorId],
              type: "campaign_publication_blocked",
              title: "همراهی برای انتشار نیاز به اصلاح دارد",
              body: error.errors[0] || "محتوای همراهی را کامل کن و دوباره برای انتشار بفرست.",
              slug: campaign.slug,
              dedupeSuffix: `publication-blocked:${campaign.scheduledPublishAt?.toISOString() ?? "scheduled"}`,
            });
          }
          continue;
        }
        result.published += publication.count;
        if (publication.count && campaign.creatorId) {
          await notifyCampaignUsers({
            userIds: [campaign.creatorId],
            type: "campaign_published",
            title: "همراهی منتشر شد",
            body: publication.paymentEnabled
              ? `«${campaign.title}» طبق زمان‌بندی منتشر شد.`
              : !publication.paymentPreference
                ? `«${campaign.title}» منتشر شد، اما طبق تنظیم مدیریت دریافت وجه غیرفعال باقی ماند.`
                : `«${campaign.title}» منتشر شد، اما دریافت وجه تا تأیید حساب تسویه غیرفعال می‌ماند.`,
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
        orderBy: [{ endAt: "asc" }, { id: "asc" }],
        take,
      });
      if (!rows.length) {
        nearReachedEnd = true;
        break;
      }
      const supporterRows = await prisma.payment.findMany({
        where: {
          campaignId: { in: rows.map((campaign) => campaign.id) },
          status: PaymentStatus.success,
          userId: { not: null },
        },
        distinct: ["campaignId", "userId"],
        select: { campaignId: true, userId: true },
      });
      const supportersByCampaign = new Map<string, Array<string | null>>();
      for (const supporter of supporterRows) {
        const list = supportersByCampaign.get(supporter.campaignId ?? "") ?? [];
        list.push(supporter.userId);
        supportersByCampaign.set(supporter.campaignId ?? "", list);
      }
      let processedInPage = 0;
      for (const campaign of rows) {
        if (deadlineReached() || endingChecked >= endingLimit) break;
        await notifyCampaignUsers({
          userIds: [campaign.creatorId, ...(supportersByCampaign.get(campaign.id) ?? [])],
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
            await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaign.id}`}))`;
            const currentCampaign = await tx.campaign.findUnique({
              where: { id: campaign.id },
              select: {
                id: true,
                lifecycleStatus: true,
                endAt: true,
                targetAmount: true,
                fundingModel: true,
              },
            });
            if (
              !currentCampaign
              || currentCampaign.lifecycleStatus !== "active"
              || !currentCampaign.endAt
              || currentCampaign.endAt > now
            ) return null;

            const payments = await tx.payment.findMany({
              where: { campaignId: campaign.id, status: PaymentStatus.success },
              select: { id: true, amount: true, userId: true, mock: true, campaignOrder: { select: { rewardShippingCost: true } } },
            });
            const collected = payments.reduce(
              (sum, payment) => sum + campaignPaymentContributionAmount(payment),
              0,
            );
            const supporterCount = new Set(
              payments.map((payment) => payment.userId || payment.id),
            ).size;
            const outcome = closeCampaign({
              fundingModel: (
                currentCampaign.fundingModel === "keep-what-you-raise"
                  ? "keep-what-you-raise"
                  : "all-or-nothing"
              ) as CampaignFundingModel,
              collected,
              target: currentCampaign.targetAmount ?? 0,
            });
            const changed = await tx.campaign.updateMany({
              where: { id: campaign.id, lifecycleStatus: "active" },
              data: {
                lifecycleStatus: outcome.lifecycle,
                fundStatus: outcome.fundStatus,
                paymentEnabled: false,
                currentAmount: collected,
                supporterCount,
                endedAt: now,
                failedAt: outcome.lifecycle === "failed" ? now : null,
              },
            });
            if (!changed.count) return null;

            let refundedCount = 0;
            let pendingExternalRefunds = 0;
            let supporterUserIds = payments.map((payment) => payment.userId);
            if (outcome.refund) {
              const refunded = await refundCampaignPaymentsAndReconcile(tx, campaign.id, {
                reason: "campaign_goal_not_reached",
                orderNote: "بازپرداخت آزمایشی به‌علت نرسیدن همراهی به هدف",
              });
              refundedCount = refunded.refundedCount;
              pendingExternalRefunds = refunded.pendingExternalRefunds;
              supporterUserIds = refunded.supporterUserIds;
            } else {
              await reconcileCampaignFinancials(tx, campaign.id);
            }
            return {
              lifecycle: outcome.lifecycle,
              refund: outcome.refund,
              supporterUserIds,
              refundedCount,
              pendingExternalRefunds,
            };
          },
          { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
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
            : closed.pendingExternalRefunds > 0
              ? `«${campaign.title}» پایان یافت؛ بازپرداخت‌های آزمایشی ثبت شدند و ${closed.pendingExternalRefunds.toLocaleString("fa-IR")} پرداخت بیرونی نیازمند بازپرداخت دستی است.`
              : `«${campaign.title}» پایان یافت و بازپرداخت‌های آزمایشی ثبت شدند.`,
          slug: campaign.slug,
          dedupeSuffix: `closed:${closed.lifecycle}:creator`,
        });
        await notifyCampaignUsers({
          userIds: closed.supporterUserIds,
          type: closed.refund ? "refund" : "campaign_ended",
          title: closed.refund ? "وضعیت بازپرداخت همراهی به‌روزرسانی شد" : "همراهی پایان یافت",
          body: closed.refund
            ? closed.pendingExternalRefunds > 0
              ? `بازپرداخت آزمایشی «${campaign.title}» ثبت شد؛ پرداخت‌های بیرونی پس از انجام واقعی جداگانه ثبت می‌شوند.`
              : `بازپرداخت آزمایشی «${campaign.title}» ثبت شد.`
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
        await prisma.$transaction(
          (tx) => reconcileCampaignFinancials(tx, campaign.id),
          { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
        );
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
  }, (result) => result.published + result.endingSoon + result.closed + result.refundedPayments + result.reconciled > 0);
}
