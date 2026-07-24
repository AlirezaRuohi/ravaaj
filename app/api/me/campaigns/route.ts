import { NextResponse } from "next/server";
import { PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { campaignStageLabel, campaignTypeLabel, normalizeCampaignDuration, normalizeCampaignCategory } from "@/lib/campaign-taxonomy";
import { campaignPaymentContributionAmount } from "@/lib/payments/reconciliation";

export const dynamic = "force-dynamic";

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ campaigns: [], loggedIn: false });

  const rows = await prisma.campaign.findMany({
    where: { creatorId: userId },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      mediaItems: { orderBy: { sortOrder: "asc" }, select: { id: true, url: true, type: true, role: true, posterUrl: true, title: true, alt: true, sortOrder: true } },
      rewardTiers: { where: { active: true }, select: { id: true } },
      _count: { select: { orders: true } },
    },
  });
  const payments = rows.length
    ? await prisma.payment.findMany({
        where: { campaignId: { in: rows.map((row) => row.id) }, status: PaymentStatus.success },
        select: { campaignId: true, userId: true, amount: true, campaignOrder: { select: { rewardShippingCost: true } } },
      })
    : [];
  const stats = new Map<string, { amount: number; users: Set<string>; guests: number }>();
  for (const payment of payments) {
    if (!payment.campaignId) continue;
    const current = stats.get(payment.campaignId) ?? { amount: 0, users: new Set<string>(), guests: 0 };
    current.amount += campaignPaymentContributionAmount(payment);
    if (payment.userId) current.users.add(payment.userId); else current.guests += 1;
    stats.set(payment.campaignId, current);
  }

  const campaigns = rows.map((campaign) => {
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
      image: campaign.mediaItems.find((item) => item.role === "cover" && item.type === "image")?.url
        ?? campaign.mediaItems.find((item) => item.type === "image")?.url
        ?? "",
      campaignType: campaignTypeLabel(meta.campaignType),
      fundingModel: campaign.fundingModel,
      refundPolicy: campaign.refundPolicy ?? "",
      durationDays: normalizeCampaignDuration(meta.durationDays),
      whyNow: text(meta.whyNow),
      risks: text(meta.risks),
      mediaCount: campaign.mediaItems.length,
      gallery: campaign.mediaItems.map((item) => ({
        id: item.id,
        type: item.type === "video" ? "video" : "image",
        role: item.role === "cover" || item.role === "intro_video" || item.role === "update" ? item.role : "gallery",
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
      currentAmount: stat?.amount ?? 0,
      supporterCount: stat ? stat.users.size + stat.guests : 0,
      orderCount: campaign._count.orders,
      lifecycleStatus: campaign.lifecycleStatus,
      fundStatus: campaign.fundStatus,
      paymentEnabled: campaign.paymentEnabled,
      createdAt: campaign.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ campaigns, loggedIn: true });
}
