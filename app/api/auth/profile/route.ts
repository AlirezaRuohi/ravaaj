import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { publicUser } from "@/lib/auth/user-payload";
import { isTrustedPersistedMediaUrl } from "@/lib/media/public-url";
import { validateUserOwnedMediaUrl } from "@/lib/admin/media-management";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { normalizeReadyAvatarId } from "@/lib/avatars";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  }
  const limit = await consumeRateLimit({ namespace: "profile-update", identifier: userId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    username?: string;
    email?: string;
    city?: string;
    bio?: string;
    avatar?: string;
  };

  const data: Prisma.UserUpdateInput = {};

  if (body.name !== undefined) {
    const name = String(body.name).trim();
    if (name.length < 3) return NextResponse.json({ message: "نام را کامل‌تر وارد کن." }, { status: 400 });
    if (/\d/.test(name)) return NextResponse.json({ message: "نام نباید شامل عدد باشد." }, { status: 400 });
    data.name = name;
  }

  if (body.username !== undefined) {
    const username = String(body.username).trim();
    if (username && !/^[a-zA-Z0-9_]{3,24}$/.test(username)) {
      return NextResponse.json({ message: "نام کاربری باید انگلیسی و ۳ تا ۲۴ کاراکتر باشد." }, { status: 400 });
    }
    data.username = username || null;
  }

  if (body.email !== undefined) {
    const current = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    const requestedEmail = String(body.email).trim().toLowerCase() || null;
    if (requestedEmail !== current?.email) {
      return NextResponse.json(
        { message: "تغییر ایمیل فقط با کد تأیید انجام می‌شود." },
        { status: 400 },
      );
    }
  }

  if (body.city !== undefined) data.city = String(body.city).trim() || null;
  if (body.bio !== undefined) data.bio = String(body.bio).slice(0, 400) || null;
  if (body.avatar !== undefined) {
    const avatar = String(body.avatar).trim().slice(0, 1200);
    if (!avatar) {
      data.avatar = null;
    } else {
      const readyAvatarId = normalizeReadyAvatarId(avatar);
      if (readyAvatarId) {
        data.avatar = readyAvatarId;
      } else {
        if (!isTrustedPersistedMediaUrl(avatar)) {
          return NextResponse.json(
            { message: "این آواتار قابل استفاده نیست. دوباره یکی از آواتارهای آماده را انتخاب کن یا تصویرت را بارگذاری کن." },
            { status: 400 },
          );
        }
        const owned = await validateUserOwnedMediaUrl({
          url: avatar,
          userId,
          usage: "avatar",
        });
        if (!owned) {
          return NextResponse.json(
            { message: "این تصویر به حساب تو تعلق ندارد. تصویر را دوباره از همین بخش بارگذاری کن." },
            { status: 403 },
          );
        }
        data.avatar = avatar;
      }
    }
  }

  try {
    const user = await prisma.user.update({ where: { id: userId }, data });
    return NextResponse.json({ ok: true, user: publicUser(user), message: "تغییرات ذخیره شد." });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      const target = error.meta?.target;
      const isEmail = Array.isArray(target) ? target.includes("email") : String(target ?? "").includes("email");
      return NextResponse.json(
        { message: isEmail ? "این ایمیل قبلاً برای حساب دیگری ثبت شده." : "این نام کاربری قبلاً گرفته شده." },
        { status: 409 },
      );
    }
    return NextResponse.json({ message: "ذخیره تغییرات ناموفق بود." }, { status: 500 });
  }
}
