import { NextResponse } from "next/server";
import crypto from "crypto";
import { ReviewStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { validatePhone } from "@/lib/auth/phone";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { createOtp, deleteOtp, verifyOtp } from "@/lib/auth/otp";
import { deliverOtp } from "@/lib/auth/delivery";
import { createGuestReminderCancelToken, verifyGuestReminderCancelToken } from "@/lib/communications/launch-reminder-token";

export const dynamic = "force-dynamic";

function reminderOtpIdentity(launchKey: string, phone: string) {
  return `launch-reminder:${launchKey}:${phone}`;
}

// لانچ‌هایی که کاربرِ لاگین‌شده یادآوری‌شان را فعال کرده — برای بازگرداندن وضعیت پس از رفرش.
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ keys: [] });

  const rows = await prisma.adminRecord.findMany({
    where: {
      entity: "launchReminders",
      OR: [
        { data: { path: ["userId"], equals: user.id } },
        ...(user.phone && user.phoneVerifiedAt ? [{ data: { path: ["phone"], equals: user.phone } }] : []),
      ],
    },
    select: { data: true },
  });
  const keys = rows
    .map((r) => ((r.data ?? {}) as { launchKey?: string }).launchKey)
    .filter((k): k is string => Boolean(k));

  return NextResponse.json({ keys: Array.from(new Set(keys)) });
}

export async function POST(req: Request) {
  const limit = await consumeRateLimit({
    namespace: "launch-reminder",
    identifier: getClientIp(req),
    limit: 10,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const body = (await req.json().catch(() => ({}))) as { action?: string; launchKey?: string; phone?: string; code?: string };
  const launchKey = String(body.launchKey ?? "").slice(0, 160).trim();
  if (!launchKey) {
    return NextResponse.json({ message: "لانچ نامعتبر است." }, { status: 400 });
  }

  const product = await prisma.product.findUnique({
    where: { slug: launchKey },
    select: { status: true, metadata: true },
  });
  const productMeta = product?.metadata && typeof product.metadata === "object" && !Array.isArray(product.metadata)
    ? product.metadata as Record<string, unknown>
    : {};
  const launchAt = typeof productMeta.launchAt === "string" ? new Date(productMeta.launchAt) : null;
  if (!product || (product.status !== ReviewStatus.approved && product.status !== ReviewStatus.published) || !launchAt || !Number.isFinite(launchAt.getTime()) || launchAt <= new Date()) {
    return NextResponse.json({ message: "این رونمایی عمومی یا قابل یادآوری نیست." }, { status: 404 });
  }

  const user = await getCurrentUser();
  let phone = user?.phone ?? "";

  if (!user || !phone) {
    const result = validatePhone(body.phone);
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: 400 });
    }
    phone = result.phone;
  }

  const phoneIsVerified = Boolean(user?.phone === phone && user.phoneVerifiedAt);
  const action = String(body.action ?? "request");
  if (!phoneIsVerified) {
    const phoneLimit = await consumeRateLimit({ namespace: "launch-reminder-phone", identifier: phone, limit: 4, windowSeconds: 15 * 60 });
    if (!phoneLimit.allowed) return rateLimitResponse(phoneLimit.retryAfter);
    const identity = reminderOtpIdentity(launchKey, phone);
    if (action === "request") {
      const { code, expiresIn } = await createOtp(identity);
      try {
        await deliverOtp("sms", phone, code);
      } catch (error) {
        await deleteOtp(identity);
        console.error("Launch reminder OTP delivery failed", error instanceof Error ? error.message : "unknown");
        return NextResponse.json({ message: "ارسال پیامک تأیید انجام نشد؛ کمی بعد دوباره تلاش کن." }, { status: 503 });
      }
      return NextResponse.json({ ok: true, requiresVerification: true, expiresIn, message: "کد تأیید برایت پیامک شد." });
    }
    if (action !== "verify") return NextResponse.json({ message: "عملیات تأیید معتبر نیست." }, { status: 400 });
    const code = String(body.code ?? "").replace(/\D/g, "").slice(0, 5);
    if (code.length !== 5) return NextResponse.json({ message: "کد تأیید پنج‌رقمی را وارد کن." }, { status: 400 });
    const verification = await verifyOtp(identity, code);
    if (!verification.ok) return NextResponse.json({ message: verification.message }, { status: 400 });
  }

  const duplicate = await prisma.adminRecord.findFirst({
    where: {
      entity: "launchReminders",
      AND: [
        { data: { path: ["launchKey"], equals: launchKey } },
        user
          ? { OR: [
              { data: { path: ["userId"], equals: user.id } },
              ...(user.phone && user.phoneVerifiedAt ? [{ data: { path: ["phone"], equals: user.phone } }] : []),
            ] }
          : { data: { path: ["phone"], equals: phone } },
      ],
    },
    select: { id: true, recordId: true },
  });
  if (duplicate) {
    return NextResponse.json({ ok: true, alreadyRegistered: true, loggedIn: Boolean(user), cancelToken: user ? undefined : createGuestReminderCancelToken(duplicate.recordId), message: "این یادآوری قبلاً برایت فعال شده است." });
  }

  const identity = user ? `user:${user.id}` : `phone:${phone}`;
  const id = `LR-${crypto.createHash("sha256").update(`${launchKey}:${identity}`).digest("hex").slice(0, 24).toUpperCase()}`;
  const data = {
    id,
    title: `یادآوری لانچ ${launchKey}`,
    launchKey,
    phone,
    phoneVerifiedAt: phoneIsVerified ? user?.phoneVerifiedAt?.toISOString() ?? new Date().toISOString() : new Date().toISOString(),
    userId: user?.id ?? null,
    status: "active",
    createdAt: new Date().toISOString(),
  };
  await prisma.adminRecord.upsert({
    where: { entity_recordId: { entity: "launchReminders", recordId: id } },
    update: { status: "active", data },
    create: {
      entity: "launchReminders",
      recordId: id,
      status: "active",
      data,
    },
  });

  return NextResponse.json({
    ok: true,
    loggedIn: Boolean(user),
    cancelToken: user ? undefined : createGuestReminderCancelToken(id),
    message: user ? "یادآوری لانچ برای حساب تو فعال شد." : "شماره‌ات تأیید و یادآوری فعال شد؛ موقع لانچ خبرت می‌کنیم.",
  });
}

