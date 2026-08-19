import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { getCreatorCampaignDashboardItems } from "@/lib/data/my-campaigns";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ campaigns: [], loggedIn: false });

  try {
    const activeMembership = await getActiveWorkspaceForUser(userId);
    const campaigns = await getCreatorCampaignDashboardItems(userId, { workspaceId: activeMembership.workspace.id, includeLegacyUserOwned: activeMembership.workspace.type === WorkspaceType.personal });
    return NextResponse.json({ campaigns, loggedIn: true });
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    console.warn("[me:campaigns] workspace schema unavailable; using legacy creator ownership");
    const campaigns = await getCreatorCampaignDashboardItems(userId);
    return NextResponse.json({ campaigns, loggedIn: true, degraded: true });
  }
}
