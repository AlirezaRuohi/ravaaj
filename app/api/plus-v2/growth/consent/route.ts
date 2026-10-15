import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { GrowthV2Error, setGrowthAudienceConsent, growthAudienceConsentState } from "@/lib/revenue/plus-v2-growth";

export const dynamic = "force-dynamic";
const json = (value: unknown, status = 200) => NextResponse.json(value, { status, headers: { "Cache-Control": "private, no-store" } });
function fail(e: unknown) {
  if (e instanceof GrowthV2Error) return json({ ok: false, code: e.code, message: e.message }, e.httpStatus);
  if (isDatabaseSchemaDriftError(e)) return json({ ok: false, code: "MIGRATION_PENDING" }, 503);
  return json({ ok: false, code: "INTERNAL_ERROR" }, 500);
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const workspaceId = new URL(request.url).searchParams.get("workspaceId");
  if (!workspaceId || workspaceId.length > 100) return json({ ok: false, code: "INVALID_WORKSPACE" }, 400);
  try { return json({ ok: true, ...(await growthAudienceConsentState(userId, workspaceId)) }); }
  catch (e) { return fail(e); }
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limited = await consumeRateLimit({ namespace: "plus-v2-growth-consent", identifier: userId, limit: 12, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 2000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  try {
    const body = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body) || typeof body.optIn !== "boolean" || typeof body.workspaceId !== "string")
      return json({ ok: false, code: "INVALID_BODY" }, 400);
    return json({ ok: true, result: await setGrowthAudienceConsent({ userId, workspaceId: body.workspaceId, optIn: body.optIn }) });
  } catch (e) { if (e instanceof SyntaxError) return json({ ok: false, code: "INVALID_JSON" }, 400); return fail(e); }
}
