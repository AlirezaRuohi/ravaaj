import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { publicTeamErrorResponse, updateMyPublicTeamConsent } from "@/lib/workspaces/public-team";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 8 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ memberId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("team-membership-consent", userId, { limit: 30, windowSeconds: 10 * 60 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  if (typeof body.visible !== "boolean") return json({ message: "وضعیت نمایش معتبر نیست." }, 400);
  const { memberId } = await params;

  try {
    return json({ ok: true, member: await updateMyPublicTeamConsent(userId, memberId, body.visible) });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }

  });
}
