import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  campaignStageLabel,
  campaignTypeLabel,
  normalizeCampaignCategory,
  normalizeCampaignDuration,
} from "@/lib/campaign-taxonomy";
import { campaignPaymentContributionAmount } from "@/lib/payments/reconciliation";
import type { CampaignMediaManagerItem } from "@/components/hamrahi/CampaignMediaManager";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function getCreatorCampaignDashboardItems(
  userId: string,
  options: { slug?: string; take?: number } = {},
) {
  const rows = await prisma.campaign.findMany({
    where: {
      creatorId: userId,
      ...(options.slug ? { slug: options.slug } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: options.take ?? 100,
    include: {
      mediaItems: {
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          url: true,
          type: true,
          role: true,
          posterUrl: true,
          title: true,
          alt: true,
          sortOrder: true,
        },
      },
      rewardTiers: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          description: true,
          kind: true,
          amount: true,
          capacity: true,
          reservedCount: true,
          sortOrder: true,
          deliveryEstimate: true,
          deliveryDaysAfterEnd: true,
          requiresShipping: true,
          perUserLimit: true,
          shippingCost: true,
          pickupInstructions: true,
          _count: { select: { orders: true } },
        },
      },
      _count: { select: { orders: true } },
    },
  });

  const payments = rows.length
    ? await prisma.payment.findMany({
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
    : [];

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
      whyNow: text(meta.whyNow),
      risks: text(meta.risks),
      mediaCount: campaign.mediaItems.length,
      gallery: campaign.mediaItems.map<CampaignMediaManagerItem>((item) => ({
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
      rewards: campaign.rewardTiers.map((reward) => ({
        id: reward.id,
        title: reward.title,
        description: reward.description ?? "",
        kind: reward.kind,
        amount: reward.amount,
        capacity: reward.capacity,
        reservedCount: reward.reservedCount,
        claimedCount: reward._count.orders,
        sortOrder: reward.sortOrder,
        deliveryEstimate: reward.deliveryEstimate ?? "",
        deliveryDaysAfterEnd: reward.deliveryDaysAfterEnd,
        requiresShipping: reward.requiresShipping,
        perUserLimit: reward.perUserLimit,
        shippingCost: reward.shippingCost,
        pickupInstructions: reward.pickupInstructions ?? "",
      })),
      type: campaign.type ?? "hamrahi",
      status: campaign.status,
      targetAmount: campaign.targetAmount ?? 0,
      currentAmount: stat?.amount ?? 0,
      supporterCount: stat ? stat.users.size + stat.guests : 0,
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
