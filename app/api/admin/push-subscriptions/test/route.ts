import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { sendPushTest } from "@/lib/notifications/push-subscriptions";
import { WebPushConfigurationError } from "@/lib/notifications/web-push";

export async function POST(request: Request) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ error: "برای تست اعلان دستگاه وارد پنل مدیریت شو." }, { status: 401 });
  const limited = await consumeRateLimit({ namespace: "admin-push-subscription-test", identifier: admin.adminId, limit: 12, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "دستگاه مشخص نشده است." }, { status: 400 });
  try {
    await sendPushTest({ type: "ADMIN", id: admin.adminId }, id);
    return NextResponse.json({ ok: true, message: "اعلان آزمایشی مدیریتی به سرویس Push تحویل شد." });
  } catch (error) {
    const code = (error as Error & { code?: string })?.code;
    if (code === "PUSH_DEVICE_NOT_FOUND") return NextResponse.json({ error: "دستگاه فعال پیدا نشد." }, { status: 404 });
    if (code === "PUSH_DEVICE_GONE") return NextResponse.json({ error: "اشتراک این دستگاه منقضی شده و غیرفعال شد؛ دوباره فعالش کن." }, { status: 410 });
    if (code === "PUSH_TEST_FAILED") return NextResponse.json({ error: "سرویس Push تست را نپذیرفت. چند لحظه بعد دوباره تلاش کن." }, { status: 502 });
    if (error instanceof WebPushConfigurationError) return NextResponse.json({ error: "زیرساخت Web Push سمت سرور آماده نیست." }, { status: 503 });
    throw error;
  }
}
