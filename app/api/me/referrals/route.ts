import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { getReferralOverview } from "@/lib/auth/referrals";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return NextResponse.json({ message: "ابتدا وارد شو." }, { status: 401 });
  }
  const overview = await getReferralOverview(userId);
  return NextResponse.json(overview);
}
