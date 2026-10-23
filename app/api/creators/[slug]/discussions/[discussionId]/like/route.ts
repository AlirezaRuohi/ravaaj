import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbToggleCreatorDiscussionLike } from "@/lib/data/creator-discussions";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای لایک ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "creator-discussion-like", identifier: userId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const body = (await request.json().catch(() => ({}))) as { desiredState?: boolean };
  const result = await dbToggleCreatorDiscussionLike(userId, slug, discussionId, body.desiredState);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, liked: result.liked, likes: result.likes });
}
