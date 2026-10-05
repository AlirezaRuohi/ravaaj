import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission, isSuperAdmin } from "@/lib/auth/admin-rbac";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { getPhase2AdminRecipientSettings, savePhase2AdminRecipients } from "@/lib/notifications/admin-recipient-settings";

export const dynamic = "force-dynamic";

function canManage(session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>) {
  return isSuperAdmin(session) || hasPermission(session, ["settings.manage", "communications.approve_campaign"]);
}

export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "برای این بخش باید وارد پنل مدیریت شوی." }, { status: 401 });
  if (!canManage(session)) return NextResponse.json({ error: "دسترسی مدیریت گیرندگان اعلان را نداری." }, { status: 403 });
  return NextResponse.json(await getPhase2AdminRecipientSettings(), { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "برای این بخش باید وارد پنل مدیریت شوی." }, { status: 401 });
  if (!canManage(session)) return NextResponse.json({ error: "دسترسی مدیریت گیرندگان اعلان را نداری." }, { status: 403 });
  const limited = await consumeRateLimit({ namespace: "admin-notification-recipients", identifier: session.adminId, limit: 60, windowSeconds: 600 });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await request.json().catch(() => ({})) as { eventType?: unknown; adminIds?: unknown };
  const eventType = typeof body.eventType === "string" ? body.eventType : "";
  const adminIds = Array.isArray(body.adminIds) ? body.adminIds.filter((id): id is string => typeof id === "string") : [];
  try {
    const state = await savePhase2AdminRecipients({ eventType, adminIds, updatedByAdminId: session.adminId });
    return NextResponse.json({ ok: true, message: "گیرندگان این اعلان ذخیره شدند.", ...state });
  } catch (error) {
    const code = (error as Error & { code?: string })?.code;
    if (code === "INVALID_EVENT") return NextResponse.json({ error: "این رویداد در فاز فعلی قابل تنظیم نیست." }, { status: 400 });
    if (code === "INELIGIBLE_ADMIN") return NextResponse.json({ error: "یکی از مدیران انتخاب‌شده فعال نیست یا دسترسی لازم را ندارد." }, { status: 409 });
    throw error;
  }
}
