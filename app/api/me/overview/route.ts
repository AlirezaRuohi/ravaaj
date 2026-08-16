import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { dbGetUserOverview } from "@/lib/data/overview";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";

export const dynamic = "force-dynamic";

const EMPTY_OVERVIEW = {
  metrics: {
    products: 0,
    needs: 0,
    campaigns: 0,
    paymentsCount: 0,
    paymentsTotal: 0,
    discussions: 0,
    replies: 0,
    interactions: 0,
    unreadNotifications: 0,
    todayCount: 0,
  },
  activity: [],
};

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ loggedIn: false });

  try {
    const membership = await getActiveWorkspaceForUser(userId);
    const data = await dbGetUserOverview(userId, {
      workspaceId: membership.workspace.id,
      includeLegacyUserOwned: membership.workspace.type === WorkspaceType.personal,
    });
    return NextResponse.json({ ...data, loggedIn: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/me/overview failed", error);
    // صفحه «برای من» نباید در حالت سه‌نقطه بماند؛ در خطای سرور حداقل UI را از loading خارج می‌کنیم.
    return NextResponse.json({ ...EMPTY_OVERVIEW, loggedIn: true }, { headers: { "Cache-Control": "no-store" } });
  }
}
