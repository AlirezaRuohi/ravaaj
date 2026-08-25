import { NextResponse } from "next/server";
import { PromotionStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  return withWorkspaceSchemaFallback("me:revenue-promotions", () => listPromotions(userId), workspaceSchemaPendingResponse);
}

async function listPromotions(userId: string) {
  const membership = await getActiveWorkspaceForUser(userId);
  const [packages, products, orders] = await Promise.all([
    prisma.promotionPackage.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.product.findMany({
      where: {
        OR: [
          { ownerWorkspaceId: membership.workspace.id },
          ...(membership.workspace.type === WorkspaceType.personal
            ? [{ ownerWorkspaceId: null, creatorId: userId }]
            : []),
        ],
        status: { notIn: ["removed", "rejected"] },
      },
      select: { id: true, slug: true, title: true, coverImage: true, status: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
    prisma.promotionOrder.findMany({
      where: { workspaceId: membership.workspace.id },
      include: { package: { select: { title: true, placement: true, durationDays: true } }, product: { select: { slug: true, title: true } }, payment: { select: { orderCode: true, status: true } } },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);
  return NextResponse.json({
    ok: true,
    canPurchase: canManageWorkspaceFinance(membership.role),
    pricingConfigured: packages.some((item) => item.active && item.price > 0),
    packages,
    products,
    orders,
  });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("promotion-order", userId, { limit: 20, windowSeconds: 60 * 60 });
  if (limited) return limited;
  const body = await request.json().catch(() => ({})) as { productId?: string; packageKey?: string };
  const packageKey = String(body.packageKey ?? "").trim().toLowerCase();
  const productId = String(body.productId ?? "").trim();
  return withWorkspaceSchemaFallback(
    "me:revenue-promotions",
    () => createPromotionOrder({ userId, packageKey, productId }),
    workspaceSchemaPendingResponse,
  );
}

async function createPromotionOrder({ userId, packageKey, productId }: { userId: string; packageKey: string; productId: string }) {
  const membership = await getActiveWorkspaceForUser(userId);
  if (!canManageWorkspaceFinance(membership.role)) return NextResponse.json({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });

  const [promotionPackage, product] = await Promise.all([
    prisma.promotionPackage.findUnique({ where: { key: packageKey } }),
    prisma.product.findUnique({ where: { id: productId }, select: { id: true, ownerWorkspaceId: true, creatorId: true, title: true } }),
  ]);
  if (!promotionPackage || !promotionPackage.active || promotionPackage.price <= 0) {
    return NextResponse.json({ ok: false, message: "قیمت این پکیج هنوز برای فروش تنظیم نشده است." }, { status: 409 });
  }
  const ownsProduct = product && (
    product.ownerWorkspaceId === membership.workspace.id
    || (membership.workspace.type === WorkspaceType.personal && !product.ownerWorkspaceId && product.creatorId === userId)
  );
  if (!product || !ownsProduct) return NextResponse.json({ ok: false, message: "محصول انتخاب‌شده متعلق به حساب فعال نیست." }, { status: 403 });

  const order = await prisma.promotionOrder.create({
    data: {
      workspaceId: membership.workspace.id,
      productId: product.id,
      packageId: promotionPackage.id,
      createdByUserId: userId,
      status: PromotionStatus.pending_payment,
      price: promotionPackage.price,
      currency: promotionPackage.currency,
    },
  });
  const checkoutHref = `/payment/gateway?purpose=promotion_purchase&promotion=${encodeURIComponent(order.id)}`;
  return NextResponse.json({ ok: true, orderId: order.id, checkoutHref }, { status: 201 });
}
