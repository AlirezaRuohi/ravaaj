import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { ensureReferralCode } from "@/lib/auth/referrals";
import { createReferralLink, listAdminReferralLinks, updateReferralLink } from "@/lib/auth/referral-links";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const canRead = (session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) => hasPermission(session, ["growth.manage", "users.view", "promotions.manage"]);
const canWrite = (session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) => hasPermission(session, ["growth.manage", "users.edit", "promotions.manage", "users.view"]);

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
  return NextResponse.json({ links: links.map((link) => ({ ...link, ownerName: link.ownerUserId ? names.get(link.ownerUserId) ?? null : null })), users });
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
    if (!ownerUserId || ownerUserId.length > 128) {
      return NextResponse.json({ ok: false, message: "برای ساخت لینک دعوت استاندارد، ابتدا کاربر را انتخاب کن." }, { status: 400 });
    }
    const owner = await prisma.user.findUnique({ where: { id: ownerUserId }, select: { id: true } });
    if (!owner) return NextResponse.json({ ok: false, message: "کاربر انتخاب‌شده پیدا نشد." }, { status: 404 });
    const nativeCode = await ensureReferralCode(owner.id);
    const manualCode = typeof input.code === "string" ? input.code.trim() : "";
    if (!manualCode || manualCode.toUpperCase() === nativeCode.toUpperCase()) {
      return NextResponse.json({ ok: true, code: nativeCode, standardLink: `https://rawag.ir/?ref=${encodeURIComponent(nativeCode)}`, ownerUserId: owner.id, original: true });
    }
    const result = await createReferralLink({
      code: manualCode,
      ownerUserId: owner.id,
      createdBy: "admin",
      createdById: session.adminId,
      kind: "standard",
    });
    if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
    await writeAdminAudit(
      { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined },
      { actionType: "referral_link_create", targetEntity: "referralAliases", targetId: result.link.code, after: { code: result.link.code, ownerUserId: owner.id, kind: "standard" } },
    );
    return NextResponse.json({ ok: true, code: result.link.code, standardLink: `https://rawag.ir/?ref=${encodeURIComponent(result.link.code)}`, ownerUserId: owner.id, original: false }, { status: 201 });
  }
  if (input.action !== undefined && input.action !== "custom") {
    return NextResponse.json({ ok: false, message: "روش ساخت لینک معتبر نیست." }, { status: 400 });
  }
  const ownerUserId = typeof input.ownerUserId === "string" && input.ownerUserId.trim() ? input.ownerUserId.trim() : null;
  const result = await createReferralLink({ code: input.code, title: input.title, description: input.description, theme: input.theme, ownerUserId, createdBy: "admin", createdById: session.adminId });
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
  await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "referral_link_create", targetEntity: "referralAliases", targetId: result.link.code, after: { code: result.link.code, ownerUserId, theme: result.link.theme } });
  return NextResponse.json({ ok: true, link: result.link }, { status: 201 });
}

export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ message: "ورود به پنل مدیریت لازم است." }, { status: 401 });
  if (!canWrite(session)) return NextResponse.json({ message: "دسترسی مدیریت لینک دعوت را نداری." }, { status: 403 });
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const input = body as Record<string, unknown>;
  if (typeof input.code !== "string" || (input.active !== undefined && typeof input.active !== "boolean")) return NextResponse.json({ message: "درخواست معتبر نیست." }, { status: 400 });
  const result = await updateReferralLink({ code: input.code, actorIsAdmin: true, actorUserId: session.adminId, active: input.active as boolean | undefined, title: input.title, description: input.description, theme: input.theme });
  if (!result.ok) return NextResponse.json({ ok: false, message: result.message }, { status: result.status });
  await writeAdminAudit({ actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined }, { actionType: "referral_link_update", targetEntity: "referralAliases", targetId: result.link.code, after: { active: result.link.active, ownerUserId: result.link.ownerUserId, title: result.link.title, theme: result.link.theme } });
  return NextResponse.json({ ok: true, link: result.link });
}
