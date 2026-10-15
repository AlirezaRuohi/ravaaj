import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { isPaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";
import { isPlusV2TermMonths } from "@/lib/revenue/plus-v2-billing-policy";
import { assertRevenueFinanceRole, resolveRevenueWorkspaceMembership } from "@/lib/revenue/revenue-center";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";

function response(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" } });
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return response({ ok: false, code: "LOGIN_REQUIRED", message: "ابتدا وارد حساب خودت شو." }, 401);
  const query = new URL(request.url).searchParams;
  const planKey = query.get("planKey") ?? "";
  const rawTerm = query.get("termMonths") ?? "";
  const termMonths = Number(rawTerm);
  if (!isPaidPlusV2PlanKey(planKey) || !isPlusV2TermMonths(termMonths) || String(termMonths) !== rawTerm) {
    return response({ ok: false, code: "INVALID_PLAN_TERM", message: "پلن یا دوره انتخاب‌شده معتبر نیست." }, 400);
  }
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, planKey === "discover" ? null : query.get("workspaceId"));
    assertRevenueFinanceRole(membership.role);
    const price = await prisma.plusV2Price.findUnique({
      where: { planKey_termMonths: { planKey, termMonths } },
      select: { planKey: true, termMonths: true, amount: true, currency: true, active: true, approvedAt: true, priceVersion: true },
    });
    if (!price || !price.active || !price.approvedAt || price.amount <= 0 || price.currency !== "IRT") {
      return response({ ok: false, code: "PRICE_NOT_APPROVED", saleReady: false,
        message: "قیمت این دوره هنوز تأیید نشده است." }, 409);
    }
    return response({
      ok: true, saleReady: false, checkoutAvailable: false,
      planKey, termMonths, scope: planKey === "discover" ? "account" : "workspace",
      billingWorkspaceId: membership.workspace.id,
      amount: price.amount, currency: price.currency, priceVersion: price.priceVersion,
      message: "این فقط پیش‌نمایش قیمت است؛ ثبت پرداخت فعال نیست.",
    });
  } catch (error) {
    if (error instanceof WorkspaceError) return response({ ok: false, code: error.code, message: error.message }, error.httpStatus);
    if (isDatabaseSchemaDriftError(error)) return response({ ok: false, code: "PLUS_V2_SCHEMA_PENDING", saleReady: false }, 503);
    throw error;
  }
}

export async function POST() {
  return response({ ok: false, code: "PLUS_V2_CHECKOUT_DISABLED",
    message: "تا اتصال درگاه واقعی، تأیید قیمت‌ها و تست تراکنش، پرداخت اشتراک فعال نمی‌شود." }, 409);
}
