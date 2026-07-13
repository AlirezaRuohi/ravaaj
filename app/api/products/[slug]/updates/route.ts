import { NextResponse } from "next/server";
import { dbAddProductUpdate } from "@/lib/data/products";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  const limited = await authenticatedWriteRateLimit("product-content-update", userId, { limit: 20, windowSeconds: 60 * 60 });
  if (limited) return limited;

  const body = (await request.json().catch(() => ({}))) as { title?: string; type?: string; description?: string; body?: string; date?: string };
  const result = await dbAddProductUpdate(slug, userId, body);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({
    ok: true,
    update: result.update,
    pendingReview: result.pendingReview,
    requestId: result.requestId,
    message: result.pendingReview ? "به‌روزرسانی برای بررسی ادمین ارسال شد." : "به‌روزرسانی منتشر شد.",
  });
}
