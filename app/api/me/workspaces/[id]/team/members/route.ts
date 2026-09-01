import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { listManagedPublicTeamMembers, publicTeamErrorResponse } from "@/lib/workspaces/public-team";
export const dynamic = "force-dynamic";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  try { return NextResponse.json({ members: await listManagedPublicTeamMembers(userId, (await params).id) }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { const r = publicTeamErrorResponse(error); return NextResponse.json(r.body, { status: r.status }); }
}
