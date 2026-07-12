import { NextResponse } from "next/server";
import { dbGetHamrahiBySlugForViewer, dbGetCampaignSupporters } from "@/lib/data/campaigns";
import { getEntityState, getEntityCounts } from "@/lib/data/interactions";
import { getCampaignRank } from "@/lib/data/ranking";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { decodeSlug } from "@/lib/slugify";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: encSlug } = await params;
  const slug = decodeSlug(encSlug);
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const isAdmin = Boolean(admin);
  const viewer = await dbGetHamrahiBySlugForViewer(slug, { userId, isAdmin });

  if (!viewer) {
    const existing = await prisma.campaign.findUnique({
      where: { slug },
      select: { creatorId: true, status: true, lifecycleStatus: true },
    });
    if (!existing) return NextResponse.json({ error: "همراهی پیدا نشد.", code: "not_found" }, { status: 404 });
    if (existing.status === "removed" || existing.lifecycleStatus === "removed") {
      return NextResponse.json({ error: "این همراهی حذف شده است.", code: "removed" }, { status: 410 });
    }
    if (existing.creatorId === userId || isAdmin) {
      return NextResponse.json({ error: "این همراهی برای این حساب قابل مشاهده نیست.", code: "private_forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "این همراهی خصوصی، متوقف یا در انتظار انتشار است.", code: "private" }, { status: 403 });
  }

  const [counts, state, rank, supporters] = await Promise.all([
    getEntityCounts("campaign", slug),
    userId ? getEntityState(userId, "campaign", slug) : Promise.resolve(undefined),
    getCampaignRank(slug),
    dbGetCampaignSupporters(slug, { limit: 14, userId, isAdmin }),
  ]);

  return NextResponse.json({
    item: viewer.item,
    interaction: { state, counts, loggedIn: Boolean(userId) },
    rank,
    supporters,
    isOwner: viewer.isOwner,
    isAdmin: viewer.isAdmin,
    isPublic: viewer.isPublic,
  });
}
