import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { publicTeamErrorResponse, updateManagedPublicTeamMember } from "@/lib/workspaces/public-team";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 8 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; memberId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("workspace-public-team-member", userId, { limit: 40, windowSeconds: 10 * 60 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  const { id, memberId } = await params;

  try {
    const member = await updateManagedPublicTeamMember({
      actorUserId: userId,
      workspaceId: id,
      memberId,
      displayName: body.displayName,
      publicTitle: body.publicTitle,
      publicBio: body.publicBio,
      portfolioUrl: body.portfolioUrl,
      websiteUrl: body.websiteUrl,
      managerVisible: body.managerVisible,
      publicOrder: body.publicOrder,
      remove: body.remove as boolean | undefined,
    });
    return json({ ok: true, member });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }

  });
}
