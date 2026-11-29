import { after, NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbAddSupportMessage } from "@/lib/data/support";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { readTicketPayload } from "@/lib/support/attachments";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { kickNotificationDispatch } from "@/lib/notifications/business-events";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(req)) return NextResponse.json({ error: "درخواست نامعتبر است." }, { status: 403 });
  const { id } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "support-ticket-message", identifier: userId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!isValidTextInput(id, { min: 1, max: 128 })) {
    return NextResponse.json({ error: "شناسه تیکت معتبر نیست." }, { status: 400 });
  }
  const bodyResult = await readTicketPayload(req, ["body"]);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const result = await dbAddSupportMessage(userId, id, bodyResult.fields.body, bodyResult.attachment);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  after(kickNotificationDispatch);
  return NextResponse.json({ message: result.message, reopened: result.reopened });
}
