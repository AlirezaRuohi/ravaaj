import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  transferContentOwnership,
  type TransferableEntityType,
} from "@/lib/workspaces/ownership-transfer";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 4 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);

  const limited = await authenticatedWriteRateLimit("workspace-ownership-transfer", userId, {
    limit: 12,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  const entityType = typeof body.entityType === "string" ? body.entityType as TransferableEntityType : "product";

  try {
    const result = await transferContentOwnership({
      actorUserId: userId,
      sourceWorkspaceId: typeof body.sourceWorkspaceId === "string" ? body.sourceWorkspaceId : "",
      targetWorkspaceId: typeof body.targetWorkspaceId === "string" ? body.targetWorkspaceId : "",
      entityType,
      slug: typeof body.slug === "string" ? body.slug : "",
    });
    return json({ ok: true, result });
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return json({ message: error.message, code: error.code }, error.httpStatus);
    }
    throw error;
  }

  });
}
