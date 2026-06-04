import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { updateUserProfile, type UserRole } from "@/lib/auth/mock-auth-store";

const validRoles: UserRole[] = ["maker", "explorer", "both"];

function validateName(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return "نام و نام خانوادگی را وارد کن.";
  }

  if (value.trim().length < 3) {
    return "نام را کمی کامل‌تر وارد کن.";
  }

  if (/\d/.test(value)) {
    return "نام نباید شامل عدد باشد.";
  }

  return null;
}

function validateUsername(value: unknown) {
  if (value === undefined || value === null || value === "") return null;

  if (typeof value !== "string") {
    return "نام کاربری معتبر نیست.";
  }

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(value)) {
    return "نام کاربری باید انگلیسی باشد و فقط شامل حروف، عدد یا _ باشد.";
  }

  return null;
}

function validateRole(value: unknown) {
  if (typeof value !== "string" || !validRoles.includes(value as UserRole)) {
    return "نقش خودت را انتخاب کن.";
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const phone = cookieStore.get("ravaj_demo_phone")?.value;

    if (!phone) {
      return NextResponse.json(
        {
          message: "ابتدا با شماره موبایل وارد شو.",
        },
        { status: 401 }
      );
    }

    const body = await request.json();

    const nameError = validateName(body.name);
    if (nameError) {
      return NextResponse.json(
        {
          message: nameError,
        },
        { status: 400 }
      );
    }

    const usernameError = validateUsername(body.username);
    if (usernameError) {
      return NextResponse.json(
        {
          message: usernameError,
        },
        { status: 400 }
      );
    }

    const roleError = validateRole(body.role);
    if (roleError) {
      return NextResponse.json(
        {
          message: roleError,
        },
        { status: 400 }
      );
    }

    const user = updateUserProfile(phone, {
      name: body.name.trim(),
      username: body.username?.trim(),
      role: body.role,
    });

    if (!user) {
      return NextResponse.json(
        {
          message: "کاربر پیدا نشد. لطفاً دوباره وارد شو.",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      user,
      redirectTo: "/dashboard",
      message: "مشخصاتت با موفقیت ذخیره شد.",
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
