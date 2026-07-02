import { NextResponse } from "next/server";
import { dbGetHamrahiBySlug, dbGetCampaignSupporters, dbIsCampaignOwner } from "@/lib/data/campaigns";
import { getEntityState, getEntityCounts } from "@/lib/data/interactions";
import { getCampaignRank } from "@/lib/data/ranking";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: encSlug } = await params;
  const slug = decodeSlug(encSlug);
  const item = await dbGetHamrahiBySlug(slug);
  if (!item) {
    return NextResponse.json({ error: "Hamrahi not found" }, { status: 404 });
  }

  const userId = await getSessionUserId();
  const [counts, state, rank, supporters, isOwner] = await Promise.all([
    getEntityCounts("campaign", slug),
    userId ? getEntityState(userId, "campaign", slug) : Promise.resolve(undefined),
    getCampaignRank(slug),
    dbGetCampaignSupporters(slug),
    dbIsCampaignOwner(slug, userId),
  ]);

  return NextResponse.json({ item, interaction: { state, counts, loggedIn: Boolean(userId) }, rank, supporters, isOwner });
}
