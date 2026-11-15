import { getEntityDiscussionPage } from "@/lib/data/entity-discussions";
import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { dbAddDiscussion, dbGetProductBySlug } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import type { ProductMutationAnalyticsContext } from "@/lib/product-analytics/server-mutations";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  const search = new URL(request.url).searchParams;
  const result = await getEntityDiscussionPage("product", slug, { userId: userId ?? undefined,
    cursor: search.get("cursor"), id: search.get("discussion")?.slice(0, 180) });
  if (!result.found) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json({ ...result, loggedIn: Boolean(userId) }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { question?: string; tag?: string; user?: string; role?: string; analyticsContext?: ProductMutationAnalyticsContext };
  if (!isValidTextInput(body.question, { min: 3, max: 1000, multiline: true })
    || (body.tag !== undefined && !isValidTextInput(body.tag, { max: 40 }))) {
    return NextResponse.json({ message: "متن گفت‌وگو یا برچسب آن معتبر نیست." }, { status: 400 });
  }
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت گفت‌وگو ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "product-discussion-user", identifier: userId, limit: 10, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await dbAddDiscussion(slug, { ...body, userId, analyticsContext: body.analyticsContext });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ discussion: result.data }, { status: 201 });

  });
}
