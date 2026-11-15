import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { GrowthToolError, submitProductFeedback } from "@/lib/revenue/growth-tools";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  const slug = decodeURIComponent((await params).slug);
  const limited = await consumeRateLimit({
    namespace: "public-product-feedback",
    identifier: `${slug}:${userId ?? getClientIp(request)}`,
    limit: 8,
    windowSeconds: 3600,
  });
  if (!limited.allowed) return rateLimitResponse(limited.retryAfter);
  const bodyResult = await readBoundedJsonObject(request, 12 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ ok: false, message: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (Object.keys(body).some((key) => !["formId", "rating", "message"].includes(key))) return NextResponse.json({ ok: false, message: "درخواست بازخورد شامل فیلد ناشناخته است." }, { status: 400 });
  const formId = typeof body.formId === "string" ? body.formId.trim() : "";
  if (!isValidTextInput(formId, { min: 1, max: 128 })) return NextResponse.json({ ok: false, message: "فرم بازخورد معتبر نیست." }, { status: 400 });
  try {
    const result = await submitProductFeedback({ slug, formId, userId, rating: body.rating, message: body.message });
    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (error) {
    if (error instanceof GrowthToolError) return NextResponse.json({ ok: false, code: error.code, message: error.message }, { status: error.status });
    console.error("[public-product-feedback] failed", error);
    return NextResponse.json({ ok: false, message: "ثبت بازخورد ناموفق بود." }, { status: 500 });
  }

  });
}
