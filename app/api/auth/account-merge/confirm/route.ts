import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { validateOtpCode } from "@/lib/auth/phone";
import { deleteOtp, verifyOtp } from "@/lib/auth/otp";
import { prisma } from "@/lib/db/prisma";
import { AccountMergeConflictError, createMergeSupportTicket, mergeUserAccounts } from "@/lib/auth/account-merge";
import { publicUser } from "@/lib/auth/user-payload";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  authorizeAccountMergeIntent, currentAccountChallengeIdentity,
  deleteAccountMergeIntent, readAccountMergeIntent, targetMergeContact,
} from "@/lib/auth/account-merge-intent";

export async function POST(request: Request) {
  const currentUserId = await getSessionUserId();
  if (!currentUserId) return NextResponse.json({ message: "برای ادامه دوباره وارد حساب شو." }, { status: 401 });
  const bodyResult = await readBoundedJsonObject(request, 8 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const token = bodyResult.value.mergeIntentToken;
  const code = validateOtpCode(bodyResult.value.currentAccountCode);
  if (!code.ok) return NextResponse.json({ message: "کد تأیید حساب فعلی را کامل وارد کن." }, { status: 400 });
  const intent = await readAccountMergeIntent(token, currentUserId);
  if (!intent || typeof token !== "string") return NextResponse.json({
    message: "درخواست ادغام منقضی شده است. دوباره فرایند را شروع کن.",
  }, { status: 409 });

  const limit = await consumeRateLimit({
    namespace: "account-merge-current-verify",
    identifier: `${getClientIp(request)}:${currentUserId}`,
    limit: 10, windowSeconds: 15 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const destination = await targetMergeContact(currentUserId);
  if (!destination) return NextResponse.json({
    message: "برای تأیید مالکیت حساب فعلی راه ارتباطی معتبری پیدا نشد. با پشتیبانی تماس بگیر.",
    requiresSupport: true,
  }, { status: 409 });
  const otpIdentity = currentAccountChallengeIdentity(token, intent, destination.channel, destination.identifier);
  const checked = await verifyOtp(otpIdentity, code.code, { consume: false });
  if (!checked.ok) return NextResponse.json({ message: "کد تأیید حساب فعلی نامعتبر یا منقضی شده است." }, { status: 400 });

  const owner = await prisma.user.findUnique({
    where: intent.sourceChannel === "email" ? { email: intent.sourceIdentifier } : { phone: intent.sourceIdentifier },
    select: { id: true, status: true, mergedIntoUserId: true },
  });
  if (!owner || owner.id !== intent.sourceUserId || owner.status !== "active" || owner.mergedIntoUserId) {
    return NextResponse.json({ message: "مالکیت راه ارتباطی قبلی تغییر کرده است. دوباره شروع کن." }, { status: 409 });
  }

  const authorized = await authorizeAccountMergeIntent(token, currentUserId, destination.channel, destination.identifier);
  if (!authorized) return NextResponse.json({ message: "اعتبار درخواست ادغام تمام شده است." }, { status: 409 });

  try {
    const user = await mergeUserAccounts({
      sourceUserId: intent.sourceUserId,
      targetUserId: currentUserId,
      ...(intent.sourceChannel === "email" ? { verifiedEmail: intent.sourceIdentifier } : { verifiedPhone: intent.sourceIdentifier }),
      consent: { confirmed: true, expectedSourceUserId: intent.sourceUserId },
      mergeIntentToken: token,
    });
    await Promise.allSettled([deleteOtp(otpIdentity), deleteAccountMergeIntent(token)]);
    return NextResponse.json({ ok: true, user: publicUser(user), message: "حساب‌ها پس از تأیید مالکیت هر دو حساب ادغام شدند." });
  } catch (error) {
    if (error instanceof AccountMergeConflictError) {
      const requiresSupport = error.message === "MERGE_SUPPORT_REQUIRED";
      const ticket = requiresSupport
        ? await createMergeSupportTicket({
          sourceUserId: intent.sourceUserId, targetUserId: currentUserId, identity: intent.sourceIdentifier,
        }).catch(() => null)
        : null;
      return NextResponse.json({
        message: requiresSupport
          ? "برای حفظ محصولات و اطلاعات هر دو حساب، ادغام باید توسط پشتیبانی بررسی شود."
          : "امکان ادغام حساب‌ها وجود ندارد. هیچ حسابی غیرفعال نشد.",
        requiresSupport,
        ticketId: ticket?.id,
        errorCode: "ACCOUNT_MERGE_REJECTED",
      }, { status: 409 });
    }
    console.error("[account-merge:confirm] failed", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ message: "ادغام انجام نشد. وضعیت حساب را بررسی کن و در صورت نیاز با پشتیبانی تماس بگیر." }, { status: 503 });
  }
}
