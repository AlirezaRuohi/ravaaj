import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateNotification } from "@/lib/data/notifications";
import { FULFILLMENT_STATUSES } from "@/lib/campaign-finance";
import { decodeSlug } from "@/lib/slugify";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

const COMPLETED = ["delivered", "digital_delivered", "service_completed"];
const RELEASED = ["canceled", "returned"];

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
  } as Record<string, string>)[value] ?? value;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string; orderId: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("campaign-order-update", userId, { limit: 60 });
  if (limited) return limited;
  const { slug, orderId } = await params;
  const body = (await request.json().catch(() => ({}))) as { status?: string; trackingCode?: string; carrier?: string; note?: string };
  const nextStatus = String(body.status ?? "");
  if (!(FULFILLMENT_STATUSES as readonly string[]).includes(nextStatus)) {
    return NextResponse.json({ error: "وضعیت تحویل نامعتبر است." }, { status: 400 });
  }
  const order = await prisma.campaignOrder.findFirst({
    where: { id: orderId, campaign: { slug: decodeSlug(slug), creatorId: userId } },
    include: {
      campaign: { select: { slug: true, title: true } },
      reward: { select: { requiresShipping: true } },
    },
  });
  if (!order) return NextResponse.json({ error: "سفارش پیدا نشد." }, { status: 404 });
  const requiresShipping = order.rewardRequiresShipping || Boolean(order.reward?.requiresShipping);
  const trackingCode = String(body.trackingCode ?? order.trackingCode ?? "").trim().slice(0, 120);
  if (nextStatus === "shipped" && requiresShipping && !trackingCode) {
    return NextResponse.json({ error: "برای هدیه فیزیکی کد رهگیری لازم است." }, { status: 400 });
  }

  const wasReleased = RELEASED.includes(order.fulfillmentStatus);
  const becomesReleased = RELEASED.includes(nextStatus);
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.campaignOrder.update({
      where: { id: order.id },
      data: {
        fulfillmentStatus: nextStatus,
        trackingCode: trackingCode || null,
        carrier: String(body.carrier ?? order.carrier ?? "").trim().slice(0, 120) || null,
        fulfillmentNote: String(body.note ?? order.fulfillmentNote ?? "").trim().slice(0, 1000) || null,
        fulfilledAt: COMPLETED.includes(nextStatus) ? (order.fulfilledAt ?? new Date()) : null,
      },
      include: { reward: { select: { title: true, kind: true, requiresShipping: true } }, payment: { select: { orderCode: true } } },
    });
    if (order.rewardId && wasReleased !== becomesReleased) {
      if (becomesReleased) {
        await tx.campaignReward.updateMany({ where: { id: order.rewardId, reservedCount: { gt: 0 } }, data: { reservedCount: { decrement: 1 } } });
      } else {
        await tx.campaignReward.update({ where: { id: order.rewardId }, data: { reservedCount: { increment: 1 } } });
      }
    }
    return saved;
  });

  if (order.userId && order.fulfillmentStatus !== nextStatus) {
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
    order: {
      ...updated,
      reward: {
        title: updated.rewardTitle ?? updated.reward?.title ?? "همراهی بدون هدیه",
        kind: updated.rewardKind ?? updated.reward?.kind ?? "donation",
        requiresShipping: updated.rewardRequiresShipping || Boolean(updated.reward?.requiresShipping),
      },
    },
  });
}
