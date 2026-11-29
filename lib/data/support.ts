import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { persistAdminSupportAttention, persistSupportReplyNotification } from "@/lib/notifications/phase4-events";
import { validateSupportMessageInput, validateSupportTicketInput } from "@/lib/validation/dashboard-input-validation";
import { loadTicketAttachments, saveTicketAttachment, ticketAttachmentView, withTicketAttachment } from "@/lib/support/attachments";
import { TICKET_PRIORITIES, type TicketAttachment, type TicketPriority } from "@/lib/support/ticket-files";

export type SupportTicketView = {
  id: string;
  subject: string;
  message: string;
  category: string | null;
  priority: TicketPriority;
  status: string;
  statusLabel: string;
  reply: string | null;
  createdAt: string;
  lastActivityAt: string;
  messageCount: number;
};

export type SupportThreadMessage = { id: string; sender: "user" | "support"; body: string; createdAt: string; attachment?: TicketAttachment };

function statusLabel(s: string): string {
  if (s === "answered") return "پاسخ داده شد";
  if (s === "closed") return "بسته شد";
  return "در انتظار پاسخ";
}

type TicketRow = {
  id: string; subject: string; message: string; category: string | null; status: string;
  reply: string | null; createdAt: Date; updatedAt: Date;
};

function viewOf(t: TicketRow, messageCount: number, priority: TicketPriority): SupportTicketView {
  return {
    id: t.id,
    subject: t.subject,
    message: t.message,
    category: t.category,
    priority,
    status: t.status,
    statusLabel: statusLabel(t.status),
    reply: t.reply,
    createdAt: t.createdAt.toISOString(),
    lastActivityAt: t.updatedAt.toISOString(),
    messageCount,
  };
}

async function ticketPriorities(ids: string[]) {
  const records = await prisma.adminRecord.findMany({ where: { entity: "tickets", recordId: { in: ids } }, select: { recordId: true, data: true } });
  const priorities = new Map<string, TicketPriority>();
  for (const { recordId, data } of records) {
    if (!data || typeof data !== "object" || Array.isArray(data) || !("priority" in data)) continue;
    const matched = TICKET_PRIORITIES.find((priority) => priority === data.priority);
    if (matched) priorities.set(recordId, matched);
  }
  return priorities;
}

export async function dbCreateSupportTicket(userId: string | null, input: unknown, attachment: File | null = null) {
  const validation = validateSupportTicketInput(input);
  if (!validation.ok) return { ok: false as const, status: 400, error: validation.error };
  const { subject, message, category } = validation;
  const rawPriority = (input as Record<string, unknown>).priority ?? "normal";
  const priority = TICKET_PRIORITIES.find((value) => value === rawPriority);
  if (!priority) return { ok: false as const, status: 400, error: "اولویت تیکت معتبر نیست." };
  const id = randomUUID();
  const messageId = `${id}-init`;
  return withTicketAttachment(id, messageId, attachment, async (stored) => {
    await prisma.$transaction(async (tx) => {
      await tx.supportTicket.create({ data: { id, userId, subject, message, category } });
      await tx.adminRecord.create({ data: { entity: "tickets", recordId: id, data: { priority } } });
      await saveTicketAttachment(tx, messageId, stored);
      await persistAdminSupportAttention(tx, { ticketId: id, userId, subject, messageId });
    });
    return { ok: true as const, id };
  });
}

// کاربر می‌تواند تیکت خودش را ببندد
export async function dbCloseTicket(userId: string, id: string) {
  const t = await prisma.supportTicket.findUnique({ where: { id }, select: { userId: true } });
  if (!t) return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
  if (t.userId !== userId) return { ok: false as const, status: 403, error: "این تیکت متعلق به تو نیست." };
  await prisma.supportTicket.update({ where: { id }, data: { status: "closed" } });
  return { ok: true as const };
}

export async function dbListMyTickets(userId: string): Promise<SupportTicketView[]> {
  const rows = await prisma.supportTicket.findMany({
    where: { userId, status: { not: "removed" } },
    orderBy: { updatedAt: "desc" }, // فعال‌ترین/بازشده‌ها بالا
    take: 200,
    include: { _count: { select: { messages: true } } },
  });
  const priorities = await ticketPriorities(rows.map((t) => t.id));
  return rows.map((t) => viewOf(t, 1 + (t.reply && !t._count.messages ? 1 : 0) + t._count.messages, priorities.get(t.id) ?? "normal"));
}

