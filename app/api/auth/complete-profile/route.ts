import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { updateUserProfile, type UserRole } from "@/lib/auth/users";
import { rewardReferrer } from "@/lib/auth/referrals";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

const validRoles: UserRole[] = ["maker", "explorer", "both"];

function validateName(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "نام و نام خانوادگی را وارد کن.";
  if (value.trim().length < 3) return "نام را کمی کامل‌تر وارد کن.";
  if (/\d/.test(value)) return "نام نباید شامل عدد باشد.";
  return null;
}

function validateUsername(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string") return "نام کاربری معتبر نیست.";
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
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ message: "ابتدا با شماره موبایل یا ایمیل وارد شو." }, { status: 401 });
    }
    const limit = await consumeRateLimit({ namespace: "auth-complete-profile", identifier: userId, limit: 12, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

    const body = await request.json();

    const nameError = validateName(body.name);
    if (nameError) return NextResponse.json({ message: nameError }, { status: 400 });

    const usernameError = validateUsername(body.username);
    if (usernameError) return NextResponse.json({ message: usernameError }, { status: 400 });

    const roleError = validateRole(body.role);
    if (roleError) return NextResponse.json({ message: roleError }, { status: 400 });

    // وضعیتِ پیش از تکمیل را بخوان تا پاداشِ دعوت فقط یک‌بار (در اولین تکمیل) داده شود.
    const before = await prisma.user.findUnique({
      where: { id: userId },
      select: { profileCompleted: true, referredById: true },
    });

    // کدِ معرفِ واردشده در فرمِ ثبت‌نام را اعمال کن (اگر کاربر هنوز معرّفی نداشته باشد).
    // اولویت با کدِ قبلیِ گرفته‌شده از لینکِ دعوت (`?ref=`) است؛ کدِ نامعتبر خطا می‌دهد.
    let inviterId = before?.referredById ?? null;
    const formCode = typeof body.referralCode === "string" ? body.referralCode.trim().toUpperCase() : "";
    if (before && !before.profileCompleted && !inviterId && formCode) {
      const inviter = await prisma.user.findUnique({ where: { referralCode: formCode }, select: { id: true } });
      if (!inviter || inviter.id === userId) {
        return NextResponse.json({ message: "کد معرف معتبر نیست." }, { status: 400 });
      }
      await prisma.user.update({ where: { id: userId }, data: { referredById: inviter.id } });
      inviterId = inviter.id;
    }

    const user = await updateUserProfile(userId, {
      name: body.name.trim(),
      username: body.username?.trim(),
      role: body.role,
    });

    if (before && !before.profileCompleted && inviterId) {
      await rewardReferrer(inviterId, user.id, user.name);
    }

    return NextResponse.json({
      user: { id: user.id, phone: user.phone, profileCompleted: user.profileCompleted },
      redirectTo: "/me",
      message: "مشخصاتت با موفقیت ذخیره شد.",
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json(
        { message: "این نام کاربری قبلاً گرفته شده. یکی دیگر انتخاب کن." },
        { status: 409 }
      );
    }
    return NextResponse.json({ message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." }, { status: 500 });
  }
}
