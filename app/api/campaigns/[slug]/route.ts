import { withApiErrors } from "@/lib/http/api-errors";
import { NextResponse } from "next/server";
import { dbDeleteCampaign, dbGetCampaignForOwner, dbUpdateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withApiErrors("app/api/campaigns/[slug]/route.ts:GET", "دریافت همراهی", async () => {
    const { slug: rawSlug } = await params;
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
    const result = await dbGetCampaignForOwner(decodeSlug(rawSlug), userId);
    if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
    return NextResponse.json(result);
  });
}

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withApiErrors("app/api/campaigns/[slug]/route.ts:PATCH", "ویرایش همراهی", async () => {
    const { slug: rawSlug } = await params;
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
    const limited = await authenticatedWriteRateLimit("campaign-update", userId, { limit: 30 });
    if (limited) return limited;
    const body = (await request.json().catch(() => null)) as Partial<CampaignSubmission>;
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات فرم معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
    const result = await dbUpdateCampaign(decodeSlug(rawSlug), userId, body);
    if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
    return NextResponse.json({
      ok: true,
      slug: result.slug,
      pendingReview: result.pendingReview,
      requestId: result.requestId,
      message: result.pendingReview ? "تغییرات همراهی برای بررسی ادمین ارسال شد." : "تغییرات همراهی ذخیره شد.",
    });
  });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  return withApiErrors("app/api/campaigns/[slug]/route.ts:DELETE", "حذف همراهی", async () => {
    const { slug: rawSlug } = await params;
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
    const limited = await authenticatedWriteRateLimit("campaign-delete", userId, { limit: 10, windowSeconds: 60 * 60 });
    if (limited) return limited;
    const result = await dbDeleteCampaign(decodeSlug(rawSlug), userId);
    if (!result.ok) return NextResponse.json({ message: result.error }, { status: result.status });
    return NextResponse.json({ ok: true });
  });
}
