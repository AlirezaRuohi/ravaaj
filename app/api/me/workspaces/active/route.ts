import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { setActiveWorkspaceCookie } from "@/lib/workspaces/context";

export async function POST(request: Request) {
  return withWorkspaceErrors("app/api/me/workspaces/active/route.ts:POST", "انتخاب فضای کاری", async () => {
    if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const body = (await request.json().catch(() => null)) as { workspaceId?: string };
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات ارسالی معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
    const workspaceId = typeof body.workspaceId === "string" ? body.workspaceId.trim() : "";
    if (!workspaceId) return NextResponse.json({ message: "فضای کاری را انتخاب کن." }, { status: 400 });
    const membership = await getWorkspaceMembership(userId, workspaceId);
    if (!membership || membership.status !== "active" || membership.workspace.status !== "active") {
      return NextResponse.json({ message: "به این فضای کاری دسترسی نداری." }, { status: 403 });
    }
    await setActiveWorkspaceCookie(workspaceId);
    return NextResponse.json({ ok: true, activeWorkspaceId: workspaceId });
  });
}
