import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { syncMakerNotifications } from "@/lib/notifications/maker-sync";
import { dbListNotifications, dbMarkNotificationsRead } from "@/lib/data/notifications";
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

// علامت‌گذاری به‌عنوان خوانده‌شده (همه، یا فقط ids مشخص)
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("notifications-read", userId, { limit: 120 });
  if (limited) return limited;

  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { ids?: string[]; all?: boolean };
  const requestedIds = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];

  // برای «خواندن همه» چند حالت را می‌پذیریم تا اگر body در کلاینت/مرورگر درست parse نشد،
  // دکمه همچنان کار کند. نبود ids هم یعنی mark all.
  const shouldMarkAll = body.all === true || url.searchParams.get("all") === "1" || requestedIds.length === 0;
  try {
    await dbMarkNotificationsRead(userId, shouldMarkAll ? undefined : requestedIds);
    const data = await dbListNotifications(userId, { unreadOnly: true });
    return NextResponse.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/me/notifications mark-read failed", error);
    return NextResponse.json({ ok: false, notifications: [], unread: 0 }, { headers: { "Cache-Control": "no-store" } });
  }
}
