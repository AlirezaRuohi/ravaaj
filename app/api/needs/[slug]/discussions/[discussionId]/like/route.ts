import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbToggleDiscussionLike } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای لایک ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-discussion-like", identifier: userId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const result = await dbToggleDiscussionLike(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, liked: result.liked, likes: result.likes });

  });
}