// حذف یادآوری لانچ کاربر (از داشبورد)
export async function DELETE(req: Request) {
  const limit = await consumeRateLimit({ namespace: "launch-reminder-delete", identifier: getClientIp(req), limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const user = await getCurrentUser();
  const url = new URL(req.url);
  const launchKey = String(url.searchParams.get("launchKey") ?? "").trim();
  if (!launchKey) return NextResponse.json({ message: "لانچ نامعتبر است." }, { status: 400 });

  if (user) {
    await prisma.adminRecord.deleteMany({
      where: {
        entity: "launchReminders",
        AND: [
          { OR: [
              { data: { path: ["userId"], equals: user.id } },
              ...(user.phone && user.phoneVerifiedAt ? [{ data: { path: ["phone"], equals: user.phone } }] : []),
            ] },
          { data: { path: ["launchKey"], equals: launchKey } },
        ],
      },
    });
  } else {
    const recordId = verifyGuestReminderCancelToken(String(url.searchParams.get("token") ?? ""));
    if (!recordId) return NextResponse.json({ message: "مجوز لغو یادآوری معتبر نیست." }, { status: 401 });
    const reminder = await prisma.adminRecord.findUnique({ where: { entity_recordId: { entity: "launchReminders", recordId } } });
    const data = reminder?.data && typeof reminder.data === "object" && !Array.isArray(reminder.data) ? reminder.data as Record<string, unknown> : {};
    if (!reminder || data.userId || data.launchKey !== launchKey) return NextResponse.json({ message: "یادآوری پیدا نشد." }, { status: 404 });
    await prisma.adminRecord.delete({ where: { id: reminder.id } });
  }
  return NextResponse.json({ ok: true });
}
