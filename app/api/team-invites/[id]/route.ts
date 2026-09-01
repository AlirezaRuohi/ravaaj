import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import {
  acceptCollaborationInvite,
  collaborationInviteErrorResponse,
  declineCollaborationInvite,
  inspectCollaborationInvite,
  manageExternalCollaborationVisibility,
} from "@/lib/workspaces/collaboration-invites";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const sessionUserId = await getSessionUserId().catch(() => null);
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { action?: string; token?: string; visible?: boolean };
  try {
    const common = { id, sessionUserId, rawToken: typeof body.token === "string" ? body.token : null };
    if (body.action === "inspect") return json({ invite: await inspectCollaborationInvite(common) });
    if (body.action === "accept") return json({ ok: true, result: await acceptCollaborationInvite(common) });
    if (body.action === "decline") return json({ ok: true, result: await declineCollaborationInvite(common) });
    if (body.action === "external-consent") return json({ ok: true, result: await manageExternalCollaborationVisibility({ id, rawToken: common.rawToken, visible: body.visible }) });
    return json({ message: "عملیات دعوت معتبر نیست." }, 400);
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }
}
