import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { dbCreateSupportTicket, dbListMyTickets, dbCloseTicket } from "@/lib/data/support";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isValidTextInput } from "@/lib/validation/input-validation";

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
  const bodyResult = await readBoundedJsonObject(request, 24 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (Object.keys(body).some((key) => !["subject", "message", "category"].includes(key))) {
    return NextResponse.json({ error: "درخواست تیکت شامل فیلد ناشناخته است." }, { status: 400 });
  }
  const result = await dbCreateSupportTicket(userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, id: result.id });
}

export async function PATCH(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const bodyResult = await readBoundedJsonObject(request, 2 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (Object.keys(body).some((key) => key !== "id" && key !== "status")) return NextResponse.json({ error: "ورودی نامعتبر." }, { status: 400 });
  const ticketId = typeof body.id === "string" ? body.id.trim() : "";
  if (!isValidTextInput(ticketId, { min: 1, max: 128 }) || body.status !== "closed") {
    return NextResponse.json({ error: "ورودی نامعتبر." }, { status: 400 });
  }
  const result = await dbCloseTicket(userId, ticketId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
