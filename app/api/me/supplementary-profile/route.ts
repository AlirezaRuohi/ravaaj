import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { parseOnboarding } from "@/lib/onboarding/answers";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

function json(data: object, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "برای دیدن پاسخ‌های فرم آشنایی وارد حساب شوید." }, 401);
  try {
    const profile = await prisma.userSupplementaryProfile.findUnique({
      where: { userId },
      select: { answers: true, step: true, completedAt: true },
    });
    return json(profile
      ? { answers: profile.answers, step: profile.step, completed: Boolean(profile.completedAt) }
      : { answers: {}, step: 0, completed: false });
  } catch {
    return json({ message: "فرم آشنایی فعلاً در دسترس نیست." }, 503);
  }
}

export async function PUT(request: Request) {
  if (!isSameOriginMutation(request)) return json({ message: "درخواست نامعتبر است." }, 403);
  const userId = await getSessionUserId();
  if (!userId) return json({ message: "برای ذخیره اطلاعات وارد حساب شوید." }, 401);

  const limit = await consumeRateLimit({
    namespace: "supplementary-profile", identifier: userId, limit: 45, windowSeconds: 600,
  });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await readBoundedJsonObject(request, 8192);
  if (!body.ok) return json({ message: body.message }, body.status);
  const state = parseOnboarding(body.value);
  if (!state) return json({ message: "اطلاعات واردشده معتبر نیست. نشانی نمونه‌کار را هم بررسی کنید." }, 400);

  const progress = { answers: state.answers, step: state.step };
  try {
    if (state.completed) {
      const complete = { ...progress, completedAt: new Date() };
      await prisma.userSupplementaryProfile.upsert({
        where: { userId },
        create: { userId, ...complete },
        update: complete,
      });
    } else {
      // A late draft from another browser tab cannot overwrite a submitted profile.
      const updated = await prisma.$transaction(async (tx) => {
        await tx.userSupplementaryProfile.createMany({ data: { userId, ...progress }, skipDuplicates: true });
        return tx.userSupplementaryProfile.updateMany({ where: { userId, completedAt: null }, data: progress });
      });
      if (!updated.count) return json({ message: "فرم در صفحهٔ دیگری تکمیل شده است. صفحه را دوباره باز کنید." }, 409);
    }
    return json({ ok: true });
  } catch {
    return json({ message: "ذخیرهٔ پاسخ‌های فرم آشنایی ممکن نشد. دوباره تلاش کنید." }, 503);
  }
}
