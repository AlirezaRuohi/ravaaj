import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbAddCreatorDiscussionReply } from "@/lib/data/creator-discussions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

const MAX_BODY_BYTES = 8192;

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string; discussionId: string }> },
) {
  const { slug, discussionId } = await params;
  const bodyResult = await readBoundedJsonObject(request, MAX_BODY_BYTES);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { text?: string };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت پاسخ ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "creator-discussion-reply", identifier: userId, limit: 20, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await dbAddCreatorDiscussionReply(slug, discussionId, { ...body, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ reply: result.data }, { status: 201 });
}
