import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { mediaMetricsSnapshot } from "@/lib/media/metrics";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const admin = await getAdminSession();
  if (
    !admin ||
    !hasPermission(admin, ["reports.view", "media.view", "settings.manage"])
  ) {
    return NextResponse.json({ ok: false }, { status: 403 });
  }
  const days = Math.min(
    90,
    Math.max(1, Number(new URL(request.url).searchParams.get("days")) || 7),
  );
  const snapshot = await mediaMetricsSnapshot({
    since: new Date(Date.now() - days * 86_400_000),
  });
  return NextResponse.json(
    { ok: true, ...snapshot },
    { headers: { "Cache-Control": "no-store" } },
  );
}
