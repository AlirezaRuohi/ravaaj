import type { Prisma } from "@prisma/client";

type TicketPurgeDb = Pick<
  Prisma.TransactionClient,
  "supportTicket" | "adminRecord" | "notificationEvent" | "notification"
>;

type Dependency = { code: string; label: string; count: number };
export type TicketPurgePlan = { blockers: Dependency[]; automatic: Dependency[] };

const archiveMessageWhere = (id: string) => ({
  entity: "deletionArchive",
  data: { path: ["ticketMessage", "ticketId"], equals: id },
}) as const;

const notificationWhere = (id: string) => ({
  OR: [
    { entityType: "support_ticket", entitySlug: id },
    { targetHref: { in: [
      "/me/support/" + encodeURIComponent(id),
      "/admin/tickets/" + encodeURIComponent(id),
    ] } },
  ],
}) as const;

function count(items: Dependency[], code: string, label: string, value: number) {
  if (value > 0) items.push({ code, label, count: value });
}

// Counts all ticket-owned data before permanent removal. An in-flight message
// archive blocks deletion rather than silently racing a second admin request.
export async function planTicketPurge(db: TicketPurgeDb, id: string): Promise<TicketPurgePlan> {
  const [ticket, overlay, archived, preparing, events, notifications] = await Promise.all([
    db.supportTicket.findUnique({
      where: { id }, select: { status: true, reply: true, _count: { select: { messages: true } } },
    }),
    db.adminRecord.findUnique({
      where: { entity_recordId: { entity: "tickets", recordId: id } }, select: { status: true, data: true },
    }),
    db.adminRecord.count({ where: { ...archiveMessageWhere(id), status: "archived" } }),
    db.adminRecord.count({ where: { ...archiveMessageWhere(id), status: "preparing" } }),
    db.notificationEvent.count({ where: { entityType: "support_ticket", entityId: id } }),
    db.notification.count({ where: notificationWhere(id) }),
  ]);
  const data = overlay?.data && typeof overlay.data === "object" && !Array.isArray(overlay.data)
    ? overlay.data as Record<string, unknown> : {};
  const overlayMessages = Array.isArray(data.messages)
    ? data.messages.filter((item) => item && typeof item === "object"
      && !Array.isArray(item) && (item as Record<string, unknown>).id !== id + "-init").length
    : 0;
  const blockers: Dependency[] = [];
  if (!ticket && !overlay) count(blockers, "missing", "رکورد اصلی تیکت موجود نیست", 1);
  if (ticket && ticket.status !== "removed") count(blockers, "coreStatus", "تیکت اصلی دیگر حذف‌شده نیست", 1);
  if (overlay && overlay.status !== "removed") count(blockers, "overlayStatus", "وضعیت نسخه مدیریتی تیکت تغییر کرده است", 1);
  count(blockers, "preparingMessages", "فرایند بایگانی پیام دیگری هنوز تکمیل نشده است", preparing);

  const automatic: Dependency[] = [];
  count(automatic, "messages", "پیام‌های گفت‌وگوی تیکت", ticket?._count.messages ?? 0);
  count(automatic, "archivedMessages", "نسخه‌های پیام در بایگانی", archived);
  count(automatic, "overlayMessages", "پیام‌های ذخیره‌شده در اطلاعات مدیریتی", overlayMessages);
  count(automatic, "reply", "پاسخ قدیمی ذخیره‌شده در تیکت", ticket?.reply?.trim() ? 1 : 0);
  count(automatic, "overlayReply", "پاسخ موجود در اطلاعات مدیریتی", typeof data.reply === "string" && data.reply.trim() ? 1 : 0);
  count(automatic, "events", "رویدادها و اعلان‌های مرتبط با تیکت", events);
  count(automatic, "notifications", "اعلان‌های قدیمی مرتبط با تیکت", notifications);
  return { blockers, automatic };
}

export async function purgeArchivedTicket(tx: Prisma.TransactionClient, id: string, archiveRecordId: string): Promise<boolean> {
  const archive = await tx.adminRecord.findUnique({ where: { id: archiveRecordId }, select: { status: true, recordId: true } });
  if (archive?.status !== "archived" || archive.recordId !== "tickets:" + id) throw new Error("ARCHIVE_CHANGED");
  // Recheck inside the serializable deletion transaction, never trust only UI preflight.
  const plan = await planTicketPurge(tx, id);
  if (plan.blockers.length) return false;

  // Notification deliveries cascade with their parent events; ticket messages
  // cascade with SupportTicket, but are explicitly removed for clarity.
  await tx.notificationEvent.deleteMany({ where: { entityType: "support_ticket", entityId: id } });
  await tx.notification.deleteMany({ where: notificationWhere(id) });
  await tx.adminRecord.deleteMany({ where: { ...archiveMessageWhere(id), status: "archived" } });
  await tx.supportMessage.deleteMany({ where: { ticketId: id } });
  await tx.supportTicket.deleteMany({ where: { id, status: "removed" } });
  await tx.adminRecord.deleteMany({ where: { entity: "tickets", recordId: id, status: "removed" } });
  await tx.adminRecord.delete({ where: { id: archiveRecordId } });
  return true;
}
