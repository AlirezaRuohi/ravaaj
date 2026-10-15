import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { addonReadOnlyQuote, addonStoreOverview, PlusV2AddonError } from "@/lib/revenue/plus-v2-addon-orders";

export const dynamic = "force-dynamic";
const json = (body: unknown, status = 200) => NextResponse.json(body, { status,
  headers: { "Cache-Control": "private, no-store, max-age=0" } });
function fail(error: unknown) {
  if (error instanceof PlusV2AddonError) return json({ ok: false, code: error.code, message: error.message }, error.status);
  if (isDatabaseSchemaDriftError(error)) return json({ ok: false, code: "SCHEMA_NOT_READY", message: "دیتابیس این مرحله هنوز آماده نیست." }, 503);
  console.error("[plus-v2-addon-store]", error instanceof Error ? error.name : "unknown");
  return json({ ok: false, code: "INTERNAL_ERROR", message: "دریافت اطلاعات ممکن نشد." }, 500);
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, code: "LOGIN_REQUIRED" }, 401);
  const q = new URL(request.url).searchParams;
  const billingWorkspaceId = q.get("workspaceId");
  if (!billingWorkspaceId || billingWorkspaceId.length > 100) return json({ ok: false, code: "WORKSPACE_REQUIRED" }, 400);
  try {
    if (q.has("code")) {
      const termMonths = Number(q.get("termMonths")), units = Number(q.get("units"));
      if (!Number.isSafeInteger(termMonths) || !Number.isSafeInteger(units))
        return json({ ok: false, code: "INVALID_QUOTE" }, 400);
      return json({ ok: true, ...(await addonReadOnlyQuote({
        userId, billingWorkspaceId, code: q.get("code"), termMonths, units,
      })) });
    }
    return json({ ok: true, ...(await addonStoreOverview(userId, billingWorkspaceId)) });
  } catch (error) { return fail(error); }
}
export async function POST() {
  return json({ ok: false, checkoutAvailable: false, code: "PAYMENT_PROVIDER_NOT_READY",
    message: "فروش خدمات افزوده تا اتصال درگاه واقعی و آزمون نهایی پرداخت غیرفعال است." }, 409);
}
