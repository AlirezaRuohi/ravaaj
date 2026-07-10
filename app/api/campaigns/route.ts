import { NextResponse } from "next/server";
import { dbCreateCampaign, type CampaignSubmission } from "@/lib/data/campaigns";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ message: "برای ثبت همراهی ابتدا وارد شو." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<CampaignSubmission>;
  if (!body.title) {
    return NextResponse.json({ message: "عنوان همراهی را وارد کن." }, { status: 400 });
  }

  try {
    const campaign = await dbCreateCampaign(body as CampaignSubmission, { id: user.id, name: user.name });
    return NextResponse.json(
      { ok: true, slug: campaign.slug, message: "همراهی ثبت شد و برای بررسی ارسال شد." },
      { status: 201 }
    );
  } catch (error) {
    return NextResponse.json({ message: error instanceof Error ? error.message : "ثبت همراهی ناموفق بود." }, { status: 400 });
  }
}
