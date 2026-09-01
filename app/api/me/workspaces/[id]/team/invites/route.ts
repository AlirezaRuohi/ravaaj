import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import {
  collaborationInviteErrorResponse,
  createCollaborationInvite,
  listManagedCollaborationInvites,
} from "@/lib/workspaces/collaboration-invites";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const { id } = await params;
  try {
    const invites = await listManagedCollaborationInvites(userId, id);
    return json({ invites });
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const invite = await createCollaborationInvite({
      actorUserId: userId,
      workspaceId: id,
      identifier: String(body.identifier ?? ""),
      displayName: String(body.displayName ?? ""),
      publicTitle: String(body.publicTitle ?? ""),
      publicBio: typeof body.publicBio === "string" ? body.publicBio : null,
      avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : null,
      portfolioUrl: typeof body.portfolioUrl === "string" ? body.portfolioUrl : null,
      websiteUrl: typeof body.websiteUrl === "string" ? body.websiteUrl : null,
      accessRole: typeof body.accessRole === "string" ? body.accessRole : null,
    });
    return json({ ok: true, invite }, 201);
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }
}
