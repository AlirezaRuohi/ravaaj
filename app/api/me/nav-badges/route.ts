import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbNavBadgeCounts } from "@/lib/data/notifications";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ badges: {} }, { headers: { "Cache-Control": "no-store" } });
  try {
    const badges = await dbNavBadgeCounts(userId);
    return NextResponse.json({ badges }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("/api/me/nav-badges failed", error);
    return NextResponse.json({ badges: {} }, { headers: { "Cache-Control": "no-store" } });
  }
}
