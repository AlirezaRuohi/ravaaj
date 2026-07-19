import { NextResponse } from "next/server";
import { campaignPlatformFeePercent } from "@/lib/campaign-platform-settings";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(
    { campaignFeePercent: campaignPlatformFeePercent() },
    { headers: { "Cache-Control": "public, max-age=300, stale-while-revalidate=3600" } },
  );
}
