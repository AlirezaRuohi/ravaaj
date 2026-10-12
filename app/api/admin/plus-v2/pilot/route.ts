import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { getClientIp, consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { pilotEnvironmentAllowed, validatePilotGrant, grantPlusV2Pilot,
  revokePlusV2Pilot, pilotGrantOverview, PlusV2PilotError } from "@/lib/revenue/plus-v2-pilot";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
const superAdmin = async () => {
  const session = await getAdminSession();
  return session && ["super_admin", "super admin", "سوپر ادمین"].includes(session.role.toLowerCase())
    ? session : null;
};
const fail = (error: unknown) => {
  if (error instanceof PlusV2PilotError) return json({ ok: false, code: error.code,
    message: error.code === "PILOT_NOT_AVAILABLE" ? "آزمایش بدون درگاه در این محیط خاموش است."
      : error.code === "LEGACY_PRO_OVERLAP" ? "این فضای کاری اشتراک Pro فعال دارد؛ دسترسی آزمایشی همزمان صادر نمی‌شود."
      : "اطلاعات یا وضعیت درخواست معتبر نیست." }, error.status);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "STAGING_MIGRATION_REQUIRED",
    message: "ابتدا مهاجرت‌های دیتابیس مستقل Staging را انجام بده." }, 503);
  console.error("[plus-v2-pilot]", error instanceof Error ? error.name : "unknown");
  return json({ ok: false, code: "PILOT_FAILED", message: "عملیات آزمایشی ناموفق بود." }, 500);
};
export async function GET() {
  const admin = await superAdmin();
  if (!admin) return json({ ok: false, code: "FORBIDDEN" }, 403);
  if (!pilotEnvironmentAllowed()) return json({ ok: true, enabled: false, grants: [], checkoutAvailable: false });
  try { return json({ ok: true, enabled: true, ...(await pilotGrantOverview()) }); }
  catch (error) { return fail(error); }
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const admin = await superAdmin();
  if (!admin) return json({ ok: false, code: "FORBIDDEN" }, 403);
  if (!pilotEnvironmentAllowed()) return json({ ok: false, code: "PILOT_NOT_AVAILABLE" }, 409);
  const limited = await consumeRateLimit({
    namespace: "plus-v2-no-gateway-pilot", identifier: admin.adminId,
    limit: 12, windowSeconds: 3600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > 3000)
    return json({ ok: false, code: "BODY_TOO_LARGE" }, 413);
  let body: Record<string, unknown>;
  try {
    const input = JSON.parse(raw);
    if (!input || typeof input !== "object" || Array.isArray(input)) throw Error();
    body = input;
  } catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  const context = {
    actorAdminId: admin.adminId, actorEmail: admin.email,
    ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
  };
  try {
    if (body.action === "grant") {
      const result = await grantPlusV2Pilot(validatePilotGrant(body), context);
      return json({ ok: true, result, message: "دسترسی آزمایشی بدون دریافت وجه ثبت شد." }, 201);
    }
    if (body.action === "revoke") {
      const result = await revokePlusV2Pilot({
        subscriptionId: String(body.subscriptionId ?? ""),
        reason: typeof body.reason === "string" ? body.reason : "",
      }, context);
      return json({ ok: true, result, message: "دسترسی آزمایشی لغو شد." });
    }
    return json({ ok: false, code: "INVALID_ACTION" }, 400);
  } catch (error) { return fail(error); }
}
