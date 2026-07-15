import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  DEFAULT_ACCOUNT_PREFERENCES,
  mergeAccountPreferences,
  normalizeAccountPreferences,
} from "@/lib/account/preferences";

export const dynamic = "force-dynamic";

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(data, { ...init, headers });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson({
      settings: DEFAULT_ACCOUNT_PREFERENCES,
      loggedIn: false,
      capabilities: { verifiedEmail: false, verifiedPhone: false },
    });
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      notificationSettings: true,
      emailVerifiedAt: true,
      phoneVerifiedAt: true,
    },
  });

  return privateJson({
    settings: normalizeAccountPreferences(user?.notificationSettings),
    loggedIn: true,
    capabilities: {
      verifiedEmail: Boolean(user?.emailVerifiedAt),
      verifiedPhone: Boolean(user?.phoneVerifiedAt),
    },
  });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson(
      { ok: false, title: "نیاز به ورود", message: "برای تغییر تنظیمات ابتدا وارد حساب شو." },
      { status: 401 },
    );
  }

  const limited = await authenticatedWriteRateLimit("notification-settings", userId, { limit: 30 });
  if (limited) return limited;

  const body = await request.json().catch(() => ({}));
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      notificationSettings: true,
      emailVerifiedAt: true,
      phoneVerifiedAt: true,
    },
  });
  if (!user) {
    return privateJson(
      { ok: false, title: "حساب پیدا نشد", message: "دوباره وارد حساب شو و تلاش کن." },
      { status: 404 },
    );
  }

  const next = mergeAccountPreferences(user.notificationSettings, body);

  if (next.emailAlerts && !user.emailVerifiedAt) {
    return privateJson(
      {
        ok: false,
        code: "VERIFIED_EMAIL_REQUIRED",
        title: "ابتدا ایمیلت را تأیید کن",
        message: "هشدار ایمیلی فقط به ایمیل تأییدشده ارسال می‌شود.",
      },
      { status: 409 },
    );
  }

  // این کلید برای داده‌های قدیمی حفظ شده است. تا وقتی مرحله دوم ورود در تمام
  // ورودی‌های سایت فعال نشده، API اجازه روشن‌کردن نمایشی آن را نمی‌دهد.
  if (next.twoFactor && !normalizeAccountPreferences(user.notificationSettings).twoFactor) {
    return privateJson(
      {
        ok: false,
        code: "TWO_FACTOR_NOT_AVAILABLE",
        title: "ورود دومرحله‌ای هنوز آماده نیست",
        message: "این گزینه بعد از تکمیل جریان ورود دومرحله‌ای فعال می‌شود.",
      },
      { status: 409 },
    );
  }

  try {
    await prisma.user.update({
      where: { id: userId },
      data: { notificationSettings: next as Prisma.InputJsonValue },
    });
    return privateJson({
      ok: true,
      settings: next,
      message: "تنظیمات ذخیره شد.",
    });
  } catch (error) {
    console.error("Account preference update failed", {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return privateJson(
      {
        ok: false,
        title: "ذخیره انجام نشد",
        message: "تنظیمات ذخیره نشد. چند لحظه بعد دوباره تلاش کن.",
      },
      { status: 500 },
    );
  }
}
