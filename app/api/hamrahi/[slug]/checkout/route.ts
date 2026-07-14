import { NextResponse } from "next/server";
import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { canAcceptCampaignPayment, normalizeRewardKind, rewardNeedsShipping } from "@/lib/campaign-finance";
import { parseCampaignAmount } from "@/lib/campaign-taxonomy";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const rewardKey = new URL(request.url).searchParams.get("reward") ?? "";
  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    include: { rewardTiers: { where: { active: true }, orderBy: { sortOrder: "asc" } } },
  });
  if (!campaign || (campaign.status !== ReviewStatus.approved && campaign.status !== ReviewStatus.published)) {
    return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  }
  const access = canAcceptCampaignPayment({ lifecycleStatus: campaign.lifecycleStatus, paymentEnabled: campaign.paymentEnabled, endAt: campaign.endAt });
  if (!access.ok) return NextResponse.json({ error: access.reason }, { status: 409 });
  const meta = campaign.metadata && typeof campaign.metadata === "object" && !Array.isArray(campaign.metadata) ? campaign.metadata as Record<string, unknown> : {};
  const minPledge = parseCampaignAmount(meta.minPledge);
  const selected = rewardKey === "open-support"
    ? { id: "open-support", legacyId: null, title: "همراهی پایه", amount: minPledge, kind: "donation", requiresShipping: false, addressRequired: false }
    : campaign.rewardTiers.find((reward) => reward.id === rewardKey || reward.legacyId === rewardKey);
  if (!selected) return NextResponse.json({ error: "هدیه انتخاب‌شده معتبر نیست." }, { status: 404 });
  const kind = normalizeRewardKind(selected.kind);
  return NextResponse.json({
    campaign: { title: campaign.title, fundingModel: campaign.fundingModel, endAt: campaign.endAt, fundStatus: campaign.fundStatus },
    reward: {
      id: selected.id,
      title: selected.title,
      amount: selected.amount,
      kind,
      requiresShipping: selected.requiresShipping || rewardNeedsShipping(kind),
      addressRequired: selected.addressRequired,
    },
  });
}
