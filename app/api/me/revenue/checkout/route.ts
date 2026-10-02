import { NextResponse } from "next/server";
import { BillingCycle, PaymentPurpose, PromotionStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { isRawagPlusSaleAllowed, RAWAG_PLAN_DISPLAY_NAMES, RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const search = new URL(request.url).searchParams;
  return withWorkspaceSchemaFallback("me:revenue-checkout", () => resolveRevenueCheckout(userId, search), workspaceSchemaPendingResponse);
}

async function resolveRevenueCheckout(userId: string, search: URLSearchParams) {
  const requestedWorkspaceId = search.get("workspaceId")?.trim() || null;
  const membership = requestedWorkspaceId
    ? await getWorkspaceMembership(userId, requestedWorkspaceId)
    : await getActiveWorkspaceForUser(userId);
  if (
    !membership ||
    membership.status !== "active" ||
    membership.workspace.status !== "active"
  ) {
    return NextResponse.json({ ok: false, message: "به هویت انتخاب‌شده دسترسی فعال نداری." }, { status: 403 });
  }
  if (!canManageWorkspaceFinance(membership.role)) {
    return NextResponse.json({ ok: false, message: "در این هویت دسترسی مالی نداری." }, { status: 403 });
  }
  const purpose = search.get("purpose")?.trim() ?? "";

  if (purpose === PaymentPurpose.promotion_purchase) {
    const id = search.get("promotion")?.trim() ?? "";
    const order = await prisma.promotionOrder.findFirst({
      where: { id, workspaceId: membership.workspace.id, status: { in: [PromotionStatus.draft, PromotionStatus.pending_payment, PromotionStatus.failed] } },
      include: { package: true, product: { select: { title: true, ownerWorkspaceId: true, creatorId: true } } },
    });
    const ownsProduct = Boolean(order) && (
      order!.product.ownerWorkspaceId === membership.workspace.id
      || (membership.workspace.type === WorkspaceType.personal && !order!.product.ownerWorkspaceId && order!.product.creatorId === userId)
    );
    if (!order || !ownsProduct || !order.package.active || order.price <= 0) return NextResponse.json({ ok: false, message: "سفارش پروموشن معتبر نیست." }, { status: 404 });
    return NextResponse.json({ ok: true, amount: order.price, title: `پروموشن ${order.product.title} — ${order.package.title}`, walletAllowed: false });
  }

  if (purpose === PaymentPurpose.subscription_payment) {
    const planKey = search.get("plan")?.trim().toLowerCase() ?? "";
    const requestedCycle = search.get("cycle")?.trim().toLowerCase() ?? "";
    if (planKey !== RAWAG_PLUS_PLAN_KEY) {
      return NextResponse.json({ ok: false, message: "در این دوره فقط خرید رواج پلاس ارائه می‌شود." }, { status: 409 });
    }
    if (requestedCycle && requestedCycle !== BillingCycle.monthly) {
      return NextResponse.json({ ok: false, message: "عرضهٔ جدید رواج پلاس فعلاً فقط ماهانه است." }, { status: 409 });
    }
    const cycle = BillingCycle.monthly;
    if (!isRawagPlusSaleAllowed({ planKey, billingCycle: cycle })) {
      return NextResponse.json({ ok: false, message: "فروش رواج پلاس هنوز برای این محیط فعال نشده است." }, { status: 409 });
    }
    const plan = await prisma.plan.findUnique({ where: { key: planKey } });
    if (!plan || !plan.active) return NextResponse.json({ ok: false, message: "پلن انتخاب‌شده فعال نیست." }, { status: 404 });
    const amount = plan.monthlyPrice;
    if (amount <= 0) return NextResponse.json({ ok: false, message: "قیمت این پلن هنوز تنظیم نشده است." }, { status: 409 });
    return NextResponse.json({ ok: true, amount, title: `اشتراک ${RAWAG_PLAN_DISPLAY_NAMES.pro} — ماهانه`, walletAllowed: false });
  }

  if (purpose === PaymentPurpose.b2b_purchase) {
    return NextResponse.json(
      { ok: false, message: "فروش جدید گزارش‌های B2B در برنامهٔ فعلی رواج ارائه نمی‌شود." },
      { status: 410 },
    );
  }

  return NextResponse.json({ ok: false, message: "هدف پرداخت تجاری معتبر نیست." }, { status: 400 });
}
