import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { listMyPublicTeamMemberships } from "@/lib/workspaces/public-team";
export const dynamic = "force-dynamic";
export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  return NextResponse.json({ memberships: await listMyPublicTeamMemberships(userId) }, { headers: { "Cache-Control": "private, no-store" } });
}
