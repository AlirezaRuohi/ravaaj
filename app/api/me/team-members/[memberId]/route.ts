import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { publicTeamErrorResponse, setOwnTeamVisibility } from "@/lib/workspaces/public-team";
export const dynamic = "force-dynamic";
export async function PATCH(request: Request, { params }: { params: Promise<{ memberId: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const { memberId } = await params;
  const body = await request.json().catch(() => ({})) as { visible?: unknown };
  if (typeof body.visible !== "boolean") return NextResponse.json({ message: "وضعیت نمایش معتبر نیست." }, { status: 400 });
  try { return NextResponse.json({ ok: true, member: await setOwnTeamVisibility({ userId, memberId, visible: body.visible }) }, { headers: { "Cache-Control": "private, no-store" } }); }
  catch (error) { const r = publicTeamErrorResponse(error); return NextResponse.json(r.body, { status: r.status }); }
}
