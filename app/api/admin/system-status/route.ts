import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { canAccessAdminRoute } from "@/lib/auth/admin-rbac";
import { getAdminSystemStatus } from "@/lib/observability/admin-system-status";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "ابتدا وارد پنل مدیریت شوید." }, { status: 401 });
  }
  if (!canAccessAdminRoute(session, "system-status", "read")) {
    return NextResponse.json({ ok: false, error: "دسترسی مشاهده وضعیت سرویس‌ها را ندارید." }, { status: 403 });
  }

  try {
    const data = await getAdminSystemStatus();
    return NextResponse.json(
      { ok: true, data },
      { headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  } catch (error) {
    console.error("[admin-system-status]", error instanceof Error ? error.message : String(error));
    return NextResponse.json(
      { ok: false, error: "دریافت وضعیت سرویس‌ها با خطا روبه‌رو شد." },
      { status: 503, headers: { "Cache-Control": "private, no-store, max-age=0" } },
    );
  }
}
