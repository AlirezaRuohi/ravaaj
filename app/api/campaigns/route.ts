import { NextResponse } from "next/server";
import { dbCreateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getCurrentUser } from "@/lib/auth/session";
import { consumeRateLimit, rateLimitResponse } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ message: "برای ثبت همراهی ابتدا وارد شو." }, { status: 401 });
  const limit = await consumeRateLimit({ namespace: "campaign-create", identifier: user.id, limit: 8, windowSeconds: 60 * 60 });
  if (!limit.allowed) return rateLimitResponse(limit.retryAfter);
  const body = (await request.json().catch(() => ({}))) as Partial<CampaignSubmission>;
  try {
    const campaign = await dbCreateCampaign(body as CampaignSubmission, { id: user.id, name: user.name });
    return NextResponse.json({ ok: true, slug: campaign.slug, message: "همراهی ثبت شد و برای بررسی ارسال شد." }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "ثبت همراهی ناموفق بود." }, { status: 400 });
  }
}
