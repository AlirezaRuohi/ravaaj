import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { dbGetUserOverview } from "@/lib/data/overview";
import { tryGetActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";

export const dynamic = "force-dynamic";
const privateHeaders = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ loggedIn: false }, { status: 401, headers: privateHeaders });

  try {
    const workspaceId = new URL(request.url).searchParams.get("workspaceId")?.trim();
    const membership = workspaceId
      ? await getWorkspaceMembership(userId, workspaceId)
      : await tryGetActiveWorkspaceForUser(userId);
    if (workspaceId && (!membership || membership.status !== "active" || membership.workspace.status !== "active")) {
      return NextResponse.json({ ok: false, message: "به این هویت دسترسی نداری." }, { status: 403, headers: privateHeaders });
    }

    const data = await dbGetUserOverview(userId, {
      workspaceId: membership?.workspace.id ?? null,
      includeLegacyUserOwned: !membership || membership.workspace.type === WorkspaceType.personal,
    });
    return NextResponse.json({ ...data, loggedIn: true, workspaceId: membership?.workspace.id ?? null }, { headers: privateHeaders });
  } catch (error) {
    console.error("/api/me/overview failed", error);
    return NextResponse.json({ ok: false, message: "دریافت نمای کلی انجام نشد." }, { status: 503, headers: privateHeaders });
  }
}
