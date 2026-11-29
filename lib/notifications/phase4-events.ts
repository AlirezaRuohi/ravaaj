import { PaymentStatus, Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { persistNotificationEvent } from "@/lib/notifications/events";
import { resolveSelectedAdminRecipients } from "@/lib/notifications/business-events";
import { RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";

type Tx = Prisma.TransactionClient;

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export async function persistPaymentLifecycleNotification(
  tx: Tx,
  payment: {
    id: string;
    userId: string | null;
    status: PaymentStatus;
    amount: number;
    orderCode: string;
    title: string;
  },
) {
  if (!payment.userId || (payment.status !== PaymentStatus.success && payment.status !== PaymentStatus.failed)) return;
  const type = payment.status === PaymentStatus.success ? "payment.succeeded" : "payment.action_required";
  await persistNotificationEvent(tx, {
    eventKey: `payment:${payment.id}:${payment.status}`,
    type,
    entityType: "payment",
    entityId: payment.id,
    ownerUserId: payment.userId,
    payload: {
      title: payment.title,
      amount: payment.amount,
      currency: "IRT",
      orderCode: payment.orderCode,
      targetHref: `/me?view=payments&payment=${encodeURIComponent(payment.orderCode)}`,
    },
    recipients: [{ type: "USER", id: payment.userId }],
  });
}

export async function persistPaymentRefundNotification(
  tx: Tx,
  payment: { id: string; userId: string | null; amount: number; orderCode?: string | null; title?: string | null },
) {
  if (!payment.userId) return;
  await persistNotificationEvent(tx, {
    eventKey: `payment:${payment.id}:refunded`,
    type: "payment.refunded",
    entityType: "payment",
    entityId: payment.id,
    ownerUserId: payment.userId,
    payload: {
      title: payment.title || "بازپرداخت",
      amount: payment.amount,
      currency: "IRT",
      orderCode: payment.orderCode ?? null,
      targetHref: payment.orderCode ? `/me?view=payments&payment=${encodeURIComponent(payment.orderCode)}` : "/me?view=payments",
    },
    recipients: [{ type: "USER", id: payment.userId }],
  });
}

export async function persistAdminSupportAttention(
  tx: Tx,
  input: { ticketId: string; userId: string | null; subject: string; messageId: string },
) {
  const recipients = await resolveSelectedAdminRecipients(tx, "admin.support.needs_attention");
  await persistNotificationEvent(tx, {
    eventKey: `support:${input.ticketId}:attention:${input.messageId}`,
    type: "admin.support.needs_attention",
    entityType: "support_ticket",
    entityId: input.ticketId,
    ownerUserId: input.userId,
    payload: {
      title: input.subject,
      targetHref: `/admin/tickets/${encodeURIComponent(input.ticketId)}`,
    },
    recipients,
  });
}

export async function persistSupportReplyNotification(
  tx: Tx,
  input: { ticketId: string; userId: string | null; subject: string; messageId: string },
) {
  if (!input.userId) return;
  await persistNotificationEvent(tx, {
    eventKey: `support:${input.ticketId}:reply:${input.messageId}`,
    type: "support.reply",
    entityType: "support_ticket",
    entityId: input.ticketId,
    ownerUserId: input.userId,
    payload: {
      title: input.subject,
      targetHref: `/me?view=support&ticket=${encodeURIComponent(input.ticketId)}`,
    },
    recipients: [{ type: "USER", id: input.userId }],
  });
}

export async function persistRewardFulfillmentNotification(
  tx: Tx,
  input: {
    orderId: string;
    userId: string | null;
    status: string;
    rewardTitle: string;
    campaignTitle: string;
    campaignSlug: string;
    trackingCode?: string | null;
  },
) {
  if (!input.userId) return;
  const readyStatuses = new Set(["ready_to_ship", "digital_ready", "service_scheduled", "ready_for_pickup"]);
  const sentStatuses = new Set(["shipped", "digital_delivered", "service_completed", "picked_up"]);
  const type = readyStatuses.has(input.status) ? "reward.ready" : sentStatuses.has(input.status) ? "reward.shipped" : null;
  if (!type) return;
  await persistNotificationEvent(tx, {
    eventKey: `campaign-order:${input.orderId}:${input.status}`,
    type,
    entityType: "campaign",
    entityId: input.orderId,
    entitySlug: input.campaignSlug,
    ownerUserId: input.userId,
    payload: {
      title: input.rewardTitle,
      campaignTitle: input.campaignTitle,
      fulfillmentStatus: input.status,
      trackingCode: input.trackingCode ?? null,
      targetHref: `/hamrahi/${encodeURIComponent(input.campaignSlug)}`,
    },
    recipients: [{ type: "USER", id: input.userId }],
  });
}

export async function persistPlusStartedNotification(
  tx: Tx,
  input: { subscriptionId: string; userId: string | null; startsAt: Date; endsAt: Date; accessSource: string },
) {
  if (!input.userId) return;
  await persistNotificationEvent(tx, {
    eventKey: `subscription:${input.subscriptionId}:started:${input.startsAt.toISOString()}`,
    type: "subscription.plus.started",
    entityType: "subscription",
    entityId: input.subscriptionId,
    ownerUserId: input.userId,
    occurredAt: input.startsAt,
    payload: {
      title: "رواج پلاس",
      startsAt: input.startsAt.toISOString(),
      endsAt: input.endsAt.toISOString(),
      accessSource: input.accessSource,
      targetHref: "/me",
    },
    recipients: [{ type: "USER", id: input.userId }],
  });
}

export async function persistIdentityAccessChanged(
  tx: Tx,
  input: { userId: string; workspaceId: string; workspaceName: string; changeKey: string; role?: string | null },
) {
  await persistNotificationEvent(tx, {
    eventKey: `identity-access:${input.workspaceId}:${input.userId}:${input.changeKey}`,
    type: "identity.access.changed",
    entityType: "workspace",
    entityId: input.workspaceId,
    ownerUserId: input.userId,
    payload: {
      title: input.workspaceName,
      role: input.role ?? null,
      targetHref: "/me",
    },
    recipients: [{ type: "USER", id: input.userId }],
  });
}

export async function runPlusNotificationMaintenance(now = new Date()) {
  const endingWindow = new Date(now.getTime() + 3 * 86_400_000);
  const rows = await prisma.subscription.findMany({
    where: {
      plan: { key: RAWAG_PLUS_PLAN_KEY },
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodEnd: { gte: new Date(now.getTime() - 86_400_000), lte: endingWindow },
    },
    include: {
      workspace: { select: { createdByUserId: true, displayName: true } },
      giftGrant: { select: { canonicalUserId: true } },
      payments: {
        orderBy: { createdAt: "desc" },
        take: 1,
        include: { payment: { select: { userId: true } } },
      },
    },
    orderBy: { currentPeriodEnd: "asc" },
    take: 500,
  });

  let created = 0;
  for (const subscription of rows) {
    const metadata = record(subscription.metadata);
    const metadataUserId = typeof metadata.purchasedByUserId === "string" ? metadata.purchasedByUserId : null;
    const userId = subscription.giftGrant?.canonicalUserId
      ?? subscription.payments[0]?.payment.userId
      ?? metadataUserId
      ?? subscription.workspace.createdByUserId;
    if (!userId) continue;
    const ended = subscription.currentPeriodEnd.getTime() <= now.getTime();
    const type = ended ? "subscription.plus.ended" : "subscription.plus.ending_soon";
    const eventKey = `subscription:${subscription.id}:${ended ? "ended" : "ending"}:${subscription.currentPeriodEnd.toISOString()}`;
    const result = await prisma.$transaction((tx) => persistNotificationEvent(tx, {
      eventKey,
      type,
      entityType: "subscription",
      entityId: subscription.id,
      ownerUserId: userId,
      occurredAt: now,
      payload: {
        title: "رواج پلاس",
        workspaceName: subscription.workspace.displayName,
        endsAt: subscription.currentPeriodEnd.toISOString(),
        targetHref: "/me",
      },
      recipients: [{ type: "USER", id: userId }],
    }));
    if (result.created) created += 1;
  }
  return { scanned: rows.length, created };
}


export async function persistAdminDeliveryDegraded(input: {
  deliveryId: string;
  eventType: string;
  channel: string;
  error: string;
}) {
  return prisma.$transaction(async (tx) => {
    const recipients = await resolveSelectedAdminRecipients(tx, "admin.delivery.degraded");
    return persistNotificationEvent(tx, {
      eventKey: `delivery-degraded:${input.deliveryId}`,
      type: "admin.delivery.degraded",
      entityType: "notification_delivery",
      entityId: input.deliveryId,
      payload: {
        title: "اختلال پایدار ارسال اعلان",
        eventType: input.eventType,
        channel: input.channel,
        error: input.error.slice(0, 500),
        targetHref: "/admin/communications",
      },
      recipients,
    });
  });
}
