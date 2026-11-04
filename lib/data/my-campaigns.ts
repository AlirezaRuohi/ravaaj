import { PaymentStatus, Prisma, ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import {
  campaignStageLabel,
  campaignTypeLabel,
  normalizeCampaignCategory,
  normalizeCampaignDuration,
} from "@/lib/campaign-taxonomy";
import { campaignPaymentContributionAmount } from "@/lib/payments/reconciliation";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

const creatorCampaignDashboardSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  description: true,
  type: true,
  status: true,
  targetAmount: true,
  currentAmount: true,
  supporterCount: true,
  fundingModel: true,
  refundPolicy: true,
  metadata: true,
  paymentEnabled: true,
  lifecycleStatus: true,
  fundStatus: true,
  endAt: true,
  scheduledPublishAt: true,
  createdAt: true,
  mediaItems: {
    orderBy: { sortOrder: "asc" as const },
    select: { id: true, url: true, type: true, role: true, posterUrl: true, title: true, alt: true, sortOrder: true },
  },
  rewardTiers: { where: { active: true }, select: { id: true } },
  _count: { select: { orders: true } },
} satisfies Prisma.CampaignSelect;

async function creatorCampaignRows(
  userId: string,
  options: { slug?: string; take?: number; workspaceId?: string | null; includeLegacyUserOwned?: boolean },
) {
  const common = {
    orderBy: { createdAt: "desc" as const },
    take: options.take ?? 100,
    select: creatorCampaignDashboardSelect,
  };
  try {
    return await prisma.campaign.findMany({
      where: {
        ...(options.workspaceId
          ? { OR: [{ ownerWorkspaceId: options.workspaceId }, ...(options.includeLegacyUserOwned ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])] }
          : { creatorId: userId }),
        status: { not: ReviewStatus.removed },
        ...(options.slug ? { slug: options.slug } : {}),
      },
      ...common,
    });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("[me:campaigns] workspace schema unavailable; using legacy creator ownership");
    return prisma.campaign.findMany({
      where: { creatorId: userId, status: { not: ReviewStatus.removed }, ...(options.slug ? { slug: options.slug } : {}) },
      ...common,
    });
  }
}

export async function getCreatorCampaignDashboardItems(
  userId: string,
  options: { slug?: string; take?: number; workspaceId?: string | null; includeLegacyUserOwned?: boolean } = {},
) {
  const rows = await creatorCampaignRows(userId, options);

  const paymentResult = await Promise.allSettled([rows.length
    ? prisma.payment.findMany({
        where: {
          campaignId: { in: rows.map((row) => row.id) },
          status: PaymentStatus.success,
        },
        select: {
          campaignId: true,
          userId: true,
          amount: true,
          campaignOrder: { select: { rewardShippingCost: true } },
        },
      })
    : Promise.resolve([])]);
  const payments = paymentResult[0].status === "fulfilled" ? paymentResult[0].value : [];
  const paymentStatsAvailable = paymentResult[0].status === "fulfilled";
  if (paymentResult[0].status === "rejected") console.error("[me:campaigns] payment enrichment unavailable", paymentResult[0].reason);

  const stats = new Map<string, { amount: number; users: Set<string>; guests: number }>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    const current = stats.get(payment.campaignId) ?? {
      amount: 0,
      users: new Set<string>(),
      guests: 0,
    };
    current.amount += campaignPaymentContributionAmount(payment);
    if (payment.userId) current.users.add(payment.userId);
    else current.guests += 1;
    stats.set(payment.campaignId, current);
  }

  return rows.map((campaign) => {
    const meta = (campaign.metadata ?? {}) as Record<string, unknown>;
    const stat = stats.get(campaign.id);
    return {
      slug: campaign.slug,
      title: campaign.title,
      subtitle: campaign.summary ?? (campaign.description ?? "").slice(0, 120),
      description: campaign.description ?? "",
      category: normalizeCampaignCategory(meta.category),
      stage: campaignStageLabel(meta.stage),
      gift: text(meta.gift),
      image:
        campaign.mediaItems.find((item) => item.role === "cover" && item.type === "image")?.url
        ?? campaign.mediaItems.find((item) => item.type === "image")?.url
        ?? "",
      campaignType: campaignTypeLabel(meta.campaignType),
      fundingModel: campaign.fundingModel,
      refundPolicy: campaign.refundPolicy ?? "",
      durationDays: normalizeCampaignDuration(meta.durationDays),
      suitableFor: Array.isArray(meta.suitableFor) ? meta.suitableFor : [],
      suitableForDescription: text(meta.suitableForDescription),
      risks: text(meta.risks),
      mediaCount: campaign.mediaItems.length,
      gallery: campaign.mediaItems.map((item) => ({
        id: item.id,
        type: item.type === "video" ? "video" : "image",
        role:
          item.role === "cover" || item.role === "intro_video" || item.role === "update"
            ? item.role
            : "gallery",
        src: item.url,
        poster: item.posterUrl ?? undefined,
        title: item.title ?? "",
        alt: item.alt ?? "",
        sortOrder: item.sortOrder,
      })),
      rewardCount: campaign.rewardTiers.length,
      type: campaign.type ?? "hamrahi",
      status: campaign.status,
      targetAmount: campaign.targetAmount ?? 0,
      currentAmount: paymentStatsAvailable ? stat?.amount ?? 0 : campaign.currentAmount,
      supporterCount: paymentStatsAvailable ? (stat ? stat.users.size + stat.guests : 0) : campaign.supporterCount,
      orderCount: campaign._count.orders,
      lifecycleStatus: campaign.lifecycleStatus,
      fundStatus: campaign.fundStatus,
      paymentEnabled: campaign.paymentEnabled,
      endAt: campaign.endAt?.toISOString() ?? null,
      scheduledPublishAt: campaign.scheduledPublishAt?.toISOString() ?? null,
      createdAt: campaign.createdAt.toISOString(),
    };
  });
}

export async function getCreatorCampaignDashboardItem(userId: string, slug: string) {
  const [campaign] = await getCreatorCampaignDashboardItems(userId, { slug, take: 1 });
  return campaign ?? null;
}
