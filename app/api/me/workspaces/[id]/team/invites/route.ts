import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { validatePublicTeamInviteInput } from "@/lib/validation/profile-input-validation";
import {
  collaborationInviteErrorResponse,
  createCollaborationInvite,
  listManagedCollaborationInvites,
} from "@/lib/workspaces/collaboration-invites";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 16 * 1024;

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
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);
  const limited = await authenticatedWriteRateLimit("workspace-collaboration-invite", userId, { limit: 30, windowSeconds: 10 * 60 });
  if (limited) return limited;
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  const allowedFields = new Set(["identifier", "displayName", "publicTitle", "publicBio", "avatarUrl", "portfolioUrl", "websiteUrl"]);
  if (Object.keys(body).some((key) => !allowedFields.has(key))) return json({ message: "درخواست دعوت شامل فیلد ناشناخته است." }, 400);
  const validationIssue = validatePublicTeamInviteInput(body)[0];
  if (validationIssue) return json({ message: validationIssue.message, field: validationIssue.field }, 400);
  const { id } = await params;
  try {
    const invite = await createCollaborationInvite({
      actorUserId: userId,
      workspaceId: id,
      identifier: body.identifier as string,
      displayName: body.displayName as string,
      publicTitle: body.publicTitle as string,
      publicBio: typeof body.publicBio === "string" ? body.publicBio : null,
      avatarUrl: typeof body.avatarUrl === "string" ? body.avatarUrl : null,
      portfolioUrl: typeof body.portfolioUrl === "string" ? body.portfolioUrl : null,
      websiteUrl: typeof body.websiteUrl === "string" ? body.websiteUrl : null,
    });
    return json({ ok: true, invite }, 201);
  } catch (error) {
    const response = collaborationInviteErrorResponse(error);
    return json(response.body, response.status);
  }

  });
}
