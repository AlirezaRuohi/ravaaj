import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { contactMessageExcerpt, isContactMessageStatus } from "@/lib/admin/contact-inbox";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const ATTACHMENT_MARKER = /\[contact-attachment-v1\|([^|\]]*)\|([^|\]]*)\|([^|\]]*)\|(\d+)\]/;

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store", ...init?.headers } });
}

function readAccess(session: Awaited<ReturnType<typeof getAdminSession>>) {
  return hasPermission(session, ["inbox.view", "tickets.manage"]);
}

function attachmentFrom(message: string) {
  const match = ATTACHMENT_MARKER.exec(message);
  if (!match) return null;
  let name = "پیوست";
  try {
    name = Buffer.from(match[2], "base64url").toString("utf8").slice(0, 120) || name;
  } catch {
    // Keep the generic label when the legacy marker cannot be decoded.
  }
  return { name, contentType: match[3], size: Number(match[4]) || null };
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!readAccess(session)) return json({ error: "دسترسی به صندوق پیام‌ها را نداری." }, { status: 403 });

  const { id } = await params;
  if (!ID_PATTERN.test(id)) return json({ error: "شناسه پیام معتبر نیست." }, { status: 400 });

  const limited = await consumeRateLimit({
    namespace: "admin-inbox-detail",
    identifier: session.adminId,
    limit: 240,
    windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  try {
    const message = await prisma.contactMessage.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        name: true,
        contact: true,
        subject: true,
        message: true,
        status: true,
        riskLevel: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, name: true, email: true } },
        statusEvents: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 100,
          select: {
            id: true,
            fromStatus: true,
            toStatus: true,
            note: true,
            changedByAdminId: true,
            changedByEmail: true,
            createdAt: true,
          },
        },
        notes: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 100,
          select: { id: true, body: true, authorEmail: true, createdAt: true },
        },
        replies: {
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: 50,
          select: {
            id: true,
            subject: true,
            body: true,
            status: true,
            attempts: true,
            sentAt: true,
            lastError: true,
            createdByEmail: true,
            sentByEmail: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });
    if (!message) return json({ error: "پیامی با این شناسه پیدا نشد." }, { status: 404 });

    const attachment = attachmentFrom(message.message);
    return json({
      message: {
        id: message.id,
        name: message.name,
        contact: message.contact,
        subject: message.subject,
        body: message.message,
        excerpt: contactMessageExcerpt(message.message, 200),
        status: message.status,
        riskLevel: message.riskLevel,
        createdAt: message.createdAt.toISOString(),
        updatedAt: message.updatedAt.toISOString(),
        user: message.user,
        attachment: attachment ? { ...attachment, downloadUrl: `/api/admin/contact-files/${message.id}` } : null,
        statusEvents: message.statusEvents.length
          ? message.statusEvents.map((event) => ({ ...event, createdAt: event.createdAt.toISOString() }))
          : [{
            id: `initial-${message.id}`,
            fromStatus: null,
            toStatus: "new",
            note: null,
            changedByAdminId: null,
            changedByEmail: null,
            createdAt: message.createdAt.toISOString(),
            synthetic: true,
          }],
        notes: message.notes.map((note) => ({ ...note, createdAt: note.createdAt.toISOString() })),
        replies: message.replies.map((reply) => ({
          ...reply,
          sentAt: reply.sentAt?.toISOString() ?? null,
          createdAt: reply.createdAt.toISOString(),
          updatedAt: reply.updatedAt.toISOString(),
        })),
      },
    });
  } catch (error) {
    console.error("[admin-inbox] detail failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "دریافت جزئیات پیام ناموفق بود." }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return json({ error: "درخواست نامعتبر است." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, ["inbox.manage", "tickets.manage"])) {
    return json({ error: "تغییر وضعیت پیام برای نقش تو مجاز نیست." }, { status: 403 });
  }

  const { id } = await params;
  if (!ID_PATTERN.test(id)) return json({ error: "شناسه پیام معتبر نیست." }, { status: 400 });

  const limited = await consumeRateLimit({
    namespace: "admin-inbox-status",
    identifier: session.adminId,
    limit: 120,
    windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const parsed = await readBoundedJsonObject(request, 4 * 1024);
  if (!parsed.ok) return json({ error: parsed.message }, { status: parsed.status });
  const { status, note } = parsed.value;
  if (!isContactMessageStatus(status)) return json({ error: "وضعیت انتخاب‌شده معتبر نیست." }, { status: 400 });
  if (note != null && (typeof note !== "string" || note.trim().length > 500)) {
    return json({ error: "توضیح تغییر وضعیت حداکثر ۵۰۰ کاراکتر است." }, { status: 400 });
  }
  const statusNote = typeof note === "string" ? note.trim() || null : null;

  try {
    const result = await prisma.$transaction(async (tx) => {
      const current = await tx.contactMessage.findUnique({ where: { id }, select: { id: true, status: true } });
      if (!current) return { ok: false as const, status: 404, error: "پیامی با این شناسه پیدا نشد." };
      if (current.status === status) {
        return { ok: true as const, unchanged: true, status };
      }
      await tx.contactMessage.update({ where: { id }, data: { status } });
      await tx.contactMessageStatusEvent.create({
        data: {
          messageId: id,
          fromStatus: current.status,
          toStatus: status,
          note: statusNote,
          changedByAdminId: session.adminId,
          changedByEmail: session.email,
        },
      });
      await appendAdminAudit(
        tx,
        { actorAdminId: session.adminId, actorEmail: session.email },
        {
          actionType: "contact_message.status.update",
          targetEntity: "contact_messages",
          targetId: id,
          before: { status: current.status },
          after: { status },
          reason: statusNote,
        },
      );
      return { ok: true as const, unchanged: false, status, previousStatus: current.status };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    if (!result.ok) return json({ error: result.error }, { status: result.status });
    return json({ ...result, message: "وضعیت پیام به‌روزرسانی شد." });
  } catch (error) {
    console.error("[admin-inbox] status update failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "تغییر وضعیت پیام ناموفق بود." }, { status: 500 });
  }
}
