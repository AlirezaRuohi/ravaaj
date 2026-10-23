import crypto from "crypto";
import { NextResponse } from "next/server";
import { PaymentMethod, PaymentPurpose, PaymentStatus, Prisma, ReviewStatus, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { requestedRevenueWorkspaceId, resolveRevenueWorkspaceMembership, assertRevenueFinanceRole } from "@/lib/revenue/revenue-center";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import { plusAddonUnitPrice, plusCardDestination } from "@/lib/revenue/plus-addon-card-config";
import { PLUS_ADDONS } from "@/lib/revenue/plus-v2-addons";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
const PRODUCT_ADDONS = new Set(["content-boost", "feedback-forms-reactions", "linkedin-introduction", "article-with-link", "followers-campaign", "special-badges-themes"]);
const json = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
function orderDetails(value: Prisma.JsonValue | null | undefined) {
  const root = value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  return root.plusAddon && typeof root.plusAddon === "object" && !Array.isArray(root.plusAddon)
    ? root.plusAddon as Record<string, unknown> : null;
}
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, requestedRevenueWorkspaceId(request));
    assertRevenueFinanceRole(membership.role);
    const payments = await prisma.payment.findMany({
      where: { billingWorkspaceId: membership.workspace.id, purpose: PaymentPurpose.plus_addon_purchase },
      select: { id: true, title: true, orderCode: true, amount: true, currency: true, method: true, status: true, createdAt: true, metadata: true },
      orderBy: { createdAt: "desc" }, take: 50,
    });
    return json({ ok: true, workspaceId: membership.workspace.id, orders: payments.map((item) => ({
      id: item.id, title: item.title, orderCode: item.orderCode, amount: item.amount,
      currency: item.currency, paymentStatus: item.status, createdAt: item.createdAt.toISOString(),
      addon: orderDetails(item.metadata),
    })) });
  } catch (error) {
    if (error instanceof WorkspaceError) return json({ ok: false, message: error.message }, error.httpStatus);
    return json({ ok: false, message: "سوابق خدمات دریافت نشد." }, 503);
  }
}
export async function POST(request: Request) {
  if (!isSameOriginMutation(request)) return json({ ok: false, message: "مبدأ درخواست معتبر نیست." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const limiter = await consumeRateLimit({ namespace: "plus-addon-manual-order", identifier: userId + ":" + getClientIp(request), limit: 15, windowSeconds: 3600 });
  if (!limiter.allowed) return rateLimitResponse(limiter.retryAfter);
  const input = await request.json().catch(() => null) as null | { workspaceId?: string; addonId?: string; productId?: string; quantity?: number; option?: string; requestId?: string };
  if (!input || typeof input.addonId !== "string" || !/^[a-z0-9-]{3,80}$/.test(input.addonId) || typeof input.requestId !== "string" || !/^[0-9a-f-]{36}$/i.test(input.requestId))
    return json({ ok: false, message: "مشخصات سفارش معتبر نیست." }, 400);
  const quantity = input.quantity ?? 1;
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) return json({ ok: false, message: "تعداد خدمت معتبر نیست." }, 400);
  const addon = PLUS_ADDONS.find((item) => item.id === input.addonId);
  if (!addon) return json({ ok: false, message: "خدمت انتخاب‌شده معتبر نیست." }, 404);
  const destination = plusCardDestination();
  const price = plusAddonUnitPrice(addon.id);
  if (!destination || !price) return json({ ok: false, message: "مبلغ یا حساب دریافت این خدمت هنوز ثبت نشده است." }, 409);
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, input.workspaceId?.trim() || null);
    assertRevenueFinanceRole(membership.role);
    const states = await readPlusPublicAddonStates();
    if (!states[addon.id]?.visible || !states[addon.id]?.enabled || !states[addon.id]?.deliveryReady || !states[addon.id]?.orderable)
      return json({ ok: false, message: "امکان سفارش این خدمت هنوز فعال نیست." }, 409);
    const requiresProduct = PRODUCT_ADDONS.has(addon.id);
    const requestedProduct = input.productId?.trim() || "";
    if (requiresProduct && !requestedProduct) return json({ ok: false, message: "محصول مربوط به خدمت را انتخاب کن." }, 400);
    if (!requiresProduct && requestedProduct) return json({ ok: false, message: "این خدمت نیازی به انتخاب محصول ندارد." }, 400);
    let product: { id: string; title: string; slug: string } | null = null;
    if (requiresProduct) {
      product = await prisma.product.findFirst({
        where: { id: requestedProduct, status: { in: [ReviewStatus.approved, ReviewStatus.published] }, OR: [
          { ownerWorkspaceId: membership.workspace.id },
          ...(membership.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : []),
        ] }, select: { id: true, title: true, slug: true },
      });
      if (!product) return json({ ok: false, message: "محصول انتخاب‌شده متعلق به این فضای کاری نیست." }, 403);
    }
    const option = typeof input.option === "string" ? input.option.trim().slice(0, 60) : "";
    const amount = price * quantity;
    if (!Number.isSafeInteger(amount) || amount > 1_000_000_000) return json({ ok: false, message: "مبلغ سفارش مجاز نیست." }, 400);
    const idempotencyKey = crypto.createHash("sha256").update("plus-addon:" + userId + ":" + membership.workspace.id + ":" + input.requestId).digest("hex");
    const existing = await prisma.payment.findUnique({ where: { idempotencyKey }, select: { id: true, status: true, amount: true, metadata: true, orderCode: true } });
    if (existing) {
      const details = orderDetails(existing.metadata);
      if (details?.addonId !== addon.id || details.quantity !== quantity || details.productId !== (product?.id ?? null))
        return json({ ok: false, message: "شناسه این سفارش قبلاً برای درخواست متفاوتی استفاده شده است." }, 409);
      return json({ ok: true, order: { id: existing.id, orderCode: existing.orderCode, amount: existing.amount, status: existing.status }, destination });
    }
    const orderCode = "RPA" + Date.now().toString(36).toUpperCase() + crypto.randomBytes(5).toString("hex").toUpperCase();
    const created = await prisma.payment.create({ data: {
      orderCode, title: "خدمات رواج پلاس: " + addon.title, amount, currency: "IRT",
      method: PaymentMethod.manual_card_to_card, purpose: PaymentPurpose.plus_addon_purchase,
      status: PaymentStatus.created, mock: false, userId, billingWorkspaceId: membership.workspace.id, idempotencyKey,
      metadata: { plusAddon: { addonId: addon.id, title: addon.title, unit: addon.unit, quantity, unitPrice: price, productId: product?.id ?? null,
        productTitle: product?.title ?? null, productSlug: product?.slug ?? null, option: option || null,
        receiptMediaId: null, receiptStatus: "not_submitted", fulfillmentStatus: "awaiting_payment", confirmedAt: null } },
    } });
    return json({ ok: true, order: { id: created.id, orderCode, amount, status: created.status }, destination });
  } catch (error) {
    if (error instanceof WorkspaceError) return json({ ok: false, message: error.message }, error.httpStatus);
    console.error("[plus-addon-order]", error instanceof Error ? error.name : "unknown");
    return json({ ok: false, message: "ثبت سفارش انجام نشد." }, 503);
  }
}
