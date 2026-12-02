import { ONBOARDING_PATH } from "@/lib/onboarding/navigation";
import { NextResponse } from "next/server";
import { OrganizationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { rewardReferrer } from "@/lib/auth/referrals";
import { createOrganizationWorkspace, ensurePersonalWorkspaceForUser, syncPersonalWorkspaceProfile } from "@/lib/workspaces/service";
import { setActiveWorkspaceCookie } from "@/lib/workspaces/context";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { validateUsernamePolicy } from "@/lib/auth/username-policy";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { validateCompleteProfileInput } from "@/lib/validation/profile-input-validation";

export async function POST(request: Request) {
  try {
    const userId = await getSessionUserId();
    if (!userId) {
      return NextResponse.json({ message: "ابتدا با شماره موبایل یا ایمیل وارد شو." }, { status: 401 });
    }
    const limit = await consumeRateLimit({ namespace: "auth-complete-profile", identifier: userId, limit: 12, windowSeconds: 60 * 60 });
    if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

    const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
    if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
    const body = bodyResult.value;

    const validationIssue = validateCompleteProfileInput(body)[0];
    if (validationIssue) return NextResponse.json({ message: validationIssue.message, field: validationIssue.field }, { status: 400 });

    const username = validateUsernamePolicy(body.username, { optional: true });
    if (!username.ok) return NextResponse.json({ message: username.message }, { status: 400 });

    // وضعیتِ پیش از تکمیل را بخوان تا پاداشِ دعوت فقط یک‌بار (در اولین تکمیل) داده شود.
    const before = await prisma.user.findUnique({
      where: { id: userId },
      select: { profileCompleted: true, referredById: true },
    });
    if (!before) return NextResponse.json({ message: "حساب کاربری پیدا نشد." }, { status: 404 });

    if (before.profileCompleted) {
      return NextResponse.json(
        {
          code: "PROFILE_ALREADY_COMPLETED",
          message: "مشخصات اولیه این حساب قبلاً تکمیل شده است.",
          redirectTo: "/me",
        },
        { status: 409 },
      );
    }

    // کدِ معرفِ واردشده در فرمِ ثبت‌نام را قبل از تراکنش اعتبارسنجی کن؛
    // خود اتصال referral همراه با پروفایل و Workspace به‌صورت اتمیک ذخیره می‌شود.
    let inviterId = before.referredById ?? null;
    const formCode = typeof body.referralCode === "string" ? body.referralCode.trim().toUpperCase() : "";
    if (!before.profileCompleted && !inviterId && formCode) {
      const inviter = await prisma.user.findUnique({ where: { referralCode: formCode }, select: { id: true } });
      if (!inviter || inviter.id === userId) {
        return NextResponse.json({ message: "کد معرف معتبر نیست." }, { status: 400 });
      }
      inviterId = inviter.id;
    }

    const completed = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          name: (body.name as string).trim(),
          username: username.username,
          role: "explorer",
          profileCompleted: true,
          ...(!before.referredById && inviterId ? { referredById: inviterId } : {}),
        },
      });

      const personalWorkspace = await ensurePersonalWorkspaceForUser(user.id, tx);
      await syncPersonalWorkspaceProfile(user.id, tx);
      let activeWorkspaceId = personalWorkspace.id;

      if (body.accountMode === "business") {
        const organization = await createOrganizationWorkspace({
          userId: user.id,
          displayName: body.organizationName as string,
          slug: typeof body.organizationSlug === "string" ? body.organizationSlug : undefined,
          organizationType: body.organizationType as OrganizationType,
          websiteUrl: typeof body.organizationWebsite === "string" ? body.organizationWebsite : undefined,
          industry: typeof body.organizationIndustry === "string" ? body.organizationIndustry : undefined,
          city: typeof body.organizationCity === "string" ? body.organizationCity : undefined,
        }, tx);
        activeWorkspaceId = organization.id;
      }

      return { user, activeWorkspaceId };
    });

    await setActiveWorkspaceCookie(completed.activeWorkspaceId);

    if (!before.profileCompleted && inviterId) {
      // پاداش Referral مستقل و idempotent است؛ اختلال موقت کیف پول نباید
      // تکمیل موفق پروفایل/Workspace را برای کاربر شکست‌خورده نشان دهد.
      try {
        await rewardReferrer(inviterId, completed.user.id, completed.user.name);
      } catch (rewardError) {
        console.error("[auth:complete-profile] referral reward failed", rewardError);
      }
    }

    return NextResponse.json({
      user: { id: completed.user.id, phone: completed.user.phone, profileCompleted: completed.user.profileCompleted },
      activeWorkspaceId: completed.activeWorkspaceId,
      redirectTo: ONBOARDING_PATH,
      message: body.accountMode === "business"
        ? "پروفایل و فضای کاری مجموعه با موفقیت ساخته شد."
        : "مشخصاتت با موفقیت ذخیره شد.",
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
