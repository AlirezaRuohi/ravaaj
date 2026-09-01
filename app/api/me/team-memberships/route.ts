import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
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
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("team-membership-consent", userId, { limit: 30, windowSeconds: 10 * 60 });
  if (limited) return limited;
  const raw = await request.text().catch(() => "");
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) return json({ message: "حجم درخواست بیش از حد مجاز است." }, 413);
  let body: { memberId?: unknown; visible?: unknown };
  try {
    body = JSON.parse(raw || "{}") as typeof body;
  } catch {
    return json({ message: "اطلاعات ارسالی معتبر نیست." }, 400);
  }
  if (typeof body.memberId !== "string" || typeof body.visible !== "boolean") return json({ message: "اطلاعات رضایت معتبر نیست." }, 400);
  try {
    const result = await updateMyPublicTeamConsent(userId, body.memberId, body.visible);
    revalidatePath(`/makers/${result.workspaceSlug}`);
    return json({ ok: true, result });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }
}
