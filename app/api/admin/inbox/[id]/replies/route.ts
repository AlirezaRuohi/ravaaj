import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const ID_PATTERN = /^[A-Za-z0-9_-]{1,128}$/;

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store", ...init?.headers } });
}

/**
 * Saves a reply draft. Drafts never send email; sending is a separate explicit
 * admin action under `/replies/[replyId]/send`.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return json({ error: "درخواست نامعتبر است." }, { status: 403 });
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, ["inbox.manage", "tickets.manage"])) {
    return json({ error: "ثبت پیش‌نویس پاسخ برای نقش تو مجاز نیست." }, { status: 403 });
  }

  const { id } = await params;
  if (!ID_PATTERN.test(id)) return json({ error: "شناسه پیام معتبر نیست." }, { status: 400 });

  const limited = await consumeRateLimit({
    namespace: "admin-inbox-draft",
    identifier: session.adminId,
    limit: 90,
    windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  const parsed = await readBoundedJsonObject(request, 16 * 1024);
  if (!parsed.ok) return json({ error: parsed.message }, { status: parsed.status });
  const subject = typeof parsed.value.subject === "string" ? parsed.value.subject.trim() : "";
  const body = typeof parsed.value.body === "string" ? parsed.value.body.trim() : "";
  const replyId = typeof parsed.value.replyId === "string" ? parsed.value.replyId.trim() : "";

  if (!isValidTextInput(subject, { min: 2, max: 160 })) {
    return json({ error: "موضوع پاسخ باید بین ۲ تا ۱۶۰ کاراکتر و بدون خط جدید باشد." }, { status: 400 });
  }
  if (!isValidTextInput(body, { min: 5, max: 8000, multiline: true })) {
    return json({ error: "متن پاسخ باید بین ۵ تا ۸۰۰۰ کاراکتر باشد." }, { status: 400 });
  }
  if (replyId && !ID_PATTERN.test(replyId)) return json({ error: "شناسه پیش‌نویس معتبر نیست." }, { status: 400 });

  try {
    const result = await prisma.$transaction(async (tx) => {
      const target = await tx.contactMessage.findUnique({ where: { id }, select: { id: true } });
      if (!target) return { ok: false as const, status: 404, error: "پیامی با این شناسه پیدا نشد." };

      if (replyId) {
        const existing = await tx.contactMessageReply.findFirst({
          where: { id: replyId, messageId: id },
          select: { id: true, status: true, subject: true },
        });
        if (!existing) return { ok: false as const, status: 404, error: "پیش‌نویس پیدا نشد." };
        if (existing.status === "sent") {
          return { ok: false as const, status: 409, error: "این پاسخ ارسال شده و قابل ویرایش نیست." };
        }
        if (existing.status === "sending") {
          return { ok: false as const, status: 409, error: "این پاسخ در حال ارسال است و قابل ویرایش نیست." };
        }
        const updated = await tx.contactMessageReply.update({
          where: { id: existing.id },
          data: { subject, body, status: "draft", lastError: null },
          select: { id: true, subject: true, body: true, status: true, updatedAt: true },
        });
        await appendAdminAudit(
          tx,
          { actorAdminId: session.adminId, actorEmail: session.email },
          {
            actionType: "contact_message.reply.draft.update",
            targetEntity: "contact_messages",
            targetId: id,
            after: { replyId: updated.id, subject },
          },
        );
        return { ok: true as const, reply: updated, created: false };
      }

      const created = await tx.contactMessageReply.create({
        data: {
          messageId: id,
          subject,
          body,
          status: "draft",
          createdByAdminId: session.adminId,
          createdByEmail: session.email,
        },
        select: { id: true, subject: true, body: true, status: true, updatedAt: true },
      });
      await appendAdminAudit(
        tx,
        { actorAdminId: session.adminId, actorEmail: session.email },
        {
          actionType: "contact_message.reply.draft.create",
          targetEntity: "contact_messages",
          targetId: id,
          after: { replyId: created.id, subject },
        },
      );
      return { ok: true as const, reply: created, created: true };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    if (!result.ok) return json({ error: result.error }, { status: result.status });
    return json({
      reply: { ...result.reply, updatedAt: result.reply.updatedAt.toISOString() },
      created: result.created,
      message: result.created ? "پیش‌نویس پاسخ ذخیره شد. هنوز ایمیلی ارسال نشده است." : "پیش‌نویس پاسخ به‌روزرسانی شد.",
    });
  } catch (error) {
    console.error("[admin-inbox] draft failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "ذخیره پیش‌نویس پاسخ ناموفق بود." }, { status: 500 });
  }
}
