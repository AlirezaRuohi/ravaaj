import { NextResponse } from "next/server";
import { dbGetNeedDiscussions, dbAddNeedDiscussion } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  const discussions = await dbGetNeedDiscussions(slug, userId ?? undefined);
  return NextResponse.json({ discussions, loggedIn: Boolean(userId) });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { question?: string; tag?: string };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت گفت‌وگو ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "need-discussion-user", identifier: userId, limit: 10, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await dbAddNeedDiscussion(slug, { ...body, userId });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ discussion: result.data }, { status: 201 });
}
