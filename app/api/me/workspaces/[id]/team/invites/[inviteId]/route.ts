import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  collaborationInviteErrorResponse,
  resendCollaborationInvite,
  revokeCollaborationInvite,
} from "@/lib/workspaces/collaboration-invites";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 4 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string; inviteId: string }> }) {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("workspace-collaboration-invite-action", userId, { limit: 50, windowSeconds: 10 * 60 });
  if (limited) return limited;
  const raw = await request.text().catch(() => "");
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ message: "حجم درخواست بیش از حد مجاز است." }, 413);
  let body: { action?: unknown };
  try { body = JSON.parse(raw || "{}") as typeof body; } catch { return json({ message: "اطلاعات ارسالی معتبر نیست." }, 400); }
  const { id, inviteId } = await params;
  try {
    if (body.action === "resend") return json(await resendCollaborationInvite(userId, id, inviteId));
    if (body.action === "revoke") return json(await revokeCollaborationInvite(userId, id, inviteId));
    return json({ message: "عملیات دعوت معتبر نیست." }, 400);
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }
}
