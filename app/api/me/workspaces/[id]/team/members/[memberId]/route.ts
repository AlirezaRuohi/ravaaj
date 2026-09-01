import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { publicTeamErrorResponse, updateManagedPublicTeamMember } from "@/lib/workspaces/public-team";

export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string; memberId: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const { id, memberId } = await params;
  const body = await request.json().catch(() => ({})) as { managerVisible?: unknown; publicOrder?: unknown };
  try {
    const member = await updateManagedPublicTeamMember({
      actorUserId: userId,
      workspaceId: id,
      memberId,
      managerVisible: body.managerVisible,
      publicOrder: body.publicOrder,
    });
    return NextResponse.json({ ok: true, member }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    const response = publicTeamErrorResponse(error);
    return NextResponse.json(response.body, { status: response.status });
  }
}
