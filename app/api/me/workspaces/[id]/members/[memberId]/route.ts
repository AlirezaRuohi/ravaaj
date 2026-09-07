import { NextResponse } from "next/server";
import { WorkspaceMemberRole } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { revokeWorkspaceMember, updateWorkspaceMemberRole } from "@/lib/workspaces/members";

export const dynamic = "force-dynamic";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> },
) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/members/[memberId]/route.ts:PATCH", "تغییر نقش عضو", async () => {
    if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
    const userId = await getSessionUserId();
    if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
    const limited = await authenticatedWriteRateLimit("workspace-member-role", userId, { limit: 30, windowSeconds: 10 * 60 });
    if (limited) return limited;

    const body = await request.json().catch(() => null) as { role?: unknown } | null;
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.role !== "string") {
      return json({ message: "نقش عضو معتبر نیست." }, 400);
    }
    if (!["admin", "content", "finance"].includes(body.role)) {
      return json({ message: "نقش باید مدیر، مسئول محتوا یا مسئول مالی باشد." }, 400);
    }

    const { id, memberId } = await params;
    const member = await updateWorkspaceMemberRole({
      actorUserId: userId,
      workspaceId: id,
      memberId,
      role: body.role as WorkspaceMemberRole,
    });
    return json({ ok: true, member });
  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> },
) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/members/[memberId]/route.ts:DELETE", "لغو دسترسی عضو", async () => {
    if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
    const userId = await getSessionUserId();
    if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
    const limited = await authenticatedWriteRateLimit("workspace-member-revoke", userId, { limit: 20, windowSeconds: 10 * 60 });
    if (limited) return limited;

    const { id, memberId } = await params;
    const member = await revokeWorkspaceMember({ actorUserId: userId, workspaceId: id, memberId });
    return json({ ok: true, member });
  });
}
