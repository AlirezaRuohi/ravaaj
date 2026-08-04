import { NextResponse } from "next/server";

import { getSessionUserId } from "@/lib/auth/session";
import { getUserTrackedCampaigns } from "@/lib/data/campaign-tracking";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ campaigns: [], loggedIn: false });

  const campaigns = await getUserTrackedCampaigns(userId);
  return NextResponse.json({ campaigns, loggedIn: true });
}
