import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import {
  resendWorkspaceAccessInvite,
  revokeWorkspaceAccessInvite,
} from "@/lib/workspaces/access-management";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 4 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; inviteId: string }> },
) {
  return withPublicDiscoveryMutation(async () => {
  return withWorkspaceErrors(
    "app/api/me/workspaces/[id]/members/invites/[inviteId]/route.ts:POST",
    "مدیریت دعوت دسترسی",
    async () => {
      if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
      const userId = await getSessionUserId();
      if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
      const limited = await authenticatedWriteRateLimit("workspace-access-invite-action", userId, {
        limit: 40,
        windowSeconds: 10 * 60,
      });
      if (limited) return limited;

      const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
      if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
      const { id, inviteId } = await params;
      if (bodyResult.value.action === "resend") {
        return json(await resendWorkspaceAccessInvite({
          actorUserId: userId,
          workspaceId: id,
          inviteId,
        }));
      }
      if (bodyResult.value.action === "revoke") {
        return json(await revokeWorkspaceAccessInvite({
          actorUserId: userId,
          workspaceId: id,
          inviteId,
        }));
      }
      return json({ message: "عملیات دعوت معتبر نیست." }, 400);
    },
  );

  });
}
