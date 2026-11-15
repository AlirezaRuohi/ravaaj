import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  listManagedPublicTeamMembers,
  publicTeamErrorResponse,
  updateManagedPublicTeamMember,
} from "@/lib/workspaces/public-team";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 8 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const { id } = await params;
  try {
    return json({ members: await listManagedPublicTeamMembers(userId, id) });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("workspace-public-team", userId, { limit: 40, windowSeconds: 10 * 60 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  if (typeof body.memberId !== "string" || !body.memberId.trim()) return json({ message: "عضو تیم مشخص نشده است." }, 400);
  const { id } = await params;

  try {
    const result = await updateManagedPublicTeamMember({
      actorUserId: userId,
      workspaceId: id,
      memberId: body.memberId.trim(),
      publicTitle: body.publicTitle,
      publicBio: body.publicBio,
      managerVisible: body.managerVisible,
      publicOrder: body.publicOrder,
      remove: body.remove === true,
    });
    return json({ ok: true, result });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return json(response.body, response.status);
  }

  });
}
