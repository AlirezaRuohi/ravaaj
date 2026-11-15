import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import {
  acceptCollaborationInvite,
  collaborationInviteErrorResponse,
  declineCollaborationInvite,
  inspectCollaborationInvite,
  manageCollaborationConsent,
} from "@/lib/workspaces/collaboration-invites";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 8 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const sessionUserId = await getSessionUserId().catch(() => null);
  const { id } = await params;
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value as { action?: unknown; token?: unknown; visible?: unknown };
  try {
    const common = { id, sessionUserId, rawToken: typeof body.token === "string" ? body.token : null };
    if (body.action === "inspect") return json({ invite: await inspectCollaborationInvite(common) });
    if (body.action === "accept") {
      const result = await acceptCollaborationInvite(common);
      return json({ ok: true, result });
    }
    if (body.action === "decline") return json({ ok: true, result: await declineCollaborationInvite(common) });
    if (body.action === "set_visibility" && typeof body.visible === "boolean") {
      const result = await manageCollaborationConsent({ ...common, visible: body.visible });
      revalidatePath(`/makers/${result.workspaceSlug}`);
      return json({ ok: true, result });
    }
    return json({ message: "عملیات دعوت معتبر نیست." }, 400);
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }

  });
}
