import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { getSessionUserId } from "@/lib/auth/session";
import { dbMutateCampaignSubcontent } from "@/lib/data/campaigns";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  }
  const limited = await authenticatedWriteRateLimit("campaign-discussion-settings", userId, { limit: 30 });
  if (limited) return limited;
  const { slug } = await params;
  const bodyResult = await readBoundedJsonObject(request, 8 * 1024);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: bodyResult.status });
  const body = bodyResult.value;
  if (typeof body.closed !== "boolean") return NextResponse.json({ error: "وضعیت گفت‌وگو باید به‌صورت روشن یا خاموش ارسال شود." }, { status: 400 });
  const result = await dbMutateCampaignSubcontent(slug, userId, {
    operation: "discussion-settings.update",
    closed: body.closed,
  });
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }
  return NextResponse.json(
    {
      ok: true,
      closed: body.closed,
      pendingReview: result.pendingReview,
      requestId: result.requestId,
      message: result.pendingReview
        ? "تغییر تنظیمات گفت‌وگو برای بررسی ادمین ارسال شد."
        : "تنظیمات گفت‌وگو ذخیره شد.",
    },
    { status: result.pendingReview ? 202 : 200 },
  );

  });
}
