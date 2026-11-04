import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { prisma } from "@/lib/db/prisma";
import { productAnalyticsEventSchema } from "@/lib/product-analytics/validation";
import { productAnalyticsIngestionEnabled } from "@/lib/product-analytics/flags";
import { recordProductAnalyticsIngestion } from "@/lib/product-analytics/health";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { claimProductPageView, rememberProductViewCutover } from "@/lib/product-analytics/view-receipts";
import { assessProductAnalyticsTraffic } from "@/lib/product-analytics/traffic-quality";

export const dynamic = "force-dynamic";

const MAX_BODY_BYTES = 32 * 1024;
function isSameSiteOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    const requestHost = new URL(request.url).host;
    const originHost = new URL(origin).host;
    const expectedHost = new URL(
      process.env.NEXT_PUBLIC_SITE_URL || "https://www.ravaaj.ir",
    ).host;
    return originHost === requestHost || originHost === expectedHost;
  } catch {
    return false;
  }
}

function contentLengthTooLarge(request: Request) {
  const raw = request.headers.get("content-length");
  if (!raw) return false;
  const bytes = Number(raw);
  return Number.isFinite(bytes) && bytes > MAX_BODY_BYTES;
}

async function jsonBody(request: Request) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
    return { tooLarge: true as const, value: null };
  }
  try {
    return { tooLarge: false as const, value: JSON.parse(raw) as unknown };
  } catch {
    return { tooLarge: false as const, value: null };
  }
}

async function trackedJson(
  status: "accepted" | "duplicate" | "ignored" | "rejected",
  reason: string,
  httpStatus = 200,
  extra: Record<string, unknown> = {},
) {
  await recordProductAnalyticsIngestion(status, reason);
  return NextResponse.json(
    {
      ok: status !== "rejected",
      ...(status === "rejected" ? {} : { status }),
      reason,
      ...extra,
    },
    { status: httpStatus },
  );
}

export async function POST(request: Request) {
  if (!productAnalyticsIngestionEnabled()) {
    return trackedJson("ignored", "feature_disabled");
  }
  if (!isSameSiteOrigin(request)) {
    return trackedJson("rejected", "origin_not_allowed", 403);
  }
  if (contentLengthTooLarge(request)) {
    return trackedJson("rejected", "body_too_large", 413);
  }

  const rawBody = await jsonBody(request);
  if (rawBody.tooLarge) {
    return trackedJson("rejected", "body_too_large", 413);
  }
  const parsed = productAnalyticsEventSchema.safeParse(rawBody.value);
  if (!parsed.success) {
    return trackedJson("rejected", "validation_failed", 400, {
      message: "رویداد نامعتبر است.",
    });
  }

  const trafficAssessment = assessProductAnalyticsTraffic(request.headers);
  if (trafficAssessment.blockReason) {
    return trackedJson("ignored", trafficAssessment.blockReason);
  }

  const actorUserId = await getSessionUserId();
  const rate = await consumeRateLimit({
    namespace: "product-analytics",
    identifier: actorUserId || getClientIp(request),
    limit: 360,
    windowSeconds: 60 * 60,
  });
  if (!rate.allowed) {
    await recordProductAnalyticsIngestion("rejected", "rate_limited");
    return rateLimitResponse(rate.retryAfter);
  }

  const body = parsed.data;
  const occurredAt = new Date(body.occurredAt);
  const now = Date.now();
  if (Math.abs(now - occurredAt.getTime()) > 24 * 60 * 60 * 1000) {
    return trackedJson("ignored", "occurred_at_out_of_range");
  }

  const product = await prisma.product.findFirst({
    where: body.productId ? { id: body.productId } : { slug: body.productSlug || "" },
    select: {
      id: true,
      slug: true,
      creatorId: true,
      ownerWorkspaceId: true,
      status: true,
    },
  });
  if (!product || !["approved", "published"].includes(product.status)) {
    return trackedJson("rejected", "product_not_public", 404);
  }
  if (body.productId && body.productSlug && body.productSlug !== product.slug) {
    return trackedJson("rejected", "product_identifier_mismatch", 400);
  }

  const admin = await getAdminSession();
  let internalTraffic = Boolean(admin);
  if (!internalTraffic && actorUserId) {
    internalTraffic = product.creatorId === actorUserId;
    if (!internalTraffic && product.ownerWorkspaceId) {
      const member = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: product.ownerWorkspaceId,
            userId: actorUserId,
          },
        },
        select: { status: true },
      });
      internalTraffic = member?.status === "active";
    }
  }
  if (internalTraffic) {
    return trackedJson("ignored", "internal_traffic");
  }

  const trafficSignals = [...trafficAssessment.signals];
  if (body.eventType === "view_product") {
    const burst = await consumeRateLimit({
      namespace: "product-analytics-view-burst",
      identifier: `${product.id}:${getClientIp(request)}:${body.context.anonymousId}`,
      limit: 60,
      windowSeconds: 5 * 60,
    });
    if (!burst.allowed) return trackedJson("ignored", "view_burst");
    if (burst.remaining <= 5) trafficSignals.push("approaching_view_burst_limit");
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

  if (body.promotionOrderId && !validPromotion) {
    return trackedJson("ignored", "invalid_promotion");
  }

  let duplicatePageView = false;
  try {
    await prisma.$transaction(async (tx) => {
      if (body.eventType === "view_product" && body.pageViewId) {
        if (!(await claimProductPageView(tx, product.id, body.pageViewId, body.eventId))) {
          duplicatePageView = true;
          return;
        }
        const previousEvent = await tx.productAnalyticsEvent.findFirst({
          where: { productId: product.id, eventType: "view_product", pageViewId: body.pageViewId },
          select: { id: true },
        });
        if (previousEvent) {
          duplicatePageView = true;
          return;
        }
      }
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
          discoveryPlacement:
            body.context.discoveryPlacement ??
            (body.eventType === "view_product" ? "direct" : null),
          discoveryPath: body.context.discoveryPath ?? null,
          placementId: body.context.placementId ?? null,
          discoveryAt: body.context.discoveryAt
            ? new Date(body.context.discoveryAt)
            : null,
          promotionOrderId: validPromotion?.id ?? null,
          targetKind: body.targetKind ?? null,
          attributionMethod: "session_entry_plus_explicit_discovery",
          attributionVersion: 1,
          qualityStatus: "accepted",
          metadata: trafficSignals.length ? { trafficSignals } : undefined,
        },
      });

      if (body.eventType === "view_product") {
        await rememberProductViewCutover(tx, product.id);
        await tx.$executeRaw`
          UPDATE "products" SET "viewCount" = "viewCount" + 1
          WHERE "id" = ${product.id}
        `;
      }

      if (validPromotion?.id && body.eventType === "impression_card_product") {
        await tx.promotionOrder.update({
          where: { id: validPromotion.id },
          data: { impressions: { increment: 1 } },
        });
      }
      if (validPromotion?.id && body.eventType === "click_card_product") {
        await tx.promotionOrder.update({
          where: { id: validPromotion.id },
          data: { clicks: { increment: 1 } },
        });
      }
    });
  } catch (error) {
    if (
      typeof error === "object" &&
      error &&
      "code" in error &&
      String((error as { code?: unknown }).code) === "P2002"
    ) {
      return trackedJson("duplicate", "event_id_duplicate");
    }
    await recordProductAnalyticsIngestion("error", "database_write_failed");
    throw error;
  }

  if (duplicatePageView) return trackedJson("duplicate", "page_view_duplicate");
  return trackedJson("accepted", "none", 201);
}
