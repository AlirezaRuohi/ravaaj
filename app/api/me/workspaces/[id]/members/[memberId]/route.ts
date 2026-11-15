import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import {
  revokeWorkspaceAccessMember,
  updateWorkspaceAccessMember,
} from "@/lib/workspaces/access-management";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 4 * 1024;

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
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/members/[memberId]/route.ts:PATCH",
    "تغییر نقش دسترسی",
    async () => {
      if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
      const userId = await getSessionUserId();
      if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
      const limited = await authenticatedWriteRateLimit("workspace-access-member-update", userId, {
        limit: 40,
        windowSeconds: 10 * 60,
      });
      if (limited) return limited;
      const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
      if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
      const { id, memberId } = await params;
      const member = await updateWorkspaceAccessMember({
        actorUserId: userId,
        workspaceId: id,
        memberId,
        role: bodyResult.value.role,
      });
      return json({ ok: true, member });
    },
  );

  });
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; memberId: string }> },
) {
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/members/[memberId]/route.ts:DELETE",
    "لغو دسترسی",
    async () => {
      if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
      const userId = await getSessionUserId();
      if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
      const limited = await authenticatedWriteRateLimit("workspace-access-member-revoke", userId, {
        limit: 30,
        windowSeconds: 10 * 60,
      });
      if (limited) return limited;
      const { id, memberId } = await params;
      return json({
        ok: true,
        result: await revokeWorkspaceAccessMember({
          actorUserId: userId,
          workspaceId: id,
          memberId,
        }),
      });
    },
  );

  });
}
