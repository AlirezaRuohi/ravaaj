import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { setActiveWorkspaceCookie } from "@/lib/workspaces/context";

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { workspaceId?: string };
  const workspaceId = body.workspaceId?.trim();
  if (!workspaceId) return NextResponse.json({ message: "فضای کاری را انتخاب کن." }, { status: 400 });
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active") {
    return NextResponse.json({ message: "به این فضای کاری دسترسی نداری." }, { status: 403 });
  }
  await setActiveWorkspaceCookie(workspaceId);
  return NextResponse.json({ ok: true, activeWorkspaceId: workspaceId });
}
