import { PaymentStatus } from "@prisma/client";

import type {
  TrackedCampaign,
  TrackedCampaignPayment,
  TrackedRoadmapStage,
} from "@/lib/campaign-tracking-types";
import { prisma } from "@/lib/db/prisma";
import { listUserInteractions } from "@/lib/data/interactions";
import {
  campaignPaymentContributionAmount,
  campaignPaymentShippingAmount,
} from "@/lib/payments/reconciliation";

const REVIEW_STATUS_LABEL: Record<string, string> = {
  published: "منتشرشده",
  approved: "تأییدشده",
  pending_review: "در انتظار بررسی",
  rejected: "ردشده",
  draft: "پیش‌نویس",
};

const LIFECYCLE_STATUS_LABEL: Record<string, string> = {
  draft: "پیش‌نویس",
  scheduled: "زمان‌بندی‌شده",
  active: "در حال اجرا",
  stop_requested: "درخواست توقف",
  stopped: "متوقف‌شده",
  ended: "پایان‌یافته",
  successful: "موفق",
  failed: "ناموفق",
  archived: "بایگانی‌شده",
};

const USER_ROLE_LABEL: Record<string, string> = {
  maker: "سازنده",
  explorer: "کشف‌کننده",
  both: "سازنده و کشف‌کننده",
};

type LegacyRoadmapStage = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  status?: unknown;
};

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.map((item) => text(item)).filter(Boolean)
    : [];
}

function legacyRoadmap(value: unknown): TrackedRoadmapStage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item, index) => {
    if (!item || typeof item !== "object") return [];
    const stage = item as LegacyRoadmapStage;
    const title = text(stage.title);
    if (!title) return [];
    const rawStatus = text(stage.status);
    const status: TrackedRoadmapStage["status"] = rawStatus === "done"
      ? "done"
      : rawStatus === "active"
        ? "active"
        : "planned";
    return [{
      id: text(stage.id) || `legacy-${index}`,
      title,
      description: text(stage.description),
      status,
    }];
  });
}

