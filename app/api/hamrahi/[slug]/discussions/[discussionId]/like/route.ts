import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { dbToggleDiscussionLike } from "@/lib/data/products";
import { dbCampaignDiscussionMatches } from "@/lib/data/campaigns";
import { dbGetCampaignAccess } from "@/lib/data/campaign-access";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(_req: Request, { params }: { params: Promise<{ slug: string; discussionId: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug, discussionId } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "برای لایک ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "campaign-discussion-like", identifier: userId, limit: 60, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const access = await dbGetCampaignAccess(slug, { userId });
  if (!access.canInteract) return NextResponse.json({ message: "این همراهی در حال حاضر فقط قابل مشاهده است." }, { status: 409 });
  if (!(await dbCampaignDiscussionMatches(slug, discussionId))) return NextResponse.json({ message: "گفت‌وگو پیدا نشد." }, { status: 404 });
  const result = await dbToggleDiscussionLike(userId, discussionId);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true, liked: result.liked, likes: result.likes });

  });
}
