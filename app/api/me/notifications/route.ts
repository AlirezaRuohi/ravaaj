import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbListNotifications, dbMarkNotificationsRead } from "@/lib/data/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ notifications: [], unread: 0, loggedIn: false });
  const data = await dbListNotifications(userId, { unreadOnly: true });
  return NextResponse.json({ ...data, loggedIn: true }, { headers: { "Cache-Control": "no-store" } });
}

// علامت‌گذاری به‌عنوان خوانده‌شده (همه، یا فقط ids مشخص)
export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false }, { status: 401 });

  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { ids?: string[]; all?: boolean };
  const requestedIds = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];

  // برای «خواندن همه» چند حالت را می‌پذیریم تا اگر body در کلاینت/مرورگر درست parse نشد،
  // دکمه همچنان کار کند. نبود ids هم یعنی mark all.
  const shouldMarkAll = body.all === true || url.searchParams.get("all") === "1" || requestedIds.length === 0;
  await dbMarkNotificationsRead(userId, shouldMarkAll ? undefined : requestedIds);

  const data = await dbListNotifications(userId, { unreadOnly: true });
  return NextResponse.json({ ok: true, ...data }, { headers: { "Cache-Control": "no-store" } });
}
