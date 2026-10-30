import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { OrganizationType, Prisma, PublicProfileVisibility } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership, normalizeWorkspaceWebsiteUrl } from "@/lib/workspaces/service";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { PUBLIC_PROFILE_LIMITS, normalizePublicHttpUrl, normalizePublicSocialLinks, normalizePublicSocialUrl } from "@/lib/public-profiles/validation";
import { isValidTextInput } from "@/lib/validation/input-validation";

export const dynamic = "force-dynamic";

function clean(value: unknown, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/route.ts:GET", "دریافت اطلاعات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    const membership = await getWorkspaceMembership(userId, id);
    if (!membership || membership.status !== "active" || membership.workspace.status !== "active") return NextResponse.json({ message: "دسترسی نداری." }, { status: 403 });
    const workspace = await prisma.workspace.findUnique({
      where: { id },
      include: { organization: true, creatorProfile: true, publicProfile: { select: { socialLinks: true, visibility: true } } },
    });
    if (!workspace) return NextResponse.json({ message: "فضای کاری پیدا نشد." }, { status: 404 });
    const financial = canManageWorkspaceFinance(membership.role)
      ? await Promise.all([
          prisma.billingProfile.findUnique({ where: { workspaceId: id } }),
          prisma.payoutAccount.findMany({ where: { workspaceId: id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] }),
        ])
      : [null, []] as const;
    return NextResponse.json({ workspace: { ...workspace, billingProfile: financial[0], payoutAccounts: financial[1] }, role: membership.role }, { headers: { "Cache-Control": "private, no-store" } });
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/route.ts:PATCH", "ذخیره تغییرات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    const access = await getWorkspaceMembership(userId, id);
    if (!access || access.status !== "active" || access.workspace.status !== "active" || !["owner", "admin"].includes(access.role)) return NextResponse.json({ message: "اجازه ویرایش این حساب را نداری." }, { status: 403 });
    const body = (await request.json().catch(() => null)) as Record<string, unknown>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات ارسالی معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
    const workspace = await prisma.workspace.findUnique({ where: { id }, include: { organization: true, publicProfile: { select: { socialLinks: true, visibility: true } } } });
    if (!workspace) return NextResponse.json({ message: "فضای کاری پیدا نشد." }, { status: 404 });
    if (body.slug !== undefined) {
      return NextResponse.json(
        { message: "تغییر آدرس عمومی یک عملیات مستقل است و از بخش «تغییر آدرس عمومی» انجام می‌شود." },
        { status: 400 },
      );
    }

    const workspaceTextRules = [
      ["displayName", "نام عمومی مجموعه", 100, 2, false],
      ["bio", "معرفی مجموعه", 1000, 0, true],
      ["industry", "حوزه فعالیت", 120, 0, false],
      ["city", "شهر", 80, 0, false],
    ] as const;
    for (const [field, label, max, min, multiline] of workspaceTextRules) {
      const value = body[field];
      if (value === undefined || value === null) continue;
      if (typeof value !== "string" || !isValidTextInput(value, { min, max, multiline })) {
        return NextResponse.json({ message: `${label} باید حداکثر ${max.toLocaleString("fa-IR")} نویسه معتبر داشته باشد.` }, { status: 400 });
      }
    }
    if (body.organizationType !== undefined
      && !["startup", "company", "brand", "team", "other"].includes(String(body.organizationType))) {
      return NextResponse.json({ message: "نوع مجموعه از گزینه‌های مجاز انتخاب نشده است." }, { status: 400 });
    }
    if (body.avatar !== undefined && body.avatar !== null
      && (typeof body.avatar !== "string" || body.avatar.length > 500 || /[\\u0000-\\u001F\\u007F]/u.test(body.avatar))) {
      return NextResponse.json({ message: "شناسه یا نشانی تصویر مجموعه معتبر نیست." }, { status: 400 });
    }

    if (body.websiteUrl !== undefined) {
      if (typeof body.websiteUrl !== "string" && body.websiteUrl !== null) {
        return NextResponse.json({ message: "آدرس وب‌سایت یا سامانه معتبر نیست." }, { status: 400 });
      }
      const website = typeof body.websiteUrl === "string" ? body.websiteUrl.trim() : "";
      if (website && (website.length > PUBLIC_PROFILE_LIMITS.externalUrl || !normalizePublicHttpUrl(website))) {
        return NextResponse.json({ message: "آدرس وب‌سایت یا سامانه باید یک لینک عمومی معتبر باشد." }, { status: 400 });
      }
    }

    let nextSocialLinks: ReturnType<typeof normalizePublicSocialLinks> | null = null;
    if (body.linkedinUrl !== undefined) {
      if (workspace.type !== "organization") {
        return NextResponse.json({ message: "لینکدین هویت شخصی را از بخش پروفایل عمومی ویرایش کن." }, { status: 400 });
      }
      if (typeof body.linkedinUrl !== "string" || body.linkedinUrl.length > PUBLIC_PROFILE_LIMITS.externalUrl) {
        return NextResponse.json({ message: "آدرس لینکدین معتبر نیست." }, { status: 400 });
      }
      const rawLinkedin = body.linkedinUrl.trim();
      const linkedin = rawLinkedin ? normalizePublicSocialUrl("linkedin", rawLinkedin) : null;
      if (rawLinkedin && !linkedin) {
        return NextResponse.json({ message: "لینکدین باید یک آدرس معتبر در linkedin.com باشد." }, { status: 400 });
      }
      const others = normalizePublicSocialLinks(workspace.publicProfile?.socialLinks).filter((item) => item.kind !== "linkedin");
      nextSocialLinks = linkedin ? [...others, { kind: "linkedin", url: linkedin }] : others;
      if (nextSocialLinks.length > PUBLIC_PROFILE_LIMITS.socialLinks) {
        return NextResponse.json({ message: "تعداد لینک‌های اجتماعی از حد مجاز بیشتر است." }, { status: 400 });
      }
    }

    const organizationType = clean(body.organizationType, 20) as OrganizationType;

    try {
      const updated = await prisma.workspace.update({
        where: { id },
        data: {
          ...(body.displayName !== undefined ? { displayName: clean(body.displayName, 100) || workspace.displayName } : {}),
          ...(body.avatar !== undefined ? { avatar: clean(body.avatar, 500) || null } : {}),
          ...(body.bio !== undefined ? { bio: clean(body.bio, 1000) || null } : {}),
          ...(body.websiteUrl !== undefined ? { websiteUrl: normalizeWorkspaceWebsiteUrl(body.websiteUrl) } : {}),
          ...(workspace.type === "organization"
            ? {
                organization: {
                  upsert: {
                    create: {
                      organizationType: ["startup", "company", "brand", "team", "other"].includes(organizationType) ? organizationType : OrganizationType.other,
                      industry: clean(body.industry, 120) || null,
                      city: clean(body.city, 80) || null,
                    },
                    update: {
                      ...(body.organizationType !== undefined && ["startup", "company", "brand", "team", "other"].includes(organizationType) ? { organizationType } : {}),
                      ...(body.industry !== undefined ? { industry: clean(body.industry, 120) || null } : {}),
                      ...(body.city !== undefined ? { city: clean(body.city, 80) || null } : {}),
                    },
                  },
                },
              }
            : {}),
          ...(nextSocialLinks !== null && (workspace.publicProfile || nextSocialLinks.length > 0) ? {
            publicProfile: {
              upsert: {
                create: {
                  socialLinks: nextSocialLinks as Prisma.InputJsonValue,
                  visibility: PublicProfileVisibility.public,
                },
                update: { socialLinks: nextSocialLinks as Prisma.InputJsonValue },
              },
            },
          } : {}),
          creatorProfile: {
            upsert: {
              create: { brandName: clean(body.displayName, 100) || workspace.displayName, status: "active" },
              update: {
                ...(body.displayName !== undefined ? { brandName: clean(body.displayName, 100) || workspace.displayName } : {}),
                ...(body.bio !== undefined ? { bio: clean(body.bio, 1000) || null } : {}),
                ...(body.websiteUrl !== undefined ? { websiteUrl: normalizeWorkspaceWebsiteUrl(body.websiteUrl) } : {}),
              },
            },
          },
        },
        include: { organization: true, creatorProfile: true, publicProfile: { select: { socialLinks: true, visibility: true } } },
      });
      return NextResponse.json({ ok: true, workspace: updated });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "P2002") return NextResponse.json({ message: "این شناسه عمومی قبلاً گرفته شده است." }, { status: 409 });
      throw error;
    }
  });
}
