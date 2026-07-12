import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbCreateSupportTicket, dbListMyTickets, dbCloseTicket } from "@/lib/data/support";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ tickets: [], loggedIn: false });
  const tickets = await dbListMyTickets(userId);
  return NextResponse.json({ tickets, loggedIn: true });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "support-ticket-create", identifier: userId, limit: 8, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = (await request.json().catch(() => ({}))) as { subject?: string; message?: string; category?: string };
  const result = await dbCreateSupportTicket(userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, id: result.id });
}

export async function PATCH(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const body = (await request.json().catch(() => ({}))) as { id?: string; status?: string };
  if (!body.id || body.status !== "closed") return NextResponse.json({ error: "ورودی نامعتبر." }, { status: 400 });
  const result = await dbCloseTicket(userId, body.id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
