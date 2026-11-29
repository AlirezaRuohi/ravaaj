import { after, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { dbReplyToSupportTicket } from "@/lib/data/support";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { kickNotificationDispatch } from "@/lib/notifications/business-events";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { readTicketPayload } from "@/lib/support/attachments";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "tickets.manage")) return NextResponse.json({ error: "دسترسی مجاز نیست." }, { status: 403 });
  const { id } = await params;
  if (!/^[a-z0-9-]{1,128}$/i.test(id)) return NextResponse.json({ error: "شناسه تیکت معتبر نیست." }, { status: 400 });
  const limit = await consumeRateLimit({ namespace: "support-admin-reply", identifier: admin.adminId, limit: 60, windowSeconds: 3600 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const payload = await readTicketPayload(request, ["body"]);
  if (!payload.ok) return NextResponse.json({ error: payload.message }, { status: payload.status });
  const result = await dbReplyToSupportTicket(id, payload.fields.body, payload.attachment, { id: admin.adminId, email: admin.email });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  after(kickNotificationDispatch);
  return NextResponse.json(result);
}
