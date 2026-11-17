import { NextResponse } from "next/server";
import crypto from "crypto";
import { Prisma, ReviewStatus } from "@prisma/client";
import { isAdminApprovedScheduledLaunch } from "@/lib/products/launch-review";
import { prisma } from "@/lib/db/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { validatePhone } from "@/lib/auth/phone";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { verifyOtp } from "@/lib/auth/otp";
import { deliverOtp } from "@/lib/auth/delivery";
import { issueOtpChallenge } from "@/lib/auth/otp-challenge";
import { OTP_POLICY } from "@/lib/auth/otp-policy";
import { createGuestReminderCancelToken, verifyGuestReminderCancelToken } from "@/lib/communications/launch-reminder-token";

export const dynamic = "force-dynamic";

function reminderOtpIdentity(launchKey: string, phone: string) {
  return `launch-reminder:${launchKey}:${phone}`;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ keys: [] });

  const rows = await prisma.launchReminder.findMany({
    where: {
      status: { in: ["active", "retry", "processing"] },
      OR: [
        { userId: user.id },
        ...(user.phone && user.phoneVerifiedAt ? [{ phone: user.phone }] : []),
      ],
    },
    select: { launchKey: true },
  });

  return NextResponse.json({ keys: Array.from(new Set(rows.map((row) => row.launchKey))) });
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
  const allowedUpcoming = product && (
    product.status === ReviewStatus.approved
    || product.status === ReviewStatus.published
    || isAdminApprovedScheduledLaunch(product.status, productMeta)
  );
  if (!allowedUpcoming || !launchAt || !Number.isFinite(launchAt.getTime()) || launchAt <= new Date()) {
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
    const identity = reminderOtpIdentity(launchKey, phone);
    if (action === "request") {
      const issued = await issueOtpChallenge({
        channel: "sms",
        destination: phone,
        challengeIdentifier: identity,
        exposeDevelopmentCode: false,
        deliver: (code) => deliverOtp("sms", phone, code),
      });
      if (!issued.ok) {
        if (issued.reason === "delivery-failed") {
          return NextResponse.json({ message: "ارسال پیامک تأیید انجام نشد؛ کمی بعد دوباره تلاش کن." }, { status: 503 });
        }
        if (issued.reason === "provider-circuit" || issued.reason === "delivery-uncertain") {
          return NextResponse.json(
            { message: "ارسال پیامک موقتاً در دسترس نیست؛ کمی بعد دوباره تلاش کن.", retryAfter: issued.retryAfter },
            { status: 503, headers: issued.retryAfter ? { "Retry-After": String(issued.retryAfter) } : undefined },
          );
        }
        return rateLimitResponse(issued.retryAfter ?? OTP_POLICY.resendCooldownSeconds, "برای ارسال دوباره کد کمی صبر کن.");
      }
      return NextResponse.json({ ok: true, requiresVerification: true, expiresIn: issued.expiresIn, resendAfter: issued.resendAfter, message: "کد تأیید برایت پیامک شد." });
    }
    if (action !== "verify") return NextResponse.json({ message: "عملیات تأیید معتبر نیست." }, { status: 400 });
    const code = String(body.code ?? "").replace(/\D/g, "").slice(0, 5);
    if (code.length !== 5) return NextResponse.json({ message: "کد تأیید پنج‌رقمی را وارد کن." }, { status: 400 });
    const verification = await verifyOtp(identity, code);
    if (!verification.ok) return NextResponse.json({ message: verification.message }, { status: 400 });
  }

  const duplicate = await prisma.launchReminder.findFirst({
    where: {
      launchKey,
      OR: user
        ? [
            { userId: user.id },
            ...(user.phone && user.phoneVerifiedAt ? [{ phone: user.phone }] : []),
          ]
        : [{ phone }],
    },
    select: { id: true },
  });
  if (duplicate) {
    return NextResponse.json({
      ok: true,
      alreadyRegistered: true,
      loggedIn: Boolean(user),
      cancelToken: user ? undefined : createGuestReminderCancelToken(duplicate.id),
      message: "این یادآوری قبلاً برایت فعال شده است.",
    });
  }

  const identity = user ? `user:${user.id}` : `phone:${phone}`;
  const id = `LR-${crypto.createHash("sha256").update(`${launchKey}:${identity}`).digest("hex").slice(0, 24).toUpperCase()}`;
  await prisma.launchReminder.upsert({
    where: { id },
    update: {
      launchKey,
      phone,
      userId: user?.id ?? null,
      status: "active",
      phoneVerifiedAt: phoneIsVerified ? user?.phoneVerifiedAt ?? new Date() : new Date(),
      attempts: 0,
      processingAt: null,
      lastAttemptAt: null,
      nextAttemptAt: null,
      deliveredAt: null,
      lastError: null,
      delivery: Prisma.DbNull,
    },
    create: {
      id,
      launchKey,
      phone,
      userId: user?.id ?? null,
      status: "active",
      phoneVerifiedAt: phoneIsVerified ? user?.phoneVerifiedAt ?? new Date() : new Date(),
    },
  });

  return NextResponse.json({
    ok: true,
    loggedIn: Boolean(user),
    cancelToken: user ? undefined : createGuestReminderCancelToken(id),
    message: user ? "یادآوری لانچ برای حساب تو فعال شد." : "شماره‌ات تأیید و یادآوری فعال شد؛ موقع لانچ خبرت می‌کنیم.",
  });
}

export async function DELETE(req: Request) {
  const limit = await consumeRateLimit({ namespace: "launch-reminder-delete", identifier: getClientIp(req), limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const user = await getCurrentUser();
  const url = new URL(req.url);
  const launchKey = String(url.searchParams.get("launchKey") ?? "").trim();
  if (!launchKey) return NextResponse.json({ message: "لانچ نامعتبر است." }, { status: 400 });

  if (user) {
    await prisma.launchReminder.deleteMany({
      where: {
        launchKey,
        OR: [
          { userId: user.id },
          ...(user.phone && user.phoneVerifiedAt ? [{ phone: user.phone }] : []),
        ],
      },
    });
  } else {
    const recordId = verifyGuestReminderCancelToken(String(url.searchParams.get("token") ?? ""));
    if (!recordId) return NextResponse.json({ message: "مجوز لغو یادآوری معتبر نیست." }, { status: 401 });
    const reminder = await prisma.launchReminder.findUnique({ where: { id: recordId } });
    if (!reminder || reminder.userId || reminder.launchKey !== launchKey) {
      return NextResponse.json({ message: "یادآوری پیدا نشد." }, { status: 404 });
    }
    await prisma.launchReminder.delete({ where: { id: reminder.id } });
  }
  return NextResponse.json({ ok: true });
}
