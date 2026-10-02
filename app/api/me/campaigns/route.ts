import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { getCreatorCampaignDashboardItems } from "@/lib/data/my-campaigns";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ campaigns: [], loggedIn: false });

  const requestedWorkspaceId =
    new URL(request.url).searchParams.get("workspaceId")?.trim() || null;

  try {
    const activeMembership = requestedWorkspaceId
      ? await getWorkspaceMembership(userId, requestedWorkspaceId)
      : await getActiveWorkspaceForUser(userId);

    if (
      !activeMembership ||
      activeMembership.status !== "active" ||
      activeMembership.workspace.status !== "active"
    ) {
      return NextResponse.json({ campaigns: [], loggedIn: true, message: "به این هویت دسترسی نداری." }, { status: 403 });
    }
    if (!canManageWorkspaceContent(activeMembership.role)) {
      return NextResponse.json(
        { campaigns: [], loggedIn: true, message: "سطح دسترسی تو اجازه مدیریت همراهی‌های این هویت را نمی‌دهد." },
        { status: 403 },
      );
    }

    const workspaceId = activeMembership.workspace.id;
    const campaigns = await getCreatorCampaignDashboardItems(userId, {
      workspaceId,
      includeLegacyUserOwned: activeMembership.workspace.type === WorkspaceType.personal,
    });
    return NextResponse.json(
      { campaigns, loggedIn: true, workspaceId },
      { headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
    );
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;
    if (requestedWorkspaceId) {
      return NextResponse.json(
        {
          campaigns: [],
          loggedIn: true,
          code: "WORKSPACE_SCHEMA_PENDING",
          message: "اطلاعات این هویت هنوز با نسخه جدید هماهنگ نشده است.",
        },
        { status: 503, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
      );
    }
    console.warn("[me:campaigns] workspace schema unavailable; using legacy creator ownership");
    const campaigns = await getCreatorCampaignDashboardItems(userId);
    return NextResponse.json(
      { campaigns, loggedIn: true, degraded: true, workspaceId: null },
      { headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } },
    );
  }
}
