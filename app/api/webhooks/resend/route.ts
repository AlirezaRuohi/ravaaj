import { NextResponse } from "next/server";
import { applyVerifiedResendWebhook, parseResendWebhook, verifyResendWebhookSignature } from "@/lib/notifications/resend-webhook";
import { reportOperationalError } from "@/lib/observability/operations";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const secret = process.env.NOTIFICATION_RESEND_WEBHOOK_SECRET?.trim();
  if (!secret) {
    return NextResponse.json({ ok: false, error: "webhook_not_configured" }, { status: 503 });
  }
  const rawBody = await request.text();
  const providerEventId = request.headers.get("svix-id");
  const valid = verifyResendWebhookSignature({
    rawBody,
    id: providerEventId,
    timestamp: request.headers.get("svix-timestamp"),
    signature: request.headers.get("svix-signature"),
    secret,
  });
  if (!valid || !providerEventId) {
    return NextResponse.json({ ok: false, error: "invalid_signature" }, { status: 400 });
  }
  const payload = parseResendWebhook(rawBody);
  if (!payload) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }
  try {
    const result = await applyVerifiedResendWebhook({ providerEventId, payload });
    return NextResponse.json({ ok: true, duplicate: result.duplicate, matched: result.matched, status: result.status });
  } catch (error) {
    await reportOperationalError("notification:resend-webhook", error, {
      providerEventId,
      eventType: payload.type,
    });
    return NextResponse.json({ ok: false, error: "webhook_processing_failed" }, { status: 500 });
  }
}
