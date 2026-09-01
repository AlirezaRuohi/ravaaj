import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import {
  collaborationInviteErrorResponse,
  resendCollaborationInvite,
  revokeCollaborationInvite,
} from "@/lib/workspaces/collaboration-invites";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string; inviteId: string }> }) {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const { id, inviteId } = await params;
  const body = (await request.json().catch(() => ({}))) as { action?: string };
  try {
    if (body.action === "resend") return json(await resendCollaborationInvite(userId, id, inviteId));
    if (body.action === "revoke") return json(await revokeCollaborationInvite(userId, id, inviteId));
    return json({ message: "عملیات دعوت معتبر نیست." }, 400);
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }
}
