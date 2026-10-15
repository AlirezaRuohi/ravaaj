import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { DiscoverV2Error, discoverChatVisibility, sendDiscoverChat } from "@/lib/revenue/plus-v2-discover";

export const dynamic = "force-dynamic";
type C = { params: Promise<{ slug: string }> };
const json = (data: unknown, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
function fault(error: unknown) {
  if (error instanceof DiscoverV2Error) return json({ ok: false, code: error.code, message: error.message }, error.httpStatus);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PHASE3_MIGRATION_PENDING" }, 503);
  console.error("[plus-v2-chat] failed", error);
  return json({ ok: false, code: "INTERNAL_ERROR" }, 500);
}
export async function GET(_: Request, { params }: C) {
  try {
    const slug = decodeURIComponent((await params).slug);
    const userId = await getSessionUserId();
    const status = await discoverChatVisibility({ slug, viewerUserId: userId });
    return json({ ok: true, status, loggedIn: Boolean(userId) });
  } catch (error) { return fault(error); }
}
export async function POST(request: Request, { params }: C) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const limited = await consumeRateLimit({ namespace: "plus-v2-private-chat", identifier: userId, limit: 10, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json")) return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 3000) return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  try {
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object" || Array.isArray(data)) return json({ ok: false, code: "INVALID_BODY" }, 400);
    const slug = decodeURIComponent((await params).slug);
    return json({ ok: true, result: await sendDiscoverChat({ userId, slug, body: data.message }) }, 201);
  } catch (error) {
    if (error instanceof SyntaxError) return json({ ok: false, code: "INVALID_BODY" }, 400);
    return fault(error);
  }
}
