import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { renameWorkspaceSlug } from "@/lib/workspaces/service";
import { WorkspaceError } from "@/lib/workspaces/errors";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";
const MAX_BODY_BYTES = 2 * 1024;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  if (!isSameOriginMutation(request)) return json({ message: "Origin درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "ابتدا وارد رواج شو." }, 401);

  const limited = await authenticatedWriteRateLimit("workspace-slug", userId, {
    limit: 8,
    windowSeconds: 60 * 60,
  });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return json({ message: bodyResult.message }, bodyResult.status);
  const slug = typeof bodyResult.value.slug === "string" ? bodyResult.value.slug : "";
  const { id } = await params;

  try {
    const result = await renameWorkspaceSlug({ actorUserId: userId, workspaceId: id, slug });
    return json({ ok: true, ...result, publicHref: `/makers/${encodeURIComponent(result.slug)}` });
  } catch (error) {
    if (error instanceof WorkspaceError) return json({ message: error.message, code: error.code }, error.httpStatus);
    if (isDatabaseSchemaDriftError(error)) {
      return json({ message: "تغییر آدرس عمومی تا پایان به‌روزرسانی دیتابیس موقتاً در دسترس نیست.", code: "WORKSPACE_SCHEMA_PENDING" }, 503);
    }
    throw error;
  }

  });
}
