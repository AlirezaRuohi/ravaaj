import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { getManagedPlusV2Feedback, managePlusV2Feedback, PlusV2FeedbackError, validFeedbackTarget } from "@/lib/revenue/plus-v2-feedback";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function fault(error: unknown) {
  if (error instanceof PlusV2FeedbackError) return json({ ok: false, code: error.code, message: error.message }, error.httpStatus);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PLUS_V2_SCHEMA_PENDING" }, 503);
  throw error;
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const q = new URL(request.url).searchParams;
  const targetType = q.get("targetType"), targetId = q.get("targetId")?.trim() ?? "", workspaceId = q.get("workspaceId")?.trim() ?? "";
  if (!validFeedbackTarget(targetType) || !targetId || !workspaceId) return json({ ok: false, code: "INVALID_TARGET" }, 400);
  try {
    const config = await getManagedPlusV2Feedback({ userId, workspaceId, targetType, targetId });
    return json({ ok: true, config, writable: process.env.RAWAG_PLUS_V2_FEATURES_ENABLED === "true" });
  } catch (error) { return fault(error); }
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limited = await authenticatedWriteRateLimit("plus-v2-feedback-manage", userId, { limit: 12, windowSeconds: 3600 });
  if (limited) return limited;
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 8192) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  const input: unknown = (() => { try { return JSON.parse(raw); } catch { return null; } })();
  if (!input || typeof input !== "object" || Array.isArray(input)) return json({ ok: false, code: "INVALID_BODY" }, 400);
  const body = input as Record<string, unknown>;
  const targetType = body.targetType;
  const targetId = typeof body.targetId === "string" ? body.targetId.trim() : "";
  const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
  if (!validFeedbackTarget(targetType) || !targetId || !workspaceId || typeof body.active !== "boolean" || typeof body.textEnabled !== "boolean") {
    return json({ ok: false, code: "INVALID_TARGET" }, 400);
  }
  try {
    const config = await managePlusV2Feedback({ userId, workspaceId, targetType, targetId,
      choices: body.choices, active: body.active, textEnabled: body.textEnabled });
    return json({ ok: true, config });
  } catch (error) { return fault(error); }
}
