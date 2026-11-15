import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { checkSlugAccess, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isArchiveKind, listDeletionArchive, manageDeletion } from "@/lib/admin/deletion-archive";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { importLegacyDeletions } from "@/lib/admin/deletion-archive-extended";
import { inspectArchivePurgeDependencies } from "@/lib/admin/deletion-archive-inspection";

export const dynamic = "force-dynamic";

function canManageArchiveKind(session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>, kind: string, mode: "read" | "delete") {
  if (kind === "blog") return hasPermission(session, mode === "read" ? ["products.view", "growth.manage", "reports.view"] : ["products.edit_review", "growth.manage"]);
  if (kind === "categories") return hasPermission(session, mode === "read" ? ["products.view", "needs.view", "ideas.view", "campaigns.view", "growth.manage", "tags.manage"] : ["products.edit_review", "needs.approve", "ideas.approve", "campaigns.manage_status", "growth.manage", "tags.manage"]);
  if (kind === "referralLinks") return hasPermission(session, mode === "read" ? ["growth.manage", "users.view", "promotions.manage"] : ["growth.manage", "users.edit", "promotions.manage"]);
  const slug = kind === "replies" ? "comments" : kind === "ticketMessages" ? "tickets" : kind;
  return checkSlugAccess(session, slug, mode) === true;
}

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "دسترسی نیازمند ورود ادمین است." }, { status: 401 });

  const url = new URL(request.url);
  if (url.searchParams.get("inspect") === "purge") {
    if (!isSuperAdmin(session)) return NextResponse.json({ error: "بررسی حذف دائمی تنها برای مدیر کل مجاز است." }, { status: 403 });
    const kind = url.searchParams.get("kind") || "";
    const id = url.searchParams.get("id")?.trim() || "";
    if (!isArchiveKind(kind) || !id || id.length > 240) {
      return NextResponse.json({ error: "شناسه یا نوع رکورد معتبر نیست." }, { status: 400 });
    }
    if (!canManageArchiveKind(session, kind, "delete")) {
      return NextResponse.json({ error: "دسترسی لازم برای بررسی این دسته را نداری." }, { status: 403 });
    }
    try {
      const inspection = await inspectArchivePurgeDependencies(kind, id);
      return NextResponse.json(inspection, { headers: { "Cache-Control": "private, no-store" } });
    } catch (error) {
      console.error("Archive purge preflight failed", { kind, id, error });
      return NextResponse.json({ error: "بررسی وابستگی‌های حذف دائمی ممکن نشد؛ برای جلوگیری از حذف اشتباهی دوباره تلاش کن." }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
    }
  }

  const archive = await listDeletionArchive();
  const accessible = archive.categories.filter((category) => canManageArchiveKind(session, category.kind, "read"));
  const allowedKinds = new Set<string>(accessible.map((category) => category.kind));
  return NextResponse.json({
    categories: accessible, items: archive.items.filter((item) => allowedKinds.has(item.kind)),
    canPurge: isSuperAdmin(session),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  return withPublicDiscoveryMutation(async () => {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "دسترسی نیازمند ورود ادمین است." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "admin-write", identifier: session.adminId, limit: 240, windowSeconds: 600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  if (body?.action === "import_legacy") {
    if (!isSuperAdmin(session)) return NextResponse.json({ error: "ثبت حذف‌های قدیمی فقط برای مدیر کل مجاز است." }, { status: 403 });
    const imported = await importLegacyDeletions({
      actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") || undefined,
    });
    return NextResponse.json({ message: `${imported.imported} مورد قدیمی به بایگانی اضافه شد؛ ${imported.skipped} مورد نیازمند بررسی است. ${imported.remainingHint}` },
      { headers: { "Cache-Control": "no-store" } });
  }
  if (!body || typeof body.kind !== "string" || !isArchiveKind(body.kind) || typeof body.id !== "string" || body.id.length > 240 || !body.id.trim()) {
    return NextResponse.json({ error: "شناسه یا نوع رکورد معتبر نیست." }, { status: 400 });
  }
  const action = body.action;
  if (action !== "restore" && action !== "purge") return NextResponse.json({ error: "عملیات معتبر نیست." }, { status: 400 });
  if (!canManageArchiveKind(session, body.kind, "delete"))
    return NextResponse.json({ error: "دسترسی لازم برای مدیریت این دسته را نداری." }, { status: 403 });
  if (action === "purge") {
    if (!isSuperAdmin(session)) return NextResponse.json({ error: "حذف دائمی تنها برای مدیر کل مجاز است." }, { status: 403 });
    if (body.confirm !== "حذف دائمی") return NextResponse.json({ error: "عبارت تأیید حذف دائمی صحیح نیست." }, { status: 400 });
  }
  const result = await manageDeletion(body.kind, body.id.trim(), action, {
    actorAdminId: session.adminId, actorEmail: session.email,
    ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") || undefined,
  }, typeof body.reason === "string" ? body.reason : "");
  if (!result.ok) {
    if (action === "purge" && result.status === 409) {
      try {
        const inspection = await inspectArchivePurgeDependencies(body.kind, body.id.trim());
        return NextResponse.json({ error: result.error, inspection }, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
      } catch (error) {
        console.error("Archive post-delete inspection failed", { kind: body.kind, id: body.id, error });
      }
    }
    return NextResponse.json({ error: result.error }, { status: result.status, headers: { "Cache-Control": "private, no-store" } });
  }
  return NextResponse.json({ message: result.message }, { headers: { "Cache-Control": "no-store" } });

  });
}
