import { NextResponse } from "next/server";
import { dbAddDiscussion, dbGetProductBySlug } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";
import type { ProductMutationAnalyticsContext } from "@/lib/product-analytics/server-mutations";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = await dbGetProductBySlug(slug);

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ discussions: product.discussions });
}

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as {
    question?: string;
    tag?: string;
    user?: string;
    role?: string;
    analyticsContext?: ProductMutationAnalyticsContext;
  };
  const userId = (await getSessionUserId()) ?? undefined;
  if (!userId) return NextResponse.json({ message: "برای ثبت گفت‌وگو ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "product-discussion-user", identifier: userId, limit: 10, windowSeconds: 10 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);

  const result = await dbAddDiscussion(slug, { ...body, userId, analyticsContext: body.analyticsContext });

  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ discussion: result.data }, { status: 201 });
}
