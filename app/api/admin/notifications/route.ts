import { NextResponse } from "next/server";
import { countOpenVoteAlerts } from "@/lib/admin/monitoring";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { listAdminNotificationInbox, markAdminNotificationsRead } from "@/lib/notifications/admin-inbox";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "برای دیدن اعلان‌ها وارد پنل مدیریت شو." }, { status: 401 });
  const limit = Number(new URL(request.url).searchParams.get("limit") || 20);
  const [inbox, fraudAlerts] = await Promise.all([
    listAdminNotificationInbox(session.adminId, limit),
    hasPermission(session, "monitoring.view") ? countOpenVoteAlerts().catch(() => 0) : 0,
  ]);
  return NextResponse.json({ ...inbox, fraudAlerts }, {
    headers: { "Cache-Control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "برای تغییر اعلان‌ها وارد پنل مدیریت شو." }, { status: 401 });
  const limited = await consumeRateLimit({ namespace: "admin-notification-read", identifier: session.adminId, limit: 120, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await request.json().catch(() => ({})) as { ids?: unknown; all?: unknown };
  const ids = Array.isArray(body.ids) ? body.ids.filter((id): id is string => typeof id === "string").slice(0, 100) : undefined;
  if (!body.all && !ids?.length) return NextResponse.json({ error: "اعلانی برای خوانده‌شدن مشخص نشده است." }, { status: 400 });
  return NextResponse.json(await markAdminNotificationsRead(session.adminId, body.all ? undefined : ids), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
