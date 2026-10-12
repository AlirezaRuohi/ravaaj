import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { getPublicPlusV2Feedback, submitPlusV2Feedback, PlusV2FeedbackError, validFeedbackTarget } from "@/lib/revenue/plus-v2-feedback";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });
function fault(error: unknown) {
  if (error instanceof PlusV2FeedbackError) return json({ ok: false, code: error.code, message: error.message }, error.httpStatus);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PLUS_V2_SCHEMA_PENDING" }, 503);
  throw error;
}
type Params = { params: Promise<{ targetType: string; targetId: string }> };
export async function GET(_: Request, { params }: Params) {
  const { targetType, targetId } = await params;
  if (!validFeedbackTarget(targetType) || !targetId) return json({ ok: false, code: "INVALID_TARGET" }, 400);
  try {
    const config = await getPublicPlusV2Feedback(targetType, targetId);
    return json({ ok: true, config });
  } catch (error) {
    if (error instanceof PlusV2FeedbackError && ["V2_FEEDBACK_UNAVAILABLE", "TARGET_UNAVAILABLE"].includes(error.code)) {
      return json({ ok: true, config: null });
    }
    return fault(error);
  }
}
export async function POST(request: Request, { params }: Params) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const { targetType, targetId } = await params;
  if (!validFeedbackTarget(targetType) || !targetId) return json({ ok: false, code: "INVALID_TARGET" }, 400);
  const limited = await authenticatedWriteRateLimit("plus-v2-feedback-submit", userId, { limit: 15, windowSeconds: 3600 });
  if (limited) return limited;
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 5000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  const body: unknown = (() => { try { return JSON.parse(raw); } catch { return null; } })();
  if (!body || typeof body !== "object" || Array.isArray(body)) return json({ ok: false, code: "INVALID_BODY" }, 400);
  try {
    const value = body as Record<string, unknown>;
    const result = await submitPlusV2Feedback({ userId, targetType, targetId,
      choiceIndex: value.choiceIndex, message: value.message });
    return json(result, 201);
  } catch (error) { return fault(error); }
}
