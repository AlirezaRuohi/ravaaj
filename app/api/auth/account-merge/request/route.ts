import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { prisma } from "@/lib/db/prisma";
import { canExposeDevelopmentOtp, deliverAccountMergeApprovalCode } from "@/lib/auth/delivery";
import { issueOtpChallenge } from "@/lib/auth/otp-challenge";
import {
  currentAccountChallengeIdentity, maskMergeContact,
  readAccountMergeIntent, targetMergeContact,
} from "@/lib/auth/account-merge-intent";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const currentUserId = await getSessionUserId();
  if (!currentUserId) return NextResponse.json({ message: "برای ادامه دوباره وارد حساب شو." }, { status: 401 });
  const bodyResult = await readBoundedJsonObject(request, 8 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const token = bodyResult.value.mergeIntentToken;
  const intent = await readAccountMergeIntent(token, currentUserId);
  if (!intent || typeof token !== "string") {
    return NextResponse.json({ message: "درخواست ادغام منقضی یا نامعتبر است. فرایند را از ابتدا شروع کن." }, { status: 409 });
  }

  const owner = await prisma.user.findUnique({
    where: intent.sourceChannel === "email" ? { email: intent.sourceIdentifier } : { phone: intent.sourceIdentifier },
    select: { id: true, status: true, mergedIntoUserId: true },
  });
  if (!owner || owner.id !== intent.sourceUserId || owner.status !== "active" || owner.mergedIntoUserId) {
    return NextResponse.json({ message: "مالکیت حساب قبلی تغییر کرده است. فرایند را از ابتدا شروع کن." }, { status: 409 });
  }

  const destination = await targetMergeContact(currentUserId);
  if (!destination) {
    return NextResponse.json({
      message: "حساب فعلی هنوز راه ارتباطی تأییدشده ندارد. برای ادغام حساب‌ها با پشتیبانی تماس بگیر.",
      requiresSupport: true,
      errorCode: "ACCOUNT_MERGE_TARGET_CONTACT_REQUIRED",
    }, { status: 409 });
  }

  const limit = await consumeRateLimit({
    namespace: "account-merge-current-request",
    identifier: `${getClientIp(request)}:${currentUserId}`,
    limit: 5, windowSeconds: 15 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const identifier = currentAccountChallengeIdentity(token, intent, destination.channel, destination.identifier);
  const exposeDevCode = canExposeDevelopmentOtp();
  const issued = await issueOtpChallenge({
    channel: destination.channel,
    destination: destination.identifier,
    challengeIdentifier: identifier,
    exposeDevelopmentCode: exposeDevCode,
    deliver: (code, expiresIn) => deliverAccountMergeApprovalCode(destination.channel, destination.identifier, code, expiresIn),
  });
  if (!issued.ok) {
    return NextResponse.json({
      message: "ارسال کد تأیید حساب فعلی انجام نشد. بعداً دوباره تلاش کن.",
      retryAfter: issued.retryAfter,
    }, { status: 429 });
  }
  return NextResponse.json({
    ok: true,
    targetChannel: destination.channel,
    maskedTarget: maskMergeContact(destination.channel, destination.identifier),
    expiresIn: issued.expiresIn,
    resendAfter: issued.resendAfter,
    ...(exposeDevCode ? { devCode: issued.code } : {}),
    message: "برای امنیت حساب، کد تأیید جدیدی به راه ارتباطی حساب فعلی ارسال شد.",
  }, { headers: { "Cache-Control": "private, no-store" } });
}
