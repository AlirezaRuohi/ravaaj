import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidEmailAddress } from "@/lib/validation/input-validation";
import crypto from "crypto";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  createNewsletterToken,
  hashNewsletterToken,
  newsletterUnsubscribeToken,
  sendNewsletterConfirmation,
  newsletterConfirmationExpiresAt,
} from "@/lib/communications/newsletter";
import { isNewsletterEmailEnabled } from "@/lib/config/email-features";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (!isNewsletterEmailEnabled()) {
    return NextResponse.json({ message: "خبرنامه ایمیلی هنوز فعال نشده است." }, { status: 503 });
  }
  const limit = await consumeRateLimit({
    namespace: "newsletter",
    identifier: getClientIp(req),
    limit: 8,
    windowSeconds: 60 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const bodyResult = await readBoundedJsonObject(req, 8 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!isValidEmailAddress(email)) {
    return NextResponse.json({ message: "ایمیل معتبر وارد کن." }, { status: 400 });
  }

  const existing = await prisma.newsletterSubscriber.findUnique({ where: { email } });
  if (existing?.status === "active") {
    return NextResponse.json({ ok: true, alreadySubscribed: true });
  }

  const id = existing?.id || `NL-${crypto.createHash("sha256").update(email).digest("hex").slice(0, 24).toUpperCase()}`;
  const confirmToken = createNewsletterToken();
  const unsubscribeToken = newsletterUnsubscribeToken(id);
  const confirmExpiresAt = new Date(newsletterConfirmationExpiresAt());

  await prisma.newsletterSubscriber.upsert({
    where: { id },
    update: {
      email,
      status: "pending",
      confirmTokenHash: hashNewsletterToken(confirmToken),
      confirmExpiresAt,
      unsubscribeTokenHash: hashNewsletterToken(unsubscribeToken),
      confirmedAt: null,
      unsubscribedAt: null,
    },
    create: {
      id,
      email,
      status: "pending",
      confirmTokenHash: hashNewsletterToken(confirmToken),
      confirmExpiresAt,
      unsubscribeTokenHash: hashNewsletterToken(unsubscribeToken),
    },
  });

  try {
    const result = await sendNewsletterConfirmation({ email, recordId: id, confirmToken, unsubscribeToken });
    if (!result.sent) {
      await prisma.newsletterSubscriber.update({ where: { id }, data: { status: "pending_delivery" } });
      return NextResponse.json({ message: "سرویس ارسال ایمیل خبرنامه هنوز تنظیم نشده است." }, { status: 503 });
    }
  } catch (error) {
    console.error("Newsletter confirmation failed", error);
    return NextResponse.json({ message: "ارسال ایمیل تایید انجام نشد؛ کمی بعد دوباره تلاش کن." }, { status: 503 });
  }

  return NextResponse.json({ ok: true, requiresConfirmation: true, message: "لینک تایید به ایمیلت ارسال شد." });
}
