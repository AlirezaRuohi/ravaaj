import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { checkSlugAccess } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { describeOnboardingAnswers, parseOnboarding, type AdminOnboardingResponse } from "@/lib/onboarding/answers";

function json(data: AdminOnboardingResponse | { error: string }, status = 200) {
  return NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminSession();
  if (!admin) return json({ error: "برای دسترسی به پنل وارد شوید." }, 401);
  if (checkSlugAccess(admin, "users", "read") !== true) {
    return json({ error: "اجازهٔ مشاهدهٔ پروندهٔ کاربر را ندارید." }, 403);
  }

  const { id } = await params;
  if (!/^[a-z0-9_-]{1,128}$/i.test(id)) return json({ error: "شناسهٔ کاربر نامعتبر است." }, 400);

  try {
    const user = await prisma.user.findUnique({
      where: { id },
      select: { supplementaryProfile: { select: { answers: true, step: true, completedAt: true, updatedAt: true } } },
    });
    if (!user) return json({ error: "کاربر پیدا نشد." }, 404);
    const profile = user.supplementaryProfile;
    if (!profile) return json({ status: "not-started" });
    if (!profile.completedAt) return json({ status: "draft" });

    const state = parseOnboarding({ answers: profile.answers, step: profile.step, completed: true });
    if (state) {
      return json({
        status: "completed",
        updatedAt: profile.updatedAt.toISOString(),
        rows: describeOnboardingAnswers(state.answers),
      });
    }
  } catch {
    return json({ error: "دریافت پاسخ‌های فرم آشنایی ممکن نشد." }, 503);
  }
  return json({ error: "خواندن پاسخ‌های ثبت‌شده ممکن نشد." }, 503);
}