export async function readSupportThread(t: TicketRow & { messages: { id: string; sender: string; body: string; createdAt: Date }[] }) {
  const legacyReply = t.reply && !t.messages.some((m) => m.sender === "support" && m.body === t.reply) ? t.reply : null;
  const messages: SupportThreadMessage[] = [
    { id: `${t.id}-init`, sender: "user", body: t.message, createdAt: t.createdAt.toISOString() },
    ...(legacyReply ? [{ id: `${t.id}-reply`, sender: "support" as const, body: legacyReply, createdAt: t.updatedAt.toISOString() }] : []),
    ...t.messages.map((m) => ({ id: m.id, sender: (m.sender === "support" ? "support" : "user") as "user" | "support", body: m.body, createdAt: m.createdAt.toISOString() })),
  ];
  const attachments = await loadTicketAttachments(t.id, messages.map((m) => m.id));
  return messages.map((message) => ({ ...message, attachment: attachments.get(message.id) }));
}

export async function dbGetTicketThread(userId: string, id: string) {
  const t = await prisma.supportTicket.findUnique({ where: { id }, include: { messages: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] } } });
  if (!t || t.status === "removed") return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
  if (t.userId !== userId) return { ok: false as const, status: 403, error: "این تیکت متعلق به تو نیست." };
  const [messages, priorities] = await Promise.all([readSupportThread(t), ticketPriorities([id])]);
  return { ok: true as const, ticket: viewOf(t, messages.length, priorities.get(id) ?? "normal"), messages };
}

// کاربر روی تیکتِ خودش پیام می‌فرستد؛ اگر تیکت «بسته» بوده باشد، دوباره «باز» می‌شود.
export async function dbAddSupportMessage(userId: string, id: string, body: unknown, attachment: File | null = null) {
  const validation = validateSupportMessageInput(body);
  if (!validation.ok) return { ok: false as const, status: 400, error: validation.error };
  const ticket = await prisma.supportTicket.findFirst({ where: { id, userId, status: { not: "removed" } }, select: { id: true } });
  if (!ticket) return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
  const messageId = randomUUID();
  return withTicketAttachment(id, messageId, attachment, (stored) => prisma.$transaction(async (tx) => {
    const t = await tx.supportTicket.findUnique({ where: { id }, select: { userId: true, status: true, subject: true } });
    if (!t || t.status === "removed" || t.userId !== userId) return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
    const reopened = t.status === "closed";
    const changed = await tx.supportTicket.updateMany({
      where: { id, userId, status: t.status },
      data: { status: reopened || t.status === "answered" ? "open" : t.status },
    });
    if (!changed.count) return { ok: false as const, status: 409, error: "وضعیت تیکت تغییر کرده است. دوباره تلاش کن." };
    const msg = await tx.supportMessage.create({ data: { id: messageId, ticketId: id, sender: "user", body: validation.message } });
    await saveTicketAttachment(tx, messageId, stored);
    await persistAdminSupportAttention(tx, { ticketId: id, userId, subject: t.subject, messageId });
    return { ok: true as const, reopened, message: {
      id: msg.id, sender: "user" as const, body: msg.body, createdAt: msg.createdAt.toISOString(),
      attachment: stored ? ticketAttachmentView(msg.id, stored) : undefined,
    } };
  }));
}

export async function dbReplyToSupportTicket(id: string, body: unknown, attachment: File | null, admin: { id: string; email: string }) {
  const validation = validateSupportMessageInput(body);
  if (!validation.ok) return { ok: false as const, status: 400, error: validation.error };
  const exists = await prisma.supportTicket.findFirst({ where: { id, status: { not: "removed" } }, select: { id: true } });
  if (!exists) return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
  const messageId = randomUUID();
  return withTicketAttachment(id, messageId, attachment, (stored) => prisma.$transaction(async (tx) => {
    const changed = await tx.supportTicket.updateMany({ where: { id, status: { not: "removed" } }, data: { status: "answered" } });
    if (!changed.count) return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
    const ticket = await tx.supportTicket.findUniqueOrThrow({ where: { id }, select: { userId: true, subject: true } });
    await tx.supportMessage.create({ data: { id: messageId, ticketId: id, sender: "support", body: validation.message } });
    await saveTicketAttachment(tx, messageId, stored);
    await persistSupportReplyNotification(tx, { ticketId: id, userId: ticket.userId, subject: ticket.subject, messageId });
    await appendAdminAudit(tx, { actorAdminId: admin.id, actorEmail: admin.email }, {
      actionType: "ticket_reply", targetEntity: "tickets", targetId: id, after: { messageId, hasAttachment: Boolean(stored) },
    });
    return { ok: true as const, message: "پاسخ برای کاربر فرستاده شد." };
  }));
}
