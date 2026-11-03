import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode, validatePhone } from "@/lib/auth/phone";
import { AccountMergeConflictError, linkVerifiedPhone } from "@/lib/auth/account-merge";
import { accountContactConflictPayload, isAccountContactUniqueError } from "@/lib/auth/account-contact-conflict";
import { publicUser } from "@/lib/auth/user-payload";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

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

  const verification = await verifyOtp(otpIdentity(userId, phoneResult.phone), codeResult.code);
  if (!verification.ok) return NextResponse.json({ message: verification.message }, { status: 400 });

  try {
    const user = await linkVerifiedPhone(userId, phoneResult.phone);
    return NextResponse.json({ ok: true, user: publicUser(user), message: "شماره موبایل تأیید و به حساب متصل شد." });
  } catch (error) {
    if (error instanceof AccountMergeConflictError || isAccountContactUniqueError(error)) {
      return NextResponse.json(accountContactConflictPayload("phone"), { status: 409 });
    }
    console.error("Phone account linking failed", error);
    return NextResponse.json({ message: "اتصال شماره موبایل انجام نشد." }, { status: 500 });
  }
}
