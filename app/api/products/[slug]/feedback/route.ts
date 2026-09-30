import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { GrowthToolError, submitProductFeedback } from "@/lib/revenue/growth-tools";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  const slug = decodeURIComponent((await params).slug);
  const limited = await consumeRateLimit({
    namespace: "public-product-feedback",
    identifier: `${slug}:${userId ?? getClientIp(request)}`,
    limit: 8,
    windowSeconds: 3600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const formId = typeof body?.formId === "string" ? body.formId.trim() : "";
  if (!body || !formId) return NextResponse.json({ ok: false, message: "فرم بازخورد معتبر نیست." }, { status: 400 });
  try {
    const result = await submitProductFeedback({ slug, formId, userId, rating: body.rating, message: body.message });
    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (error) {
    if (error instanceof GrowthToolError) return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status: error.status });
    console.error("[public-product-feedback] failed", error);
    return NextResponse.json({ ok: false, message: "ثبت بازخورد ناموفق بود." }, { status: 500 });
  }
}
