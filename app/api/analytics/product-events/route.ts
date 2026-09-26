import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { productAnalyticsEventSchema } from "@/lib/product-analytics/validation";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

function isSameSiteOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const requestHost = new URL(request.url).host;
    const originHost = new URL(origin).host;
    const expectedHost = new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").host;
    return originHost === requestHost || originHost === expectedHost;
  } catch {
    return false;
  }
}

function requestBodyTooLarge(request: Request) {
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const bytes = Number(raw);
  return Number.isFinite(bytes) && bytes > 32 * 1024;
}

export async function POST(request: Request) {
  if (!isSameSiteOrigin(request)) return NextResponse.json({ ok: false }, { status: 403 });
  if (requestBodyTooLarge(request)) return NextResponse.json({ ok: false }, { status: 413 });
  const parsed = productAnalyticsEventSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ ok: false, message: "رویداد نامعتبر است." }, { status: 400 });

  const actorUserId = await getSessionUserId();
  const rate = await consumeRateLimit({
    namespace: "product-analytics",
    identifier: actorUserId || getClientIp(request),
    limit: 360,
    windowSeconds: 60 * 60,
  });
  if (!rate.allowed) return rateLimitResponse(rate.retryAfter);

  const body = parsed.data;
  const occurredAt = new Date(body.occurredAt);
  const now = Date.now();
  if (Math.abs(now - occurredAt.getTime()) > 24 * 60 * 60 * 1000) {
    return NextResponse.json({ ok: true, status: "ignored", reason: "occurred_at_out_of_range" });
  }

  const product = await prisma.product.findFirst({
    where: body.productId ? { id: body.productId } : { slug: body.productSlug || "" },
    select: { id: true, slug: true, creatorId: true, ownerWorkspaceId: true, status: true },
  });
  if (!product || !["approved", "published"].includes(product.status)) return NextResponse.json({ ok: false }, { status: 404 });

  const admin = await getAdminSession();
  let internalTraffic = Boolean(admin);
  if (!internalTraffic && actorUserId) {
    internalTraffic = product.creatorId === actorUserId;
    if (!internalTraffic && product.ownerWorkspaceId) {
      const member = await prisma.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: product.ownerWorkspaceId, userId: actorUserId } },
        select: { status: true },
      });
      internalTraffic = member?.status === "active";
    }
  }
  if (internalTraffic) {
    return NextResponse.json({ ok: true, status: "ignored", reason: "internal_traffic" });
  }

  const validPromotion = body.promotionOrderId
    ? await prisma.promotionOrder.findFirst({
        where: {
          id: body.promotionOrderId,
          productId: product.id,
          status: "active",
          startAt: { lte: new Date() },
          endAt: { gt: new Date() },
        },
        select: { id: true },
      })
    : null;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.productAnalyticsEvent.create({
        data: {
        eventId: body.eventId,
        schemaVersion: body.schemaVersion,
        productId: product.id,
        eventType: body.eventType,
        actorUserId,
        anonymousId: body.context.anonymousId,
        sessionId: body.context.sessionId,
        pageViewId: body.pageViewId ?? null,
        exposureId: body.exposureId ?? null,
        occurredAt,
        entryPath: body.context.entryPath,
        entryAt: new Date(body.context.entryAt),
        referrerHost: body.context.referrerHost ?? null,
        acquisitionChannel: body.context.acquisitionChannel,
        utmSource: body.context.utmSource ?? null,
        utmMedium: body.context.utmMedium ?? null,
        utmCampaign: body.context.utmCampaign ?? null,
        utmContent: body.context.utmContent ?? null,
        utmTerm: body.context.utmTerm ?? null,
        discoveryPlacement: body.context.discoveryPlacement ?? (body.eventType === "view_product" ? "direct" : null),
        discoveryPath: body.context.discoveryPath ?? null,
        placementId: body.context.placementId ?? null,
        discoveryAt: body.context.discoveryAt ? new Date(body.context.discoveryAt) : null,
        promotionOrderId: validPromotion?.id ?? null,
        targetKind: body.targetKind ?? null,
        attributionMethod: "session_entry_plus_explicit_discovery",
        attributionVersion: 1,
          qualityStatus: "accepted",
        },
      });
      if (validPromotion?.id && body.eventType === "impression_card_product") {
        await tx.promotionOrder.update({ where: { id: validPromotion.id }, data: { impressions: { increment: 1 } } });
      }
      if (validPromotion?.id && body.eventType === "click_card_product") {
        await tx.promotionOrder.update({ where: { id: validPromotion.id }, data: { clicks: { increment: 1 } } });
      }
    });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && String((error as { code?: unknown }).code) === "P2002") {
      return NextResponse.json({ ok: true, status: "duplicate" });
    }
    throw error;
  }

  return NextResponse.json({ ok: true, status: "accepted" }, { status: 201 });
}
