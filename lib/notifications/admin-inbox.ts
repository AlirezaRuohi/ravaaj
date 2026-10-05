import { prisma } from "@/lib/db/prisma";
import { buildNotificationCopy } from "@/lib/notifications/templates";

export async function listAdminNotificationInbox(adminId: string, limit = 20) {
  const take = Math.max(1, Math.min(50, Math.trunc(limit)));
  const [rows, unread] = await Promise.all([
    prisma.notificationDelivery.findMany({
      where: { adminId, recipientType: "ADMIN", channel: "in_app", status: "delivered" },
      include: { event: true },
      orderBy: { createdAt: "desc" },
      take,
    }),
    prisma.notificationDelivery.count({
      where: { adminId, recipientType: "ADMIN", channel: "in_app", status: "delivered", readAt: null },
    }),
  ]);
  return {
    unread,
    notifications: rows.map((row) => {
      const payload = row.event.payload && typeof row.event.payload === "object" && !Array.isArray(row.event.payload)
        ? row.event.payload as Record<string, unknown>
        : {};
      const copy = buildNotificationCopy(row.event.type, payload, "ADMIN");
      return {
        id: row.id,
        type: row.event.type,
        title: copy.title,
        body: copy.body,
        targetHref: copy.targetHref,
        read: Boolean(row.readAt),
        createdAt: row.event.occurredAt.toISOString(),
      };
    }),
  };
}

export async function markAdminNotificationsRead(adminId: string, ids?: string[]) {
  const boundedIds = ids?.slice(0, 100).filter(Boolean);
  await prisma.notificationDelivery.updateMany({
    where: {
      adminId,
      recipientType: "ADMIN",
      channel: "in_app",
      status: "delivered",
      readAt: null,
      ...(boundedIds?.length ? { id: { in: boundedIds } } : {}),
    },
    data: { readAt: new Date() },
  });
  return listAdminNotificationInbox(adminId);
}
