import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { dbAddProductUpdate } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withPublicDiscoveryMutation(async () => {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("product-content-update", userId, { limit: 20, windowSeconds: 60 * 60 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, 32 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value as { title?: string; type?: string; description?: string; body?: string; date?: string };
  const textRules = { title: { min: 3, max: 120 }, type: { max: 40 }, description: { max: 500 }, body: { min: 3, max: 3000 }, date: { max: 40 } } as const;
  for (const field of Object.keys(textRules) as Array<keyof typeof textRules>) {
    const rule = textRules[field];
    const value = body[field];
    if (value !== undefined && (typeof value !== "string" || !isValidTextInput(value, { ...rule, multiline: field === "description" || field === "body" }))) {
      return NextResponse.json({ error: "یکی از فیلدهای به‌روزرسانی معتبر نیست یا از حد مجاز بیشتر است." }, { status: 400 });
    }
  }
  const result = await dbAddProductUpdate(slug, userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({
    ok: true,
    update: result.update,
    pendingReview: result.pendingReview,
    requestId: result.requestId,
    message: result.pendingReview ? "به‌روزرسانی برای بررسی ادمین ارسال شد." : "به‌روزرسانی منتشر شد.",
  });

  });
}
