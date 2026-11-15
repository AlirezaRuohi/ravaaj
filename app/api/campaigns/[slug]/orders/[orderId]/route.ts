import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import {
  COMPLETED_FULFILLMENT_STATUSES,
  canTransitionFulfillment,
  isFulfillmentStatus,
} from "@/lib/campaign-finance";
import { reconcileCampaignFinancials } from "@/lib/payments/reconciliation";
import { decodeSlug } from "@/lib/slugify";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";

function statusLabel(value: string) {
  return ({
    pending_preparation: "در انتظار آماده‌سازی",
    ready_to_ship: "آماده ارسال",
    shipped: "ارسال‌شده",
    delivered: "تحویل‌شده",
    returned: "برگشتی",
    canceled: "لغوشده",
    digital_ready: "فایل آماده",
    digital_delivered: "دیجیتال تحویل‌شده",
    service_scheduled: "خدمت زمان‌بندی‌شده",
    service_completed: "خدمت انجام‌شده",
    ready_for_pickup: "آماده دریافت حضوری",
    picked_up: "تحویل حضوری انجام شد",
    no_fulfillment_required: "بدون نیاز به تحویل",
  } as Record<string, string>)[value] ?? value;
}

const MAX_BODY_BYTES = 8192;

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("campaign-order-update", userId, { limit: 60 });
  if (limited) return limited;

  const { slug, orderId } = await params;
  const decodedSlug = decodeSlug(slug);
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { status?: string; trackingCode?: string; carrier?: string; note?: string };
  const nextStatus = String(body.status ?? "");
  if (!isFulfillmentStatus(nextStatus)) {
    return NextResponse.json({ error: "وضعیت تحویل نامعتبر است." }, { status: 400 });
  }
  const campaignAccess = await prisma.campaign.findUnique({
    where: { slug: decodedSlug },
    select: { creatorId: true, ownerWorkspaceId: true },
  });
  if (!campaignAccess) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: campaignAccess.ownerWorkspaceId, legacyOwnerUserId: campaignAccess.creatorId }))) {
    return NextResponse.json({ error: "اجازه مدیریت سفارش‌های این همراهی را نداری." }, { status: 403 });
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-order:${orderId}`}))`;
    const order = await tx.campaignOrder.findFirst({
      where: { id: orderId, campaign: { slug: decodedSlug } },
      include: {
        campaign: { select: { id: true, slug: true, title: true } },
        reward: { select: { title: true, kind: true, requiresShipping: true } },
        payment: { select: { orderCode: true, status: true } },
      },
    });
    if (!order) return { ok: false as const, status: 404, error: "سفارش پیدا نشد." };

    const rewardKind = order.rewardKind ?? order.reward?.kind ?? "donation";
    const transition = canTransitionFulfillment({
      from: order.fulfillmentStatus,
      to: nextStatus,
      rewardKind,
      requiresShipping: order.rewardKind != null ? order.rewardRequiresShipping : Boolean(order.reward?.requiresShipping),
      paymentStatus: order.payment.status,
    });
    if (!transition.ok) return { ok: false as const, status: 409, error: transition.reason };
    if (transition.idempotent) return { ok: true as const, changed: false as const, beforeStatus: order.fulfillmentStatus, order };

    const requiresShipping = order.rewardKind != null ? order.rewardRequiresShipping : Boolean(order.reward?.requiresShipping);
    const trackingCode = String(body.trackingCode ?? order.trackingCode ?? "").trim().slice(0, 120);
    if (nextStatus === "shipped" && requiresShipping && !trackingCode) {
      return { ok: false as const, status: 400, error: "برای هدیه فیزیکی کد رهگیری لازم است." };
    }

    const changed = await tx.campaignOrder.updateMany({
      where: { id: order.id, fulfillmentStatus: order.fulfillmentStatus, payment: { status: "success" } },
      data: {
        fulfillmentStatus: nextStatus,
        trackingCode: trackingCode || null,
        carrier: String(body.carrier ?? order.carrier ?? "").trim().slice(0, 120) || null,
        fulfillmentNote: String(body.note ?? order.fulfillmentNote ?? "").trim().slice(0, 1000) || null,
        fulfilledAt: COMPLETED_FULFILLMENT_STATUSES.includes(nextStatus)
          ? (order.fulfilledAt ?? new Date())
          : null,
      },
    });
    if (changed.count !== 1) {
      return { ok: false as const, status: 409, error: "وضعیت سفارش هم‌زمان تغییر کرد؛ صفحه را تازه کن." };
    }

    // Capacity is rebuilt from successful, non-released orders. This avoids
    // blind increments and guarantees reservedCount never exceeds capacity.
    await reconcileCampaignFinancials(tx, order.campaignId);
    const saved = await tx.campaignOrder.findUniqueOrThrow({
      where: { id: order.id },
      include: {
        reward: { select: { title: true, kind: true, requiresShipping: true } },
        payment: { select: { orderCode: true, status: true } },
      },
    });
    return { ok: true as const, changed: true as const, beforeStatus: order.fulfillmentStatus, order: { ...saved, campaign: order.campaign } };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  const order = result.order;
  if (result.changed && order.userId) {
    await dbCreateNotification({
      userId: order.userId,
      type: "campaign_order_status",
      title: `وضعیت سفارش: ${statusLabel(nextStatus)}`,
      body: `${order.rewardTitle ?? "سفارش همراهی"} در «${order.campaign.title}»`,
      entityType: "campaign",
      entitySlug: order.campaign.slug,
      targetHref: `/hamrahi/${encodeURIComponent(order.campaign.slug)}`,
      dedupeKey: `campaign-order:${order.id}:${nextStatus}`,
    });
  }

  return NextResponse.json({
    ok: true,
    unchanged: !result.changed,
    order: {
      ...order,
      reward: {
        title: order.rewardTitle ?? order.reward?.title ?? "همراهی بدون هدیه",
        kind: order.rewardKind ?? order.reward?.kind ?? "donation",
        requiresShipping: order.rewardKind != null ? order.rewardRequiresShipping : Boolean(order.reward?.requiresShipping),
      },
    },
  });

  });
}
