import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbNavBadgeCounts } from "@/lib/data/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ badges: {} }, { headers: { "Cache-Control": "no-store" } });
  const badges = await dbNavBadgeCounts(userId);
  return NextResponse.json({ badges }, { headers: { "Cache-Control": "no-store" } });
}
