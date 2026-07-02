import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { dbGetUserOverview } from "@/lib/data/overview";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ loggedIn: false });
  const data = await dbGetUserOverview(userId);
  return NextResponse.json({ ...data, loggedIn: true });
}
