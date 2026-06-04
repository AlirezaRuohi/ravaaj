import { NextResponse } from "next/server";
import crypto from "crypto";
import { createOtpForPhone } from "@/lib/auth/mock-auth-store";
import { validatePhone } from "@/lib/auth/phone";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const result = validatePhone(body.phone);

    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          message: result.message,
        },
        { status: 400 }
      );
    }

    const { code, expiresIn } = createOtpForPhone(result.phone);

    console.log("RAVAJ OTP CODE:", {
      phone: result.phone,
      code,
    });

    return NextResponse.json({
      ok: true,
      requestId: crypto.randomUUID(),
      expiresIn,
      devCode: code,
      message: "کد تایید ارسال شد.",
    });
  } catch {
    return NextResponse.json(
      {
        ok: false,
        message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن.",
      },
      { status: 500 }
    );
  }
}
