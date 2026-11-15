import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { dbGetCampaignDiscussions, dbAddCampaignDiscussion } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const search = new URL(request.url).searchParams;
  const result = await dbGetCampaignDiscussions(slug, {
    userId,
    isAdmin: Boolean(admin),
    cursor: search.get("cursor"),
    limit: Number(search.get("limit")) || 20,
    replyLimit: Number(search.get("replyLimit")) || 5,
  });
  return NextResponse.json({ ...result, loggedIn: Boolean(userId) });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (!isValidTextInput(body.question, { min: 3, max: 1000, multiline: true })
    || (body.tag !== undefined && !isValidTextInput(body.tag, { max: 40 }))) {
    return NextResponse.json({ message: "متن گفت‌وگو یا برچسب آن معتبر نیست." }, { status: 400 });
  }
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت گفت‌وگو ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "campaign-discussion-user", identifier: userId, limit: 10, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await dbAddCampaignDiscussion(slug, { question: body.question as string, tag: typeof body.tag === "string" ? body.tag : undefined, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ discussion: result.data }, { status: 201 });

  });
}
