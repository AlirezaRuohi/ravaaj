import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit } from "@/lib/admin/audit-service";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
const PERMISSION = "communications.send_single";

function json(body: unknown, init?: ResponseInit) {
  return NextResponse.json(body, { ...init, headers: { "Cache-Control": "private, no-store", ...init?.headers } });
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, PERMISSION)) return json({ error: "دسترسی ارسال پیام اختصاصی را نداری." }, { status: 403 });
  const limited = await consumeRateLimit({ namespace: "admin-direct-message-search", identifier: session.adminId, limit: 60, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (q.length < 3 || q.length > 100) return json({ users: [] });
  const users = await prisma.user.findMany({
    where: {
      status: "active",
      mergedIntoUserId: null,
      OR: [
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { username: { contains: q, mode: "insensitive" } },
      ],
    },
    select: { id: true, name: true, username: true, email: true },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  return json({ users });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, PERMISSION)) return json({ error: "دسترسی ارسال پیام اختصاصی را نداری." }, { status: 403 });
  const limited = await consumeRateLimit({ namespace: "admin-direct-message-send", identifier: session.adminId, limit: 30, windowSeconds: 3600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const parsed = await readBoundedJsonObject(request, 8 * 1024);
  if (!parsed.ok) return json({ error: parsed.message }, { status: parsed.status });
  const { userId, title, body, requestId } = parsed.value;
  if (typeof userId !== "string" || !/^[a-z0-9]{10,40}$/i.test(userId)) return json({ error: "کاربر معتبری انتخاب نشده است." }, { status: 400 });
  if (typeof title !== "string" || title.trim().length < 3 || title.trim().length > 120 ||
      typeof body !== "string" || body.trim().length < 3 || body.trim().length > 1500) {
    return json({ error: "عنوان (۳ تا ۱۲۰) و متن (۳ تا ۱۵۰۰ کاراکتر) لازم است." }, { status: 400 });
  }
  if (typeof requestId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(requestId)) {
    return json({ error: "شناسه درخواست معتبر نیست." }, { status: 400 });
  }
  const dedupeKey = `admin-direct:${requestId}`;
  const existing = await prisma.notification.findUnique({ where: { dedupeKey }, select: { id: true, userId: true } });
  if (existing) return existing.userId === userId ? json({ ok: true, id: existing.id, duplicate: true }) : json({ error: "درخواست تکراری است." }, { status: 409 });
  const target = await prisma.user.findFirst({
    where: { id: userId, status: "active", mergedIntoUserId: null },
    select: { id: true },
  });
  if (!target) return json({ error: "کاربر فعال پیدا نشد." }, { status: 404 });
  try {
    const row = await prisma.$transaction(async (tx) => {
      const message = await tx.notification.create({
        data: {
          userId: target.id,
          type: "admin_message",
          actorName: "مدیریت رواج",
          title: title.trim(),
          body: body.trim(),
          targetHref: "/me?view=notifications",
          dedupeKey,
        },
      });
      await appendAdminAudit(
        tx,
        { actorAdminId: session.adminId, actorEmail: session.email },
        { actionType: "user.message.send", targetEntity: "users", targetId: target.id, after: { notificationId: message.id, title: message.title } },
      );
      return message;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    return json({ ok: true, id: row.id, message: "پیام به اعلان‌های کاربر اضافه شد." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return json({ error: "این پیام قبلاً ثبت شده است. فهرست اعلان‌ها را بررسی کن." }, { status: 409 });
    }
    console.error("[direct-message] delivery failed", error instanceof Error ? error.message : "unknown");
    return json({ error: "ثبت پیام انجام نشد." }, { status: 500 });
  }
}
