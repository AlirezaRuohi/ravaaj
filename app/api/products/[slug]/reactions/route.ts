import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbAddReaction, dbGetUserReaction } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import type { ProductMutationAnalyticsContext } from "@/lib/product-analytics/server-mutations";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ reacted: false, loggedIn: false });
  const reactionKey = await dbGetUserReaction(slug, userId);
  return NextResponse.json({ reacted: Boolean(reactionKey), reactionKey, loggedIn: true });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { reactionKey?: string; analyticsContext?: ProductMutationAnalyticsContext };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت واکنش ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "product-reaction", identifier: userId, limit: 30, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const result = await dbAddReaction(slug, body.reactionKey ?? "", userId, body.analyticsContext);

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ ok: true, alreadyReacted: result.alreadyReacted, reactionKey: result.reactionKey });

  });
}
