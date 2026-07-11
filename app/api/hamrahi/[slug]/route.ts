import { NextResponse } from "next/server";
import { dbGetHamrahiBySlug, dbGetCampaignSupporters, dbIsCampaignOwner } from "@/lib/data/campaigns";
import { getEntityState, getEntityCounts } from "@/lib/data/interactions";
import { getCampaignRank } from "@/lib/data/ranking";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: encSlug } = await params;
  const slug = decodeSlug(encSlug);
  const userId = await getSessionUserId();
  const item = await dbGetHamrahiBySlug(slug);
  if (!item) {
    const existing = await prisma.campaign.findUnique({ where: { slug }, select: { creatorId: true, status: true, lifecycleStatus: true } });
    if (!existing) return NextResponse.json({ error: "همراهی پیدا نشد.", code: "not_found" }, { status: 404 });
    if (existing.creatorId === userId) return NextResponse.json({ error: "این همراهی هنوز عمومی نشده است؛ از صفحه مدیریت پیش‌نمایش را باز کن.", code: "private_owner" }, { status: 403 });
    return NextResponse.json({ error: "این همراهی خصوصی، متوقف یا در انتظار انتشار است.", code: "private" }, { status: 403 });
  }

  const [counts, state, rank, supporters, isOwner] = await Promise.all([
    getEntityCounts("campaign", slug),
    userId ? getEntityState(userId, "campaign", slug) : Promise.resolve(undefined),
    getCampaignRank(slug),
    dbGetCampaignSupporters(slug),
    dbIsCampaignOwner(slug, userId),
  ]);

  return NextResponse.json({ item, interaction: { state, counts, loggedIn: Boolean(userId) }, rank, supporters, isOwner });
}
