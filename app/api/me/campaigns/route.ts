import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";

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
    take: 50,
  });

  const campaigns = rows.map((c) => {
    const meta = (c.metadata ?? {}) as Record<string, unknown>;
    return {
      slug: c.slug,
      title: c.title,
      subtitle: c.summary ?? (c.description ?? "").slice(0, 120),
      description: c.description ?? "",
      category: text(meta.category) || "همراهی",
      stage: text(meta.stage) || "نمونه اولیه",
      gift: text(meta.gift) || "هدیه همراهی",
      image: text(meta.image),
      campaignType: text(meta.campaignType),
      durationDays: Number(meta.durationDays) || 30,
      whyNow: text(meta.whyNow),
      risks: text(meta.refundPolicy),
      mediaCount: Array.isArray(meta.gallery) ? meta.gallery.length : 0,
      rewardCount: Array.isArray(meta.rewards) ? meta.rewards.length : 0,
      type: c.type ?? "hamrahi",
      status: c.status,
      targetAmount: c.targetAmount ?? 0,
      currentAmount: c.currentAmount,
      supporterCount: c.supporterCount,
      giftStatus: typeof meta.giftStatus === "string" ? (meta.giftStatus as string) : "pending",
      createdAt: c.createdAt.toISOString(),
    };
  });

  return NextResponse.json({ campaigns, loggedIn: true });
}
