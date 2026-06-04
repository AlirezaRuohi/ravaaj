import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  findOrCreateUserByPhone,
  verifyOtpForPhone,
} from "@/lib/auth/mock-auth-store";
import { validateOtpCode, validatePhone } from "@/lib/auth/phone";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const phoneResult = validatePhone(body.phone);
    if (!phoneResult.ok) {
      return NextResponse.json(
        {
          message: phoneResult.message,
        },
        { status: 400 }
      );
    }

    const codeResult = validateOtpCode(body.code);
    if (!codeResult.ok) {
      return NextResponse.json(
        {
          message: codeResult.message,
        },
        { status: 400 }
      );
    }

    const otpResult = verifyOtpForPhone(phoneResult.phone, codeResult.code);

    if (!otpResult.ok) {
      return NextResponse.json(
        {
          message: otpResult.message,
        },
        { status: 400 }
      );
    }

    const { user, isNewUser } = findOrCreateUserByPhone(phoneResult.phone);

    const cookieStore = await cookies();
    cookieStore.set("ravaj_demo_phone", user.phone, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    const redirectTo = user.profileCompleted ? "/dashboard" : "/complete-profile";

    return NextResponse.json({
      user,
      isNewUser,
      next: user.profileCompleted ? "dashboard" : "complete-profile",
      redirectTo,
      message: user.profileCompleted
        ? "ورود با موفقیت انجام شد."
        : "شماره تایید شد. حالا مشخصاتت را کامل کن.",
    });
  } catch {
    return NextResponse.json(
      {
        message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن.",
      },
      { status: 500 }
    );
  }
}
