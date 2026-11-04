import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { ReviewStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { productAnalyticsIngestionEnabled } from "@/lib/product-analytics/flags";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const EVENT_ENTITY: Record<string, "product" | "campaign" | "need" | "workspace"> = {
  PRODUCT_VIEW: "product",
  PRODUCT_SAVE: "product",
  PRODUCT_SHARE: "product",
  CREATOR_VIEW: "workspace",
  CREATOR_FOLLOW: "workspace",
  CAMPAIGN_VIEW: "campaign",
  CAMPAIGN_CONTRIBUTION: "campaign",
  NEED_VIEW: "need",
  NEED_INTEREST: "need",
  NEED_TEST: "need",
  NEED_WILLING_TO_PAY: "need",
  PROMOTION_IMPRESSION: "product",
  PROMOTION_CLICK: "product",
};

function safeMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const input = value as Record<string, unknown>;
  const output: Record<string, string | number | boolean> = {};
  for (const [key, item] of Object.entries(input).slice(0, 12)) {
    if (!/^[a-zA-Z0-9_-]{1,60}$/.test(key)) continue;
    if (typeof item === "boolean") output[key] = item;
    else if (typeof item === "number" && Number.isFinite(item)) output[key] = item;
    else if (typeof item === "string") output[key] = item.slice(0, 180);
  }
  return Object.keys(output).length ? output : undefined;
}

const DEDUPE_TTLS: Partial<Record<keyof typeof EVENT_ENTITY, number>> = {
  PRODUCT_VIEW: 5 * 60,
  PRODUCT_SHARE: 5 * 60,
  CAMPAIGN_VIEW: 5 * 60,
  NEED_VIEW: 5 * 60,
  CREATOR_VIEW: 5 * 60,
  PROMOTION_IMPRESSION: 60 * 60,
  PROMOTION_CLICK: 10 * 60,
};

