import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { listMyPublicTeamMemberships, publicTeamErrorResponse, updateMyPublicTeamConsent } from "@/lib/workspaces/public-team";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 8 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  try {
    return json({ memberships: await listMyPublicTeamMemberships(userId) });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }
}

export async function PATCH(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("team-membership-consent", userId, { limit: 30, windowSeconds: 10 * 60 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  if (typeof body.memberId !== "string" || !body.memberId.trim() || typeof body.visible !== "boolean") {
    return json({ message: "اطلاعات رضایت معتبر نیست." }, 400);
  }

  try {
    const result = await updateMyPublicTeamConsent(userId, body.memberId.trim(), body.visible);
    revalidatePath(`/makers/${result.workspaceSlug}`);
    return json({ ok: true, result });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }

  });
}
