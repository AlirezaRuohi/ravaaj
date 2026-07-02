import { NextResponse } from "next/server";
import { listRankedCampaigns } from "@/lib/data/ranking";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ranking: await listRankedCampaigns() });
}
