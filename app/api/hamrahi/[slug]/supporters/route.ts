import { NextResponse } from "next/server";
import { dbGetCampaignSupporters } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const search = new URL(request.url).searchParams;
  const data = await dbGetCampaignSupporters(slug, {
    userId,
    isAdmin: Boolean(admin),
    cursor: search.get("cursor"),
    limit: Number(search.get("limit")) || 20,
  });
  return NextResponse.json(data);
}
