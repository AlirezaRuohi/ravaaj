import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { dbAddSupportMessage } from "@/lib/data/support";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import { isValidTextInput } from "@/lib/validation/input-validation";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "support-ticket-message", identifier: userId, limit: 30, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  if (!isValidTextInput(id, { min: 1, max: 128 })) {
    return NextResponse.json({ error: "شناسه تیکت معتبر نیست." }, { status: 400 });
  }
  const bodyResult = await readBoundedJsonObject(req, 24 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (Object.keys(body).some((key) => key !== "body")) return NextResponse.json({ error: "ورودی پیام معتبر نیست." }, { status: 400 });
  const result = await dbAddSupportMessage(userId, id, body.body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ message: result.message, reopened: result.reopened });
}
