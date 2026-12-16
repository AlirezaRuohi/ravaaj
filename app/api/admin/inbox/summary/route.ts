import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { prisma } from "@/lib/db/prisma";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

/** Lightweight unread counter for the admin sidebar badge. */
export async function GET() {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "ابتدا وارد پنل مدیریت شو." }, { status: 401 });
  if (!hasPermission(session, ["inbox.view", "tickets.manage"])) {
    return NextResponse.json({ error: "دسترسی به صندوق پیام‌ها را نداری." }, { status: 403 });
  }
  const limited = await consumeRateLimit({
    namespace: "admin-inbox-summary",
    identifier: session.adminId,
    limit: 240,
    windowSeconds: 600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);

  try {
    const unread = await prisma.contactMessage.count({ where: { status: "new" } });
    return NextResponse.json({ unread }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[admin-inbox] summary failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json({ error: "شمارش پیام‌های جدید ناموفق بود." }, { status: 500 });
  }
}
