import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbMutateCampaignSubcontent } from "@/lib/data/campaigns";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  }
  const limited = await authenticatedWriteRateLimit("campaign-discussion-settings", userId, { limit: 30 });
  if (limited) return limited;
  const { slug } = await params;
  const body = (await request.json().catch(() => ({}))) as { closed?: boolean };
  const result = await dbMutateCampaignSubcontent(slug, userId, {
    operation: "discussion-settings.update",
    closed: Boolean(body.closed),
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(
    {
      ok: true,
      closed: Boolean(body.closed),
      pendingReview: result.pendingReview,
      requestId: result.requestId,
      message: result.pendingReview
        ? "تغییر تنظیمات گفت‌وگو برای بررسی ادمین ارسال شد."
        : "تنظیمات گفت‌وگو ذخیره شد.",
    },
    { status: result.pendingReview ? 202 : 200 },
  );
}
