import { NextResponse } from "next/server";
import { listRankedNeeds } from "@/lib/data/ranking";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ ranking: await listRankedNeeds() });
}
