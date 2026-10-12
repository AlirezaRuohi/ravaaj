import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { GrowthV2Error, growthV2Enabled, growthWorkspaceOverview, reserveGrowthService, cancelGrowthRequest } from "@/lib/revenue/plus-v2-growth";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(e: unknown) {
  if (e instanceof GrowthV2Error) return json({ ok: false, code: e.code, message: e.message }, e.httpStatus);
  if (isDatabaseSchemaDriftError(e)) return json({ ok: false, code: "PHASE4_MIGRATION_PENDING", message: "پایگاه داده این مرحله هنوز آماده نیست." }, 503);
  console.error("[plus-v2-growth] request failed", e instanceof Error ? e.name : "unknown");
  return json({ ok: false, code: "INTERNAL_ERROR", message: "انجام درخواست ممکن نشد." }, 500);
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  if (!growthV2Enabled()) return json({ ok: true, enabled: false, plan: "free", requests: [] });
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId) return json({ ok: false, code: "WORKSPACE_REQUIRED" }, 400);
  try { return json({ ok: true, enabled: true, ...(await growthWorkspaceOverview({ userId, workspaceId })) }); }
  catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limited = await consumeRateLimit({ namespace: "plus-v2-growth-user", identifier: userId, limit: 20, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 6500) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try { const parsed = JSON.parse(raw); if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw Error(); body = parsed; }
  catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  try {
    if (body.action === "reserve") return json({ ok: true, result: await reserveGrowthService({
      userId, workspaceId: String(body.workspaceId ?? ""), kind: body.kind, idempotencyKey: body.idempotencyKey,
      brief: body.brief, productId: body.productId, requestedRecipients: body.requestedRecipients,
      consentConfirmed: body.consentConfirmed,
    }) }, 201);
    if (body.action === "cancel") return json({ ok: true, result: await cancelGrowthRequest({
      userId, workspaceId: String(body.workspaceId ?? ""), requestId: String(body.requestId ?? ""),
    }) });
    return json({ ok: false, code: "INVALID_ACTION" }, 400);
  } catch (e) { return failure(e); }
}
