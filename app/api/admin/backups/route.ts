import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isBackupOwner, canOperateBackups } from "@/lib/admin/backup-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const noStore = { "Cache-Control": "private, no-store, max-age=0" };

async function authorize() {
  const session = await getAdminSession();
  if (!session) return { error: NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401, headers: noStore }) };
  if (!isBackupOwner(session)) return { error: NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403, headers: noStore }) };
  return { session };
}

export async function GET() {
  const result = await authorize();
  if ("error" in result) return result.error;
  return NextResponse.json({
    ok: true,
    mfaRequired: !canOperateBackups(result.session),
    backupService: "not_configured",
    latestVerifiedBackup: null,
    latestVerifiedRestore: null,
    availableActions: [],
  }, { headers: noStore });
}

// Intentionally fail-closed until the encrypted, offsite worker has been reviewed.
// Never run pg_dump inside a short-lived Vercel request, never return DB credentials,
// and never expose backup contents through a normal public-download endpoint.
export async function POST() {
  const result = await authorize();
  if ("error" in result) return result.error;
  if (!canOperateBackups(result.session))
    return NextResponse.json({ ok: false, error: "فعال‌سازی MFA الزامی است." }, { status: 403, headers: noStore });
  return NextResponse.json({ ok: false, error: "سرویس پشتیبان‌گیری مستقل هنوز راه‌اندازی نشده است." }, { status: 503, headers: noStore });
}
