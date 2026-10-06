import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import {
  listPushDevices,
  pushServerCapabilities,
  registerPushSubscription,
  revokePushSubscription,
} from "@/lib/notifications/push-subscriptions";
import { PushSubscriptionDataError, WebPushConfigurationError } from "@/lib/notifications/web-push";

export const dynamic = "force-dynamic";

function json(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store");
  return NextResponse.json(data, { ...init, headers });
}

export async function GET(request: Request) {
  const admin = await getAdminSession();
  if (!admin) return json({ error: "برای مدیریت اعلان دستگاه وارد پنل مدیریت شو." }, { status: 401 });
  const installationId = new URL(request.url).searchParams.get("installationId");
  const devices = await listPushDevices({ type: "ADMIN", id: admin.adminId }, {
    currentInstallationId: installationId,
    currentOrigin: new URL(request.url).origin,
  });
  return json({ ...pushServerCapabilities(), devices });
}

export async function POST(request: Request) {
  const admin = await getAdminSession();
  if (!admin) return json({ error: "برای فعال‌کردن اعلان دستگاه وارد پنل مدیریت شو." }, { status: 401 });
  const limited = await consumeRateLimit({ namespace: "admin-push-subscription-write", identifier: admin.adminId, limit: 30, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  try {
    const device = await registerPushSubscription({
      recipient: { type: "ADMIN", id: admin.adminId },
      origin: new URL(request.url).origin,
      userAgent: request.headers.get("user-agent"),
      enablePushChannel: true,
      body: {
        installationId: typeof body.installationId === "string" ? body.installationId : "",
        endpoint: typeof body.endpoint === "string" ? body.endpoint : "",
        p256dh: typeof body.p256dh === "string" ? body.p256dh : "",
        auth: typeof body.auth === "string" ? body.auth : "",
        deviceName: typeof body.deviceName === "string" ? body.deviceName : null,
      },
    });
    return json({ ok: true, device, message: "اعلان مدیریتی روی این دستگاه فعال شد." });
  } catch (error) {
    if (error instanceof PushSubscriptionDataError) return json({ error: error.message }, { status: 400 });
    if (error instanceof WebPushConfigurationError) return json({ error: "زیرساخت Web Push سمت سرور آماده نیست." }, { status: 503 });
    throw error;
  }
}

export async function DELETE(request: Request) {
  const admin = await getAdminSession();
  if (!admin) return json({ error: "برای قطع اعلان دستگاه وارد پنل مدیریت شو." }, { status: 401 });
  const limited = await consumeRateLimit({ namespace: "admin-push-subscription-delete", identifier: admin.adminId, limit: 30, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await request.json().catch(() => ({})) as Record<string, unknown>;
  const id = typeof body.id === "string" ? body.id : "";
  if (!id) return json({ error: "دستگاه مشخص نشده است." }, { status: 400 });
  const revoked = await revokePushSubscription({ type: "ADMIN", id: admin.adminId }, id);
  return json({ ok: true, revoked, message: revoked ? "اعلان این دستگاه قطع شد." : "این دستگاه قبلاً غیرفعال شده بود." });
}
