import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { OrganizationType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership, normalizeWorkspaceSlug, normalizeWorkspaceWebsiteUrl } from "@/lib/workspaces/service";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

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
      include: { organization: true, creatorProfile: true },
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
    const workspace = await prisma.workspace.findUnique({ where: { id }, include: { organization: true } });
    if (!workspace) return NextResponse.json({ message: "فضای کاری پیدا نشد." }, { status: 404 });
    const requestedSlug = normalizeWorkspaceSlug(body.slug);
    if (body.slug !== undefined && !requestedSlug) return NextResponse.json({ message: "شناسه عمومی معتبر نیست." }, { status: 400 });
    const organizationType = clean(body.organizationType, 20) as OrganizationType;

    try {
      const updated = await prisma.workspace.update({
        where: { id },
        data: {
          ...(body.displayName !== undefined ? { displayName: clean(body.displayName, 100) || workspace.displayName } : {}),
          ...(body.slug !== undefined ? { slug: requestedSlug } : {}),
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
        include: { organization: true, creatorProfile: true },
      });
      return NextResponse.json({ ok: true, workspace: updated });
    } catch (error) {
      const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
      if (code === "P2002") return NextResponse.json({ message: "این شناسه عمومی قبلاً گرفته شده است." }, { status: 409 });
      throw error;
    }
  });
}