function dateMs(value: string | null) {
  if (!value) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function getUserTrackedCampaigns(
  userId: string,
  requestedSlug?: string,
): Promise<TrackedCampaign[]> {
  const normalizedSlug = requestedSlug?.trim() ?? "";
  const grouped = await listUserInteractions(userId);
  const supportedSlugs = new Set(
    grouped.support
      .filter((item) => item.entityType === "campaign")
      .map((item) => item.slug),
  );
  const followingSlugs = new Set(
    grouped.follow
      .filter((item) => item.entityType === "campaign")
      .map((item) => item.slug),
  );

  const paymentRows = await prisma.payment.findMany({
    where: {
      userId,
      campaignId: { not: null },
      ...(normalizedSlug ? { campaign: { slug: normalizedSlug } } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: normalizedSlug ? 100 : 200,
    select: {
      orderCode: true,
      title: true,
      description: true,
      amount: true,
      status: true,
      createdAt: true,
      campaign: { select: { slug: true } },
      campaignOrder: {
        select: {
          fulfillmentStatus: true,
          trackingCode: true,
          carrier: true,
          fulfillmentNote: true,
          fulfilledAt: true,
          rewardTitle: true,
          rewardDescription: true,
          rewardKind: true,
          rewardAmount: true,
          rewardShippingCost: true,
          rewardDeliveryEstimate: true,
          rewardPickupInstructions: true,
          recipientName: true,
          shippingProvince: true,
          shippingCity: true,
          shippingAddress: true,
          postalCode: true,
        },
      },
    },
  });

  const paymentsBySlug = new Map<string, TrackedCampaignPayment[]>();
  for (const payment of paymentRows) {
    const slug = payment.campaign?.slug ?? "";
    if (!slug) continue;
    const order = payment.campaignOrder;
    const success = payment.status === PaymentStatus.success;
    const fulfillmentStatus = order?.fulfillmentStatus
      ?? (payment.status === PaymentStatus.refunded ? "canceled" : "no_fulfillment_required");
    const trackedPayment: TrackedCampaignPayment = {
      orderCode: payment.orderCode,
      title: payment.title,
      description: payment.description,
      amount: payment.amount,
      contributionAmount: campaignPaymentContributionAmount(payment),
      shippingCost: campaignPaymentShippingAmount(payment),
      status: payment.status,
      success,
      createdAt: payment.createdAt.toISOString(),
      fulfillmentStatus,
      trackingCode: order?.trackingCode ?? null,
      carrier: order?.carrier ?? null,
      fulfillmentNote: order?.fulfillmentNote ?? null,
      fulfilledAt: order?.fulfilledAt?.toISOString() ?? null,
      rewardTitle: order?.rewardTitle ?? null,
      rewardDescription: order?.rewardDescription ?? null,
      rewardKind: order?.rewardKind ?? null,
      rewardAmount: order?.rewardAmount ?? null,
      rewardDeliveryEstimate: order?.rewardDeliveryEstimate ?? null,
      rewardPickupInstructions: order?.rewardPickupInstructions ?? null,
      recipientName: order?.recipientName ?? null,
      shippingProvince: order?.shippingProvince ?? null,
      shippingCity: order?.shippingCity ?? null,
      shippingAddress: order?.shippingAddress ?? null,
      postalCode: order?.postalCode ?? null,
    };
    const list = paymentsBySlug.get(slug) ?? [];
    list.push(trackedPayment);
    paymentsBySlug.set(slug, list);
  }

  const allSlugs = new Set<string>([
    ...paymentsBySlug.keys(),
    ...supportedSlugs,
    ...followingSlugs,
  ]);
  const slugs = normalizedSlug
    ? (allSlugs.has(normalizedSlug) ? [normalizedSlug] : [])
    : Array.from(allSlugs);
  if (slugs.length === 0) return [];

  const rows = await prisma.campaign.findMany({
    where: { slug: { in: slugs } },
    include: {
      creator: {
        select: {
          name: true,
          username: true,
          role: true,
          avatar: true,
        },
      },
      mediaItems: {
        orderBy: { sortOrder: "asc" },
        select: { type: true, role: true, url: true },
      },
      updates: {
        orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
        take: 30,
      },
      roadmapItems: { orderBy: { sortOrder: "asc" } },
      _count: { select: { discussions: true } },
    },
  });

  const now = Date.now();
  const campaigns = rows.map((campaign): TrackedCampaign => {
    const metadata = (campaign.metadata ?? {}) as Record<string, unknown>;
    const rich: Record<string, unknown> = metadata._kind === "hamrahi" ? metadata : {};
    const myPayments = paymentsBySlug.get(campaign.slug) ?? [];
    const successfulPayments = myPayments.filter((payment) => payment.success);
    const myContribution = successfulPayments.reduce(
      (sum, payment) => sum + payment.contributionAmount,
      0,
    );
    const myShippingTotal = successfulPayments.reduce(
      (sum, payment) => sum + payment.shippingCost,
      0,
    );
    const goal = Math.max(0, campaign.targetAmount ?? 0);
    const progress = goal > 0
      ? Math.min(100, Math.max(0, Math.round((campaign.currentAmount / goal) * 100)))
      : 0;
    const roadmap: TrackedRoadmapStage[] = campaign.roadmapItems.length > 0
      ? campaign.roadmapItems.map((item) => ({
          id: item.id,
          title: item.title,
          description: item.description ?? "",
          status: item.isCurrent
            ? "active"
            : item.status === "done"
              ? "done"
              : "planned",
        }))
      : legacyRoadmap(metadata.roadmap);
    const cover = campaign.mediaItems.find(
      (item) => item.role === "cover" && item.type === "image",
    )?.url
      || campaign.mediaItems.find((item) => item.type === "image")?.url
      || text(rich.image)
      || text(metadata.image)
      || null;
    const maker = text(rich.maker)
      || text(metadata.maker)
      || campaign.creator?.name
      || campaign.creator?.username
      || "سازنده رواج";
    const makerRole = text(rich.makerRole)
      || USER_ROLE_LABEL[String(campaign.creator?.role ?? "")]
      || "سازنده همراهی";
    const lifecycleLabel = LIFECYCLE_STATUS_LABEL[campaign.lifecycleStatus]
      ?? REVIEW_STATUS_LABEL[campaign.status]
      ?? campaign.lifecycleStatus;
    const lastPaymentAt = myPayments[0]?.createdAt ?? null;
    const lastUpdateAt = campaign.updates[0]?.publishedAt?.toISOString()
      ?? campaign.updates[0]?.createdAt.toISOString()
      ?? null;
    const lastActivityAt = dateMs(lastPaymentAt) >= dateMs(lastUpdateAt)
      ? lastPaymentAt
      : lastUpdateAt;

    return {
      slug: campaign.slug,
      title: campaign.title,
      href: `/hamrahi/${campaign.slug}`,
      detailHref: `/me/campaign-tracking/${campaign.slug}`,
      image: cover || null,
      maker,
      makerRole,
      makerAvatar: campaign.creator?.avatar ?? null,
      summary: campaign.summary ?? null,
      statusLabel: lifecycleLabel,
      stage: text(rich.stage) || lifecycleLabel,
      gift: text(rich.gift) || null,
      badges: stringArray(rich.badges),
      collected: campaign.currentAmount,
      goal,
      progress,
      supporters: campaign.supporterCount,
      daysLeft: campaign.endAt
        ? Math.max(0, Math.ceil((campaign.endAt.getTime() - now) / 86_400_000))
        : null,
      endAt: campaign.endAt?.toISOString() ?? null,
      deliveryDate: campaign.deliveryDate?.toISOString() ?? null,
      lifecycleStatus: campaign.lifecycleStatus,
      fundStatus: campaign.fundStatus,
      fundingModel: campaign.fundingModel,
      paymentEnabled: campaign.paymentEnabled,
      discussionsCount: campaign._count.discussions,
      myContribution,
      myShippingTotal,
      myPayments,
      supported: supportedSlugs.has(campaign.slug),
      following: followingSlugs.has(campaign.slug),
      roadmap,
      updates: campaign.updates.map((update) => ({
        id: update.id,
        title: update.title,
        body: update.body,
        createdAt: (update.publishedAt ?? update.createdAt).toISOString(),
      })),
      lastActivityAt,
    };
  });

  campaigns.sort((left, right) => {
    const activityDifference = dateMs(right.lastActivityAt) - dateMs(left.lastActivityAt);
    if (activityDifference !== 0) return activityDifference;
    if (right.myContribution !== left.myContribution) {
      return right.myContribution - left.myContribution;
    }
    return right.progress - left.progress;
  });

  return campaigns;
}

export async function getUserTrackedCampaign(
  userId: string,
  slug: string,
): Promise<TrackedCampaign | null> {
  const [campaign] = await getUserTrackedCampaigns(userId, slug);
  return campaign ?? null;
}
