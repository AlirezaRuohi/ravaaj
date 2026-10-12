import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, rateLimitResponse, getClientIp } from "@/lib/security/rate-limit";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { PRICING_PERMISSION, PricingAdminError, listPricingAdminCatalog, changeAdminPricing, validatePricingChange } from "@/lib/revenue/plus-v2-admin-pricing";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, {
  status, headers: { "Cache-Control": "private, no-store" },
});
const allowed = async () => {
  const session = await getAdminSession();
  return session && hasPermission(session, PRICING_PERMISSION) ? session : null;
};
function errorResponse(error: unknown) {
  if (error instanceof PricingAdminError) return json({ ok: false, code: error.code,
    message: error.code === "STALE_PRICE_VERSION"
      ? "این قیمت توسط مدیر دیگری تغییر کرده است. اطلاعات جدید را دریافت و دوباره بررسی کن."
      : "اطلاعات قیمت، مجوز یا توضیح تغییر معتبر نیست." }, error.httpStatus);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "PRICING_SCHEMA_PENDING",
    message: "ساختار دیتابیس قیمت‌گذاری هنوز آماده نیست." }, 503);
  console.error("[plus-v2-admin-pricing]", error instanceof Error ? error.name : "unknown");
  return json({ ok: false, code: "PRICE_UPDATE_FAILED", message: "ثبت قیمت انجام نشد." }, 500);
}
export async function GET() {
  const session = await allowed();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  try { return json({ ok: true, ...(await listPricingAdminCatalog()), checkoutAvailable: false }); }
  catch (error) { return errorResponse(error); }
}
export async function PATCH(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, code: "UNTRUSTED_ORIGIN" }, 403);
  const session = await allowed();
  if (!session) return json({ ok: false, code: "FORBIDDEN" }, 403);
  const limit = await consumeRateLimit({ namespace: "plus-v2-pricing-write", identifier: session.adminId,
    limit: 25, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json({ ok: false, code: "INVALID_CONTENT_TYPE" }, 415);
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > 3000)
    return json({ ok: false, code: "PAYLOAD_TOO_LARGE" }, 413);
  let raw: unknown;
  try { raw = JSON.parse(text); } catch { return json({ ok: false, code: "INVALID_JSON" }, 400); }
  try {
    const input = validatePricingChange(raw);
    const record = await changeAdminPricing(input, { actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined });
    return json({ ok: true, record, checkoutAvailable: false,
      message: "قیمت ثبت شد. تا تأیید مستقل پرداخت و انتشار، فروش فعال نخواهد شد." });
  } catch (error) { return errorResponse(error); }
}