function analyticsDedupeKey(input: {
  actorUserId: string | null;
  ip: string;
  userAgent: string;
  eventType: string;
  entityType: string;
  entityId: string | null;
}) {
  const material = [
    input.actorUserId ?? `ip:${input.ip}:ua:${crypto.createHash("sha256").update(input.userAgent).digest("hex").slice(0, 16)}`,
    input.eventType,
    input.entityType,
    input.entityId ?? "unknown",
  ].join("|");
  return `analytics-dedupe:${crypto.createHash("sha256").update(material).digest("hex")}`;
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({})) as { eventType?: string; entityType?: string; entityId?: string; entitySlug?: string; source?: string; sessionKey?: string; metadata?: Record<string, unknown> };
  const eventType = String(body.eventType ?? "").trim().toUpperCase();
  const expectedEntityType = EVENT_ENTITY[eventType];
  if (!expectedEntityType) return NextResponse.json({ ok: false, message: "رویداد معتبر نیست." }, { status: 400 });

  const actorUserId = await getSessionUserId();
  const clientIp = getClientIp(request);
  const userAgent = request.headers.get("user-agent") ?? "unknown-agent";
  const clientKey = actorUserId || clientIp;
  const limit = await consumeRateLimit({ namespace: "analytics-event", identifier: clientKey, limit: 240, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const requestedEntityType = String(body.entityType ?? "").trim().slice(0, 40);
  if (requestedEntityType && requestedEntityType !== expectedEntityType) {
    return NextResponse.json({ ok: false, message: "نوع موجودیت با رویداد سازگار نیست." }, { status: 400 });
  }
  const entityType = expectedEntityType;
  const entityId = String(body.entityId ?? "").trim().slice(0, 160) || null;
  const entitySlug = String(body.entitySlug ?? "").trim().slice(0, 180) || null;
  const source = String(body.source ?? "").trim().slice(0, 80) || null;
  const sessionKey = String(body.sessionKey ?? "").trim().slice(0, 160) || null;
  const metadata = safeMetadata(body.metadata);
  let workspaceId: string | null = null;
  let resolvedEntityId: string | null = entityId;
  let resolvedEntitySlug: string | null = entitySlug;
  let productOwnerId: string | null = null;
  let productOwnerWorkspaceId: string | null = null;

  if (entityType === "product") {
    const item = await prisma.product.findFirst({ where: entityId ? { id: entityId } : { slug: entitySlug ?? "" }, select: { id: true, slug: true, ownerWorkspaceId: true, creatorId: true, status: true } });
    if (!item || !["approved", "published"].includes(item.status)) return NextResponse.json({ ok: false }, { status: 404 });
    productOwnerId = item.creatorId;
    productOwnerWorkspaceId = item.ownerWorkspaceId;
    workspaceId = item.ownerWorkspaceId;
    resolvedEntityId = item.id;
    resolvedEntitySlug = item.slug;
  } else if (entityType === "campaign") {
    const item = await prisma.campaign.findFirst({ where: entityId ? { id: entityId } : { slug: entitySlug ?? "" }, select: { id: true, slug: true, ownerWorkspaceId: true, status: true } });
    if (!item || !["approved", "published"].includes(item.status)) return NextResponse.json({ ok: false }, { status: 404 });
    workspaceId = item.ownerWorkspaceId;
    resolvedEntityId = item.id;
    resolvedEntitySlug = item.slug;
  } else if (entityType === "need") {
    const item = await prisma.need.findFirst({ where: entityId ? { id: entityId } : { slug: entitySlug ?? "" }, select: { id: true, slug: true, ownerWorkspaceId: true, status: true } });
    if (!item || !["approved", "published"].includes(item.status)) return NextResponse.json({ ok: false }, { status: 404 });
    workspaceId = item.ownerWorkspaceId;
    resolvedEntityId = item.id;
    resolvedEntitySlug = item.slug;
  } else {
    const publicMakerOr = [
      { type: WorkspaceType.organization },
      { creatorProfile: { isNot: null } },
      { products: { some: { status: { in: [ReviewStatus.approved, ReviewStatus.published] } } } },
      { campaigns: { some: { status: { in: [ReviewStatus.approved, ReviewStatus.published] } } } },
    ];
    const item = await prisma.workspace.findFirst({
      where: entityId
        ? { id: entityId, status: "active", OR: publicMakerOr }
        : { slug: entitySlug ?? "", status: "active", OR: publicMakerOr },
      select: { id: true, slug: true },
    });
    if (!item) return NextResponse.json({ ok: false }, { status: 404 });
    workspaceId = item.id;
    resolvedEntityId = item.id;
    resolvedEntitySlug = item.slug;
  }

  let countProductView = eventType === "PRODUCT_VIEW" && !productAnalyticsIngestionEnabled();
  if (countProductView && actorUserId) {
    if (productOwnerId === actorUserId) {
      countProductView = false;
    } else if (productOwnerWorkspaceId) {
      const membership = await prisma.workspaceMember.findUnique({
        where: {
          workspaceId_userId: {
            workspaceId: productOwnerWorkspaceId,
            userId: actorUserId,
          },
        },
        select: { status: true },
      });
      if (membership?.status === "active") countProductView = false;
    }
  }

  const promotionOrderId = typeof metadata?.promotionOrderId === "string" ? metadata.promotionOrderId : null;
  let validPromotionOrderId: string | null = null;
  if (eventType === "PROMOTION_IMPRESSION" || eventType === "PROMOTION_CLICK") {
    if (!promotionOrderId || !resolvedEntityId) return NextResponse.json({ ok: false, message: "شناسه Promotion معتبر نیست." }, { status: 400 });
    const now = new Date();
    const order = await prisma.promotionOrder.findFirst({
      where: { id: promotionOrderId, productId: resolvedEntityId, status: "active", startAt: { lte: now }, endAt: { gt: now } },
      select: { id: true },
    });
    if (!order) return NextResponse.json({ ok: false, message: "Promotion فعال پیدا نشد." }, { status: 404 });
    validPromotionOrderId = order.id;
  }

  const dedupeTtl = DEDUPE_TTLS[eventType as keyof typeof EVENT_ENTITY];
  const dedupeKey = dedupeTtl
    ? analyticsDedupeKey({ actorUserId, ip: clientIp, userAgent, eventType, entityType, entityId: resolvedEntityId })
    : null;
  if (dedupeKey && dedupeTtl !== undefined && !(await redis.set(dedupeKey, "1", "EX", dedupeTtl, "NX"))) {
    return NextResponse.json({ ok: true, deduplicated: true }, { status: 200 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.analyticsEvent.create({ data: { workspaceId, actorUserId, eventType, entityType, entityId: resolvedEntityId, entitySlug: resolvedEntitySlug, source, sessionKey, metadata } });
      if (countProductView && resolvedEntityId) {
        await tx.product.update({ where: { id: resolvedEntityId }, data: { viewCount: { increment: 1 } } });
      }
      if (validPromotionOrderId && eventType === "PROMOTION_IMPRESSION") {
        await tx.promotionOrder.update({ where: { id: validPromotionOrderId }, data: { impressions: { increment: 1 } } });
      }
      if (validPromotionOrderId && eventType === "PROMOTION_CLICK") {
        await tx.promotionOrder.update({ where: { id: validPromotionOrderId }, data: { clicks: { increment: 1 } } });
      }
    });
  } catch (error) {
    if (dedupeKey) await redis.del(dedupeKey);
    throw error;
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
