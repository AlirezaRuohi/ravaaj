import { NextResponse } from "next/server";
import { OrganizationType, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { type UserRole } from "@/lib/auth/users";
import { rewardReferrer } from "@/lib/auth/referrals";
import { createOrganizationWorkspace, ensurePersonalWorkspaceForUser, syncPersonalWorkspaceProfile } from "@/lib/workspaces/service";
import { setActiveWorkspaceCookie } from "@/lib/workspaces/context";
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

const validOrganizationTypes = new Set<string>(["startup", "company", "brand", "team", "other"]);

function validateBusinessProfile(body: Record<string, unknown>) {
  if (body.accountMode !== "business") return null;
  const organizationName = typeof body.organizationName === "string" ? body.organizationName.trim() : "";
  if (organizationName.length < 2) return "نام شرکت، استارتاپ یا تیم را وارد کن.";
  if (!validOrganizationTypes.has(String(body.organizationType ?? ""))) return "نوع مجموعه را انتخاب کن.";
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

    const body = (await request.json()) as Record<string, unknown>;

    const nameError = validateName(body.name);
    if (nameError) return NextResponse.json({ message: nameError }, { status: 400 });

    const usernameError = validateUsername(body.username);
    if (usernameError) return NextResponse.json({ message: usernameError }, { status: 400 });

    const roleError = validateRole(body.role);
    if (roleError) return NextResponse.json({ message: roleError }, { status: 400 });

    const businessError = validateBusinessProfile(body);
    if (businessError) return NextResponse.json({ message: businessError }, { status: 400 });

    // وضعیتِ پیش از تکمیل را بخوان تا پاداشِ دعوت فقط یک‌بار (در اولین تکمیل) داده شود.
    const before = await prisma.user.findUnique({
      where: { id: userId },
      select: { profileCompleted: true, referredById: true },
    });
    if (!before) return NextResponse.json({ message: "حساب کاربری پیدا نشد." }, { status: 404 });

    if (body.accountMode === "business" && before.profileCompleted) {
      return NextResponse.json(
        { message: "برای ساخت مجموعه جدید از بخش مدیریت حساب‌ها استفاده کن." },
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
          name: String(body.name).trim(),
          username: typeof body.username === "string" && body.username.trim() ? body.username.trim() : null,
          role: body.role as UserRole,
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
          displayName: String(body.organizationName ?? ""),
          slug: typeof body.organizationSlug === "string" ? body.organizationSlug : undefined,
          organizationType: String(body.organizationType ?? "other") as OrganizationType,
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
      redirectTo: "/me",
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
