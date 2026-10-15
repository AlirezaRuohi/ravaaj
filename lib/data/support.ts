import { prisma } from "@/lib/db/prisma";
import { accountDiscoverState } from "@/lib/revenue/plus-v2-discover";
import { persistAdminSupportAttention } from "@/lib/notifications/phase4-events";

export type SupportTicketView = {
  id: string;
  subject: string;
  message: string;
  category: string | null;
  priorityTier: string;
  status: string;
  statusLabel: string;
  reply: string | null;
  createdAt: string;
  lastActivityAt: string;
  messageCount: number;
};

export type SupportThreadMessage = { id: string; sender: "user" | "support"; body: string; createdAt: string };

function statusLabel(s: string): string {
  if (s === "answered") return "پاسخ داده شد";
  if (s === "closed") return "بسته شد";
  return "در انتظار پاسخ";
}

type TicketRow = {
  id: string; subject: string; message: string; category: string | null; status: string; priorityTier: string;
  reply: string | null; createdAt: Date; updatedAt: Date;
};

function viewOf(t: TicketRow, messageCount: number): SupportTicketView {
  return {
    id: t.id,
    subject: t.subject,
    message: t.message,
    category: t.category,
    priorityTier: t.priorityTier,
    status: t.status,
    statusLabel: statusLabel(t.status),
    reply: t.reply,
    createdAt: t.createdAt.toISOString(),
    lastActivityAt: t.updatedAt.toISOString(),
    messageCount,
  };
}

export async function dbCreateSupportTicket(userId: string | null, input: { subject?: string; message?: string; category?: string }) {
  const subject = input.subject?.trim();
  const message = input.message?.trim();
  if (!subject) return { ok: false as const, status: 400, error: "موضوع تیکت لازم است." };
  if (!message) return { ok: false as const, status: 400, error: "متن تیکت لازم است." };
  const priorityTier = (await accountDiscoverState(userId ?? "")).account.prioritySupport ? "plus" : "normal";
  const t = await prisma.$transaction(async (tx) => {
    const created = await tx.supportTicket.create({
      data: { userId, subject, message, category: input.category?.trim() || null, priorityTier },
    });
    await persistAdminSupportAttention(tx, {
      ticketId: created.id,
      userId,
      subject: created.subject,
      messageId: `${created.id}-init`,
    });
    return created;
  });
  return { ok: true as const, id: t.id };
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
    where: { userId },
    orderBy: { updatedAt: "desc" }, // فعال‌ترین/بازشده‌ها بالا
    take: 200,
    include: { _count: { select: { messages: true } } },
  });
  return rows.map((t) => viewOf(t, 1 + (t.reply ? 1 : 0) + t._count.messages));
}

// نخِ کاملِ گفت‌وگوی یک تیکت (پیام اولیه + پاسخِ قدیمیِ پشتیبانی + پیام‌های بعدی)
export async function dbGetTicketThread(userId: string, id: string) {
  const t = await prisma.supportTicket.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: "asc" } } } });
  if (!t) return { ok: false as const, status: 404, error: "تیکت پیدا نشد." };
  if (t.userId !== userId) return { ok: false as const, status: 403, error: "این تیکت متعلق به تو نیست." };
  const messages: SupportThreadMessage[] = [
    { id: `${t.id}-init`, sender: "user", body: t.message, createdAt: t.createdAt.toISOString() },
    ...(t.reply ? [{ id: `${t.id}-reply`, sender: "support" as const, body: t.reply, createdAt: t.updatedAt.toISOString() }] : []),
    ...t.messages.map((m) => ({ id: m.id, sender: (m.sender === "support" ? "support" : "user") as "user" | "support", body: m.body, createdAt: m.createdAt.toISOString() })),
  ];
  return { ok: true as const, ticket: viewOf(t, messages.length), messages };
}

// کاربر روی تیکتِ خودش پیام می‌فرستد؛ اگر تیکت «بسته» بوده باشد، دوباره «باز» می‌شود.
export async function dbAddSupportMessage(userId: string, id: string, body: string) {
  const text = body?.trim();
  if (!text) return { ok: false as const, status: 400, error: "متن پیام لازم است." };
  const result = await prisma.$transaction(async (tx) => {
    const t = await tx.supportTicket.findUnique({ where: { id }, select: { userId: true, status: true, subject: true } });
    if (!t) return { error: { status: 404, error: "تیکت پیدا نشد." } } as const;
    if (t.userId !== userId) return { error: { status: 403, error: "این تیکت متعلق به تو نیست." } } as const;
    const msg = await tx.supportMessage.create({ data: { ticketId: id, sender: "user", body: text } });
    const reopened = t.status === "closed";
    await tx.supportTicket.update({ where: { id }, data: { status: reopened ? "open" : t.status } });
    await persistAdminSupportAttention(tx, {
      ticketId: id,
      userId,
      subject: t.subject,
      messageId: msg.id,
    });
    return { t, msg, reopened } as const;
  });
  if ("error" in result) return { ok: false as const, ...result.error };
  return {
    ok: true as const,
    reopened: result.reopened,
    message: { id: result.msg.id, sender: "user" as const, body: result.msg.body, createdAt: result.msg.createdAt.toISOString() },
  };
}
