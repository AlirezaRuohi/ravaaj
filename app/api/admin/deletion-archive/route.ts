import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { checkSlugAccess, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { isArchiveKind, listDeletionArchive, manageDeletion } from "@/lib/admin/deletion-archive";
import { importLegacyDeletions } from "@/lib/admin/deletion-archive-extended";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "دسترسی نیازمند ورود ادمین است." }, { status: 401 });
  const archive = await listDeletionArchive();
  const accessible = archive.categories.filter((category) => checkSlugAccess(session, category.kind === "replies" ? "comments" : category.kind, "read") === true);
  const allowedKinds = new Set(accessible.map((category) => category.kind));
  return NextResponse.json({
    categories: accessible, items: archive.items.filter((item) => allowedKinds.has(item.kind)),
    canPurge: isSuperAdmin(session),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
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
  const allowed = checkSlugAccess(session, body.kind === "replies" ? "comments" : body.kind, "delete");
  if (allowed !== true) return NextResponse.json({ error: allowed.error }, { status: 403 });
  if (action === "purge") {
    if (!isSuperAdmin(session)) return NextResponse.json({ error: "حذف دائمی تنها برای مدیر کل مجاز است." }, { status: 403 });
    if (body.confirm !== "حذف دائمی") return NextResponse.json({ error: "عبارت تأیید حذف دائمی صحیح نیست." }, { status: 400 });
  }
  const result = await manageDeletion(body.kind, body.id.trim(), action, {
    actorAdminId: session.adminId, actorEmail: session.email,
    ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") || undefined,
  }, typeof body.reason === "string" ? body.reason : "");
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ message: result.message }, { headers: { "Cache-Control": "no-store" } });
}
