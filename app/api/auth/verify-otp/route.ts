import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifyOtp } from "@/lib/auth/otp";
import { validateOtpCode, validatePhone } from "@/lib/auth/phone";
import { findOrCreateUserByPhone } from "@/lib/auth/users";
import { createSession } from "@/lib/auth/session";
import { applyReferralOnSignup, REFERRAL_COOKIE } from "@/lib/auth/referrals";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const phoneResult = validatePhone(body.phone);
    if (!phoneResult.ok) {
      return NextResponse.json({ message: phoneResult.message }, { status: 400 });
    }

    const codeResult = validateOtpCode(body.code);
    if (!codeResult.ok) {
      return NextResponse.json({ message: codeResult.message }, { status: 400 });
    }

    const otpResult = await verifyOtp(phoneResult.phone, codeResult.code);
    if (!otpResult.ok) {
      return NextResponse.json({ message: otpResult.message }, { status: 400 });
    }

    const { user, isNewUser } = await findOrCreateUserByPhone(phoneResult.phone);

    // اگر کاربرِ جدید با لینکِ دعوت آمده، او را به دعوت‌کننده وصل کن و کوکی را پاک کن.
    if (isNewUser) {
      const store = await cookies();
      const ref = store.get(REFERRAL_COOKIE)?.value;
      if (ref) {
        await applyReferralOnSignup(user.id, ref);
        store.delete(REFERRAL_COOKIE);
      }
    }

    await createSession(user.id);

    const redirectTo = user.profileCompleted ? "/me" : "/complete-profile";

    return NextResponse.json({
      user: { id: user.id, phone: user.phone, profileCompleted: user.profileCompleted },
      isNewUser,
      next: user.profileCompleted ? "me" : "complete-profile",
      redirectTo,
      message: user.profileCompleted
        ? "ورود با موفقیت انجام شد."
        : "شماره تایید شد. حالا مشخصاتت را کامل کن.",
    });
  } catch {
    return NextResponse.json(
      { message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." },
      { status: 500 }
    );
  }
}
