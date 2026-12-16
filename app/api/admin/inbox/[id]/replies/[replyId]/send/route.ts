import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit, writeAdminAudit } from "@/lib/admin/audit-service";
import { isEmailableContact } from "@/lib/admin/contact-inbox";
import { EmailDeliveryUncertainError, sendContactReplyEmail } from "@/lib/communications/email";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store", ...init?.headers } });
}

function errorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : "unknown";
  return message.slice(0, 500);
}

/**
 * Explicitly dispatches one saved reply draft as a real email.
 *
 * Requires a per-action `confirm: true` plus a unique `requestId`, so repeated
 * clicks (or retries) can never send the same reply twice.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string; replyId: string }> },
) {
  if (!isSameOriginMutation(request)) return json({ error: "درخواست نامعتبر است." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, ["inbox.reply", "communications.send_single"])) {
    return json({ error: "ارسال پاسخ ایمیلی برای نقش تو مجاز نیست." }, { status: 403 });
  }

  const { id, replyId } = await params;
  if (!ID_PATTERN.test(id) || !ID_PATTERN.test(replyId)) {
    return json({ error: "شناسه پیام یا پاسخ معتبر نیست." }, { status: 400 });
  }

  const limited = await consumeRateLimit({
    namespace: "admin-inbox-send",
    identifier: session.adminId,
    limit: 30,
    windowSeconds: 3600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const parsed = await readBoundedJsonObject(request, 4 * 1024);
  if (!parsed.ok) return json({ error: parsed.message }, { status: parsed.status });
  const requestId = typeof parsed.value.requestId === "string" ? parsed.value.requestId.trim() : "";
  if (!UUID_PATTERN.test(requestId)) return json({ error: "شناسه درخواست معتبر نیست." }, { status: 400 });
  if (parsed.value.confirm !== true) {
    return json({ error: "ارسال ایمیل فقط با تأیید صریح مدیر انجام می‌شود." }, { status: 400 });
  }

  try {
    const reply = await prisma.contactMessageReply.findFirst({
      where: { id: replyId, messageId: id },
      select: {
        id: true,
        subject: true,
        body: true,
        status: true,
        sendRequestId: true,
        message: { select: { id: true, name: true, contact: true, subject: true, status: true } },
      },
    });
    if (!reply) return json({ error: "پیش‌نویس پاسخ پیدا نشد." }, { status: 404 });

    if (reply.status === "sent") {
      if (reply.sendRequestId === requestId) {
        return json({ ok: true, duplicate: true, message: "این پاسخ قبلاً ارسال شده است." });
      }
      return json({ error: "این پاسخ قبلاً ارسال شده است." }, { status: 409 });
    }
    if (reply.status === "sending") {
      return json({ error: "این پاسخ در حال ارسال است؛ وضعیت را دوباره بررسی کن." }, { status: 409 });
    }

    const to = reply.message.contact.trim();
    if (!isEmailableContact(to)) {
      return json({
        error: "راه ارتباطی این پیام ایمیل نیست؛ ارسال پاسخ ایمیلی ممکن نیست. می‌توانی یادداشت داخلی ثبت کنی.",
        code: "CONTACT_NOT_EMAIL",
      }, { status: 400 });
    }

    let claimed = 0;
    try {
      const claim = await prisma.contactMessageReply.updateMany({
        where: { id: reply.id, messageId: id, status: { in: ["draft", "failed"] } },
        data: {
          status: "sending",
          attempts: { increment: 1 },
          sendRequestId: requestId,
          lastError: null,
          sentByAdminId: session.adminId,
          sentByEmail: session.email,
        },
      });
      claimed = claim.count;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        return json({ error: "این درخواست ارسال قبلاً ثبت شده است. صفحه را تازه کن." }, { status: 409 });
      }
      throw error;
    }
    if (!claimed) return json({ error: "وضعیت این پاسخ تغییر کرده است؛ صفحه را تازه کن." }, { status: 409 });

    let providerId: string | null = null;
    try {
      const sendResult = await sendContactReplyEmail({
        to,
        subject: reply.subject,
        body: reply.body,
        trackingId: reply.message.id,
        idempotencyKey: `contact-reply:${reply.id}:${requestId}`,
      });
      if (!sendResult.sent) {
        await prisma.contactMessageReply.update({
          where: { id: reply.id },
          data: { status: "failed", lastError: "email-not-configured" },
        });
        await writeAdminAudit(
          { actorAdminId: session.adminId, actorEmail: session.email },
          {
            actionType: "contact_message.reply.send.failed",
            targetEntity: "contact_messages",
            targetId: id,
            after: { replyId: reply.id },
            reason: "email-not-configured",
          },
        ).catch(() => undefined);
        return json({
          error: "سرویس ایمیل پیکربندی نشده است؛ پاسخ به‌صورت ارسال‌نشده ذخیره شد.",
          code: "EMAIL_NOT_CONFIGURED",
        }, { status: 503 });
      }
      providerId = sendResult.id;
    } catch (error) {
      const uncertain = error instanceof EmailDeliveryUncertainError;
      const reason = errorMessage(error);
      await prisma.contactMessageReply.update({
        where: { id: reply.id },
        data: { status: "failed", lastError: reason },
      });
      await writeAdminAudit(
        { actorAdminId: session.adminId, actorEmail: session.email },
        {
          actionType: "contact_message.reply.send.failed",
          targetEntity: "contact_messages",
          targetId: id,
          after: { replyId: reply.id, uncertain },
          reason,
        },
      ).catch(() => undefined);
      return json({
        error: uncertain
          ? "نتیجه ارسال ایمیل قطعی نیست. پیش از تلاش دوباره، وضعیت ایمیل را بررسی کن تا پیام تکراری ارسال نشود."
          : "ارسال ایمیل ناموفق بود. خطا ثبت شد و می‌توانی دوباره تلاش کنی.",
        code: uncertain ? "EMAIL_DELIVERY_UNCERTAIN" : "EMAIL_SEND_FAILED",
      }, { status: 502 });
    }

    const sentAt = new Date();
    const finalStatus = await prisma.$transaction(async (tx) => {
      await tx.contactMessageReply.update({
        where: { id: reply.id },
        data: { status: "sent", sentAt, lastError: null },
      });
      let nextMessageStatus = reply.message.status;
      if (reply.message.status !== "replied") {
        await tx.contactMessage.update({ where: { id }, data: { status: "replied" } });
        await tx.contactMessageStatusEvent.create({
          data: {
            messageId: id,
            fromStatus: reply.message.status,
            toStatus: "replied",
            note: "پاسخ ایمیلی ارسال شد",
            changedByAdminId: session.adminId,
            changedByEmail: session.email,
          },
        });
        nextMessageStatus = "replied";
      }
      await appendAdminAudit(
        tx,
        { actorAdminId: session.adminId, actorEmail: session.email },
        {
          actionType: "contact_message.reply.sent",
          targetEntity: "contact_messages",
          targetId: id,
          before: { status: reply.message.status },
          after: { status: nextMessageStatus, replyId: reply.id, providerId, recipient: to },
        },
      );
      return nextMessageStatus;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    return json({
      ok: true,
      message: "ایمیل پاسخ ارسال شد.",
      replyId: reply.id,
      sentAt: sentAt.toISOString(),
      status: finalStatus,
    });
  } catch (error) {
    console.error("[admin-inbox] send failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "ارسال پاسخ ناموفق بود." }, { status: 500 });
  }
}
