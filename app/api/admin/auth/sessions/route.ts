import { NextResponse } from "next/server";
import {
  getAdminSession,
  listAdminSessions,
  revokeAdminSession,
} from "@/lib/auth/admin-auth";
import { ADMIN_SESSION_IDLE_SECONDS } from "@/lib/auth/session-policy";

function unauthorized() {
  return NextResponse.json({ ok: false, message: "نشست ادمین معتبر نیست." }, { status: 401 });
}

function serializeSession(
  session: {
    id: string;
    adminId: string;
    ipAddress: string | null;
    userAgent: string | null;
    createdAt: Date;
    lastSeenAt: Date;
    expiresAt: Date;
    revokedAt: Date | null;
    revokedReason: string | null;
  },
  currentSessionId: string | undefined,
  now: number,
) {
  const active = !session.revokedAt && session.expiresAt.getTime() > now &&
    now - session.lastSeenAt.getTime() <= ADMIN_SESSION_IDLE_SECONDS * 1000;
  return {
    id: session.id,
    ipAddress: session.ipAddress,
    userAgent: session.userAgent,
    createdAt: session.createdAt.toISOString(),
    lastSeenAt: session.lastSeenAt.toISOString(),
    expiresAt: session.expiresAt.toISOString(),
    revokedAt: session.revokedAt?.toISOString() ?? null,
    revokedReason: session.revokedReason,
    active,
    current: session.id === currentSessionId,
  };
}

export async function GET() {
  const admin = await getAdminSession({ allowPasswordChange: true });
  if (!admin) return unauthorized();

  try {
    const sessions = await listAdminSessions(admin.adminId);
    const now = Date.now();
    return NextResponse.json({
      ok: true,
      storageAvailable: sessions !== null,
      currentSessionId: admin.sessionId ?? null,
      sessions: (sessions ?? []).map((session: Parameters<typeof serializeSession>[0]) => serializeSession(session, admin.sessionId, now)),
    });
  } catch (error) {
    console.error("List admin sessions failed", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ ok: false, message: "تاریخچه نشست‌ها دریافت نشد. دوباره تلاش کنید." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const admin = await getAdminSession({ allowPasswordChange: true });
  if (!admin) return unauthorized();

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  const sessionId = body && typeof body === "object" && "sessionId" in body
    ? (body as { sessionId?: unknown }).sessionId
    : undefined;
  if (typeof sessionId !== "string" || !sessionId.trim()) {
    return NextResponse.json({ ok: false, message: "نشست موردنظر را انتخاب کنید." }, { status: 400 });
  }
  if (sessionId === admin.sessionId) {
    return NextResponse.json({ ok: false, message: "برای خروج از این دستگاه، از گزینه خروج از حساب استفاده کنید." }, { status: 400 });
  }

  try {
    const revoked = await revokeAdminSession(sessionId, admin.adminId);
    if (!revoked) return NextResponse.json({ ok: false, message: "نشست پیدا نشد یا قبلاً غیرفعال شده است." }, { status: 404 });
    return NextResponse.json({ ok: true, sessionId });
  } catch (error) {
    console.error("Revoke admin session failed", error instanceof Error ? error.message : String(error));
    return NextResponse.json({ ok: false, message: "خروج از نشست انجام نشد. دوباره تلاش کنید." }, { status: 500 });
  }
}
