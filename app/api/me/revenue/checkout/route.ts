import { NextResponse } from "next/server";
import { BillingCycle, PaymentPurpose, PromotionStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const search = new URL(request.url).searchParams;
  return withWorkspaceSchemaFallback("me:revenue-checkout", () => resolveRevenueCheckout(userId, search), workspaceSchemaPendingResponse);
}

async function resolveRevenueCheckout(userId: string, search: URLSearchParams) {
  const membership = await getActiveWorkspaceForUser(userId);
  if (!canManageWorkspaceFinance(membership.role)) return NextResponse.json({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });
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
    const cycle = search.get("cycle") === BillingCycle.yearly ? BillingCycle.yearly : BillingCycle.monthly;
    const plan = await prisma.plan.findUnique({ where: { key: planKey } });
    if (!plan || !plan.active) return NextResponse.json({ ok: false, message: "پلن انتخاب‌شده فعال نیست." }, { status: 404 });
    const amount = cycle === BillingCycle.yearly ? plan.yearlyPrice : plan.monthlyPrice;
    if (amount <= 0) return NextResponse.json({ ok: false, message: "قیمت این پلن هنوز تنظیم نشده است." }, { status: 409 });
    return NextResponse.json({ ok: true, amount, title: `اشتراک ${plan.name} رواج — ${cycle === BillingCycle.yearly ? "سالانه" : "ماهانه"}`, walletAllowed: false });
  }

  if (purpose === PaymentPurpose.b2b_purchase) {
    if (membership.workspace.type !== WorkspaceType.organization) return NextResponse.json({ ok: false, message: "این خرید فقط برای حساب کسب‌وکار در دسترس است." }, { status: 403 });
    const slug = search.get("insight")?.trim() ?? "";
    const insight = await prisma.b2BInsightProduct.findUnique({ where: { slug } });
    if (!insight || insight.status !== "published" || insight.price <= 0) return NextResponse.json({ ok: false, message: "گزارش انتخاب‌شده قابل خرید نیست." }, { status: 404 });
    return NextResponse.json({ ok: true, amount: insight.price, title: `گزارش بازار رواج — ${insight.title}`, walletAllowed: false });
  }

  return NextResponse.json({ ok: false, message: "هدف پرداخت تجاری معتبر نیست." }, { status: 400 });
}
