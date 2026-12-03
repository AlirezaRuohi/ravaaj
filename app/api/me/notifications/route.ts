import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { syncMakerNotifications } from "@/lib/notifications/maker-sync";
import { dbListNotifications, dbMarkNotificationsRead, dbRecordNotificationActionClick, dbRecordNotificationDetailOpen } from "@/lib/data/notifications";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ notifications: [], unread: 0, loggedIn: false });

  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("scope") !== "all";

  try {
    // Reconcile at most once per five minutes across tabs and instances. A failed
    // reconciliation must not hide already-delivered notifications.
    await syncMakerNotifications(userId).catch((error) => {
      console.error("[notifications:maker-sync] failed", error);
    });
    const data = await dbListNotifications(userId, { unreadOnly });
    return NextResponse.json({ ...data, loggedIn: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/me/notifications failed", error);
    // اعلان نباید باعث خراب شدن داشبورد شود؛ حتی اگر migration دیتابیس هنوز اعمال نشده باشد.
    return NextResponse.json({ notifications: [], unread: 0, loggedIn: true }, { headers: { "Cache-Control": "no-store" } });
  }
}

function validNotificationId(id: unknown): id is string {
  return typeof id === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

// علامت‌گذاری صریح یا ثبت مشاهدهٔ جزئیات/اقدام؛ هرکدام وضعیت مستقلی است.
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("notifications-read", userId, { limit: 120 });
  if (limited) return limited;

  const url = new URL(request.url);
  const parsed: unknown = await request.json().catch(() => null);
  const body = (parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {}) as {
    ids?: string[];
    all?: boolean;
    action?: unknown;
    notificationId?: unknown;
  };
  if (body.action !== undefined) {
    const id = body.notificationId;
    if ((body.action !== "detail-opened" && body.action !== "action-clicked") || !validNotificationId(id)
      || body.all !== undefined || body.ids !== undefined || url.searchParams.has("all")) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    try {
      if (body.action === "detail-opened") await dbRecordNotificationDetailOpen(userId, id);
      else await dbRecordNotificationActionClick(userId, id);
      return new Response(null, { status: 204 });
    } catch (error) {
      console.error("/api/me/notifications observation receipt failed", error);
      return NextResponse.json({ ok: false }, { status: 503 });
    }
  }
  const shouldMarkAll = body.all === true || url.searchParams.get("all") === "1";
  const requestedIds = Array.isArray(body.ids) ? body.ids : [];
  if ((!shouldMarkAll && requestedIds.length === 0) || (shouldMarkAll && body.ids !== undefined)
    || requestedIds.length > 100 || !requestedIds.every(validNotificationId)) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  try {
    await dbMarkNotificationsRead(userId, shouldMarkAll ? undefined : requestedIds);
    const data = await dbListNotifications(userId, { unreadOnly: true });
    return NextResponse.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/me/notifications mark-read failed", error);
    return NextResponse.json({ ok: false }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}
