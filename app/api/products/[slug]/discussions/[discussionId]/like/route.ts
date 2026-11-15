import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbToggleDiscussionLike } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import type { ProductMutationAnalyticsContext } from "@/lib/product-analytics/server-mutations";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ message: "برای لایک ابتدا وارد شو." }, { status: 401 });
  }
  const limit = await consumeRateLimit({ namespace: "product-discussion-like", identifier: userId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = (await req.json().catch(() => ({}))) as {
    desiredState?: boolean;
    analyticsContext?: ProductMutationAnalyticsContext;
  };
  const result = await dbToggleDiscussionLike(userId, discussionId, {
    productSlug: slug,
    desiredState: body.desiredState,
    analyticsContext: body.analyticsContext,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json({ ok: true, liked: result.liked, likes: result.likes });

  });
}
