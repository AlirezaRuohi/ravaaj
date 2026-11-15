import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { WorkspaceError } from "@/lib/workspaces/errors";
import { PromotionStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import {
  assertRevenueFinanceRole,
  requestedRevenueWorkspaceId,
  resolveRevenueWorkspaceMembership,
} from "@/lib/revenue/revenue-center";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  try {
    const workspaceId = requestedRevenueWorkspaceId(request);
    return await withWorkspaceSchemaFallback("me:revenue-promotions", () => listPromotions(userId, workspaceId), workspaceSchemaPendingResponse);
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.httpStatus, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    throw error;
  }
}

async function listPromotions(userId: string, requestedWorkspaceId: string | null) {
  const membership = await resolveRevenueWorkspaceMembership(userId, requestedWorkspaceId);
  assertRevenueFinanceRole(membership.role);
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
    workspaceId: membership.workspace.id,
    canPurchase: true,
    pricingConfigured: packages.some((item) => item.active && item.price > 0),
    packages,
    products,
    orders,
  });
}

export async function POST(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("promotion-order", userId, { limit: 20, windowSeconds: 60 * 60 });
  if (limited) return limited;
  try {
    const requestedWorkspaceId = requestedRevenueWorkspaceId(request);
    const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;
    if (typeof body.packageKey !== "string" || typeof body.productId !== "string"
      || !isValidTextInput(body.packageKey, { min: 1, max: 80 })
      || !isValidTextInput(body.productId, { min: 1, max: 100 })) {
      return NextResponse.json({ ok: false, message: "شناسه محصول یا بسته تبلیغاتی معتبر نیست." }, { status: 400 });
    }
    const packageKey = body.packageKey.trim().toLowerCase();
    const productId = body.productId.trim();
    return await withWorkspaceSchemaFallback(
      "me:revenue-promotions",
      () => createPromotionOrder({ userId, requestedWorkspaceId, packageKey, productId }),
      workspaceSchemaPendingResponse,
    );
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.httpStatus, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    throw error;
  }

  });
}

async function createPromotionOrder({
  userId,
  requestedWorkspaceId,
  packageKey,
  productId,
}: {
  userId: string;
  requestedWorkspaceId: string | null;
  packageKey: string;
  productId: string;
}) {
  const membership = await resolveRevenueWorkspaceMembership(userId, requestedWorkspaceId);
  assertRevenueFinanceRole(membership.role);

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
  const checkoutHref = `/payment/gateway?purpose=promotion_purchase&promotion=${encodeURIComponent(order.id)}&workspace=${encodeURIComponent(membership.workspace.id)}`;
  return NextResponse.json({ ok: true, orderId: order.id, checkoutHref }, { status: 201 });
}
