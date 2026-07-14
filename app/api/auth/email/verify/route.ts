import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode } from "@/lib/auth/phone";
import {
  AccountMergeConflictError,
  createMergeSupportTicket,
  linkVerifiedEmail,
} from "@/lib/auth/account-merge";
import { prisma } from "@/lib/db/prisma";
import { isAccountEmailVerificationEnabled } from "@/lib/config/email-features";
import { publicUser } from "@/lib/auth/user-payload";
import {
  consumeRateLimit,
  getClientIp,
  rateLimitResponse,
} from "@/lib/security/rate-limit";

const normalizeEmail = (value: unknown) =>
  String(value ?? "")
    .trim()
    .toLowerCase();
const isEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const otpIdentity = (userId: string, email: string) =>
  `account-email:${userId}:${email}`;

export async function POST(request: Request) {
  if (!isAccountEmailVerificationEnabled()) return NextResponse.json({ message: "سرویس ارسال ایمیل هنوز تنظیم نشده است. RESEND_API_KEY و EMAIL_OTP_FROM را در محیط Production ثبت کن." }, { status: 503 });
  const userId = await getSessionUserId();
  if (!userId)
    return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email);
  if (!isEmail(email))
    return NextResponse.json({ message: "ایمیل معتبر نیست." }, { status: 400 });
  const code = validateOtpCode(body.code);
  if (!code.ok)
    return NextResponse.json({ message: code.message }, { status: 400 });

  const limit = await consumeRateLimit({
    namespace: "email-link-verify",
    identifier: `${getClientIp(request)}:${userId}`,
    limit: 12,
    windowSeconds: 15 * 60,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const verification = await verifyOtp(otpIdentity(userId, email), code.code);
  if (!verification.ok)
    return NextResponse.json(
      { message: verification.message },
      { status: 400 },
    );

  try {
    const user = await linkVerifiedEmail(userId, email);
    return NextResponse.json({
      ok: true,
      user: publicUser(user),
      message: "ایمیل تأیید و به حساب متصل شد.",
    });
  } catch (error) {
    if (error instanceof AccountMergeConflictError) {
      if (error.message === "MERGE_SUPPORT_REQUIRED") {
        const owner = await prisma.user.findUnique({ where: { email }, select: { id: true } });
        const ticket = owner
          ? await createMergeSupportTicket({ targetUserId: userId, sourceUserId: owner.id, identity: email })
          : null;
        return NextResponse.json(
          {
            message: "هر دو حساب پروفایل سازنده دارند؛ درخواست بررسی پشتیبانی ساخته شد.",
            requiresSupport: true,
            ticketId: ticket?.id,
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { message: error.message, requiresSupport: true },
        { status: 409 },
      );
    }
    console.error("Email account linking failed", error);
    return NextResponse.json(
      { message: "اتصال ایمیل انجام نشد." },
      { status: 500 },
    );
  }
}
