import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { ensureReferralCode } from "@/lib/auth/referrals";
import { referralLinkMetrics } from "@/lib/auth/referral-analytics";
import { createReferralLink, deleteReferralLink, listAdminReferralLinks, updateReferralLink } from "@/lib/auth/referral-links";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { getPublicSiteUrl } from "@/lib/site-url";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const canRead = (session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) => hasPermission(session, ["growth.manage", "users.view", "promotions.manage"]);
const canWrite = (session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) => hasPermission(session, ["growth.manage", "users.edit", "promotions.manage"]);

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ message: "ورود به پنل مدیریت لازم است." }, { status: 401 });
  if (!canRead(session)) return NextResponse.json({ message: "دسترسی مشاهده لینک‌های دعوت را نداری." }, { status: 403 });
  const query = new URL(request.url).searchParams.get("q")?.trim().slice(0,70) ?? "";
  const users = query.length >= 2
    ? await prisma.user.findMany({
        where: { OR: [
          { name: { contains: query, mode: "insensitive" } },
          { username: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
          { phone: { contains: query } },
        ] },
        take: 15,
        orderBy: { createdAt: "desc" },
        select: { id: true, name: true, username: true },
      })
    : [];
  const links = await listAdminReferralLinks();
  const ownerIds = [...new Set(links.map((link) => link.ownerUserId).filter((id): id is string => Boolean(id)))];
  const owners = ownerIds.length
    ? await prisma.user.findMany({ where: { id: { in: ownerIds } }, select: { id: true, name: true, username: true } })
    : [];
  const names = new Map(owners.map((user) => [user.id, user.name || user.username || "کاربر بدون نام"]));
  const nativeOwners = await prisma.user.findMany({
    where: { referralCode: { not: null } },
    orderBy: { createdAt: "desc" },
    take: 1001,
    select: { id: true, name: true, username: true, referralCode: true, createdAt: true },
  });
  const nativeLimited = nativeOwners.length > 1000;
  const nativeLinks = nativeOwners.slice(0, 1000).filter((owner) => owner.referralCode).map((owner) => ({
    code: owner.referralCode!,
    ownerUserId: owner.id,
    ownerName: owner.name || owner.username || "کاربر بدون نام",
    kind: "standard" as const,
    title: "",
    description: "",
    theme: "violet" as const,
    active: true,
    createdAt: owner.createdAt.toISOString(),
    createdBy: "user" as const,
  }));
  const standardLinks = links.filter((link) => link.kind === "standard").map((link) => ({
    ...link,
    ownerName: link.ownerUserId ? names.get(link.ownerUserId) ?? null : null,
  }));
  const allLinks = [...standardLinks, ...nativeLinks];
  const metrics = await referralLinkMetrics(allLinks.map((link) => link.code));
  return NextResponse.json({
    links: allLinks.map((link) => ({
      ...link,
      metrics: metrics[link.code] ?? { views: 0, uniqueVisitors: 0, signups: 0, conversionRate: 0 },
    })),
    nativeLimited, users,
  });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ message: "ورود به پنل مدیریت لازم است." }, { status: 401 });
  if (!canWrite(session)) return NextResponse.json({ message: "دسترسی ساخت لینک دعوت را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-referral-link", identifier: session.adminId, limit: 20, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (input.action === "standard") {
    const ownerUserId = typeof input.ownerUserId === "string" ? input.ownerUserId.trim() : "";
    if (ownerUserId.length > 128) {
      return NextResponse.json({ ok: false, message: "شناسه کاربر معتبر نیست." }, { status: 400 });
    }
    const manualCode = typeof input.code === "string" ? input.code.trim() : "";
    let owner: { id: string } | null = null;
    if (ownerUserId) {
      owner = await prisma.user.findUnique({ where: { id: ownerUserId }, select: { id: true } });
      if (!owner) return NextResponse.json({ ok: false, message: "کاربر انتخاب‌شده پیدا نشد." }, { status: 404 });
    }
    if (!manualCode && !owner) {
      return NextResponse.json({ ok: false, message: "برای دعوت عمومی یک کد دلخواه وارد کن. کد خودکار فقط برای کاربران ساخته می‌شود." }, { status: 400 });
    }
    const nativeCode = owner ? await ensureReferralCode(owner.id) : null;
    if (nativeCode && (!manualCode || manualCode.toUpperCase() === nativeCode.toUpperCase())) {
      return NextResponse.json({ ok: true, code: nativeCode, standardLink: `${getPublicSiteUrl()}/?ref=${encodeURIComponent(nativeCode)}`, ownerUserId: owner?.id, original: true });
    }
    const result = await createReferralLink({
      code: manualCode,
      ownerUserId: owner?.id ?? null,
      createdBy: "admin",
      createdById: session.adminId,
      kind: "standard",
    });
    if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    await writeAdminAudit(
      { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined },
      { actionType: "referral_link_create", targetEntity: "referralAliases", targetId: result.link.code, after: { code: result.link.code, ownerUserId: owner?.id ?? null, kind: "standard" } },
    );
    return NextResponse.json({ ok: true, code: result.link.code, standardLink: `${getPublicSiteUrl()}/?ref=${encodeURIComponent(result.link.code)}`, ownerUserId: owner?.id ?? null, original: false }, { status: 201 });
  }
  return NextResponse.json({ ok: false, message: "دعوت‌نامه قدیمی حذف شده است. برای دعوت شخصی از بخش جدید استفاده کن." }, { status: 410 });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ message: "ورود به پنل مدیریت لازم است." }, { status: 401 });
  if (!canWrite(session)) return NextResponse.json({ message: "دسترسی مدیریت لینک دعوت را نداری." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.code !== "string" || (input.active !== undefined && typeof input.active !== "boolean")) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  if (input.title !== undefined || input.description !== undefined || input.theme !== undefined) return NextResponse.json({ message: "ویرایش قالب قدیمی غیرفعال است." }, { status: 410 });
  const result = await updateReferralLink({ code: input.code, actorIsAdmin: true, actorUserId: session.adminId, active: input.active as boolean | undefined });
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
  await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "referral_link_update", targetEntity: "referralAliases", targetId: result.link.code, after: { active: result.link.active, ownerUserId: result.link.ownerUserId, title: result.link.title, theme: result.link.theme } });
  return NextResponse.json({ ok: true, link: result.link });
}

export async function DELETE(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ message: "ورود به پنل مدیریت لازم است." }, { status: 401 });
  if (!canWrite(session)) return NextResponse.json({ message: "دسترسی حذف لینک دعوت را نداری." }, { status: 403 });
  const limit = await consumeRateLimit({ namespace: "admin-referral-link-delete", identifier: session.adminId, limit: 15, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const code = (body as Record<string, unknown>).code;
  if (typeof code !== "string" || !code.trim() || code.length > 32) return NextResponse.json({ message: "شناسه لینک معتبر نیست." }, { status: 400 });
  const result = await deleteReferralLink(code);
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
  await writeAdminAudit(
    { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined },
    { actionType: "referral_link_delete", targetEntity: "referralAliases", targetId: result.link.code, before: { code: result.link.code, kind: result.link.kind, ownerUserId: result.link.ownerUserId, active: result.link.active }, after: { status: "deleted" }, reason: "حذف لینک اختصاصی از فهرست فعال توسط ادمین" },
  );
  return NextResponse.json({ ok: true, message: "لینک از فهرست حذف شد و دیگر معتبر نیست. سابقه حسابرسی و دعوت‌های قبلی محفوظ ماند." });
}
