import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { deleteOtp, verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode, validatePhone } from "@/lib/auth/phone";
import { AccountMergeConflictError, createMergeSupportTicket, linkVerifiedPhone } from "@/lib/auth/account-merge";
import { publicUser } from "@/lib/auth/user-payload";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { prisma } from "@/lib/db/prisma";
import { createAccountMergeIntent } from "@/lib/auth/account-merge-intent";

const otpIdentity = (userId: string, phone: string) => `account-phone:${userId}:${phone}`;

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const phoneResult = validatePhone(body.phone);
  if (!phoneResult.ok) return NextResponse.json({ message: phoneResult.message }, { status: 400 });
  const codeResult = validateOtpCode(body.code);
  if (!codeResult.ok) return NextResponse.json({ message: codeResult.message }, { status: 400 });

  const limit = await consumeRateLimit({ namespace: "phone-link-verify", identifier: `${getClientIp(request)}:${userId}`, limit: 12, windowSeconds: 15 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const identity = otpIdentity(userId, phoneResult.phone);
  const verification = await verifyOtp(identity, codeResult.code, { consume: false });
  if (!verification.ok) return NextResponse.json({ message: verification.message }, { status: 400 });

  try {
    const user = await linkVerifiedPhone(userId, phoneResult.phone);
    await deleteOtp(identity);
    return NextResponse.json({ ok: true, user: publicUser(user), message: "شماره موبایل تأیید و به حساب متصل شد." });
  } catch (error) {
    if (error instanceof AccountMergeConflictError) {
      if (error.message === "MERGE_CONSENT_REQUIRED") {
        const owner = await prisma.user.findUnique({ where: { phone: phoneResult.phone }, select: { id: true } });
        if (!owner || owner.id === userId) return NextResponse.json({ message: "وضعیت حساب تغییر کرده است. دوباره تلاش کن." }, { status: 409 });
        const mergeIntentToken = await createAccountMergeIntent({
          sourceUserId: owner.id, targetUserId: userId, sourceChannel: "sms", sourceIdentifier: phoneResult.phone,
        });
        await deleteOtp(identity);
        return NextResponse.json({
          message: "اتصال این شماره به ادغام دو حساب نیاز دارد. بدون موافقت تو هیچ ادغامی انجام نمی‌شود.",
          errorCode: "ACCOUNT_MERGE_CONSENT_REQUIRED",
          requiresMergeConsent: true,
          mergeIntentToken,
        }, { status: 409 });
      }
      if (error.message === "MERGE_SUPPORT_REQUIRED") {
        const owner = await prisma.user.findUnique({ where: { phone: phoneResult.phone }, select: { id: true } });
        const ticket = owner
          ? await createMergeSupportTicket({ targetUserId: userId, sourceUserId: owner.id, identity: phoneResult.phone })
          : null;
        return NextResponse.json({
          message: "هر دو حساب پروفایل سازنده دارند؛ درخواست بررسی پشتیبانی ساخته شد.",
          requiresSupport: true,
          ticketId: ticket?.id,
        }, { status: 409 });
      }
      return NextResponse.json({ message: error.message, requiresSupport: true }, { status: 409 });
    }
    console.error("Phone account linking failed", error);
    return NextResponse.json({ message: "اتصال شماره موبایل انجام نشد." }, { status: 500 });
  }
}
