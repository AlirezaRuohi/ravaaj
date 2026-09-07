import { withWorkspaceErrors } from "@/lib/workspaces/errors";
import { NextResponse } from "next/server";
import { WorkspaceMemberRole } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership, inviteWorkspaceMember } from "@/lib/workspaces/service";
import { canManageWorkspaceMembers } from "@/lib/workspaces/types";
import { assignableWorkspaceRolesForActor, canManageWorkspaceMemberRole } from "@/lib/workspaces/member-policy";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/members/route.ts:GET", "دریافت اطلاعات فضای کاری", async () => {
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    const membership = await getWorkspaceMembership(userId, id);
    if (!membership || membership.status !== "active" || membership.workspace.status !== "active") return NextResponse.json({ message: "دسترسی نداری." }, { status: 403 });
    const members = await prisma.workspaceMember.findMany({
      where: { workspaceId: id, status: "active" },
      include: { user: { select: { id: true, name: true, email: true, phone: true, avatar: true, lastLoginAt: true } } },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
    });
    const canSeeContactDetails = canManageWorkspaceMembers(membership.role);
    const safeMembers = members.map((member) => {
      const manageable = member.userId !== userId && canManageWorkspaceMemberRole(membership.role, member.role);
      return {
        ...member,
        manageable,
        assignableRoles: manageable ? assignableWorkspaceRolesForActor(membership.role) : [],
        user: canSeeContactDetails ? member.user : { ...member.user, email: null, phone: null, lastLoginAt: null },
      };
    });
    return NextResponse.json({ members: safeMembers }, { headers: { "Cache-Control": "private, no-store" } });
  });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return withWorkspaceErrors("app/api/me/workspaces/[id]/members/route.ts:POST", "دعوت عضو", async () => {
    if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
    const userId = await getSessionUserId();
    if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
    const { id } = await params;
    const body = (await request.json().catch(() => null)) as { identifier?: string; role?: string };
    if (!body || typeof body !== "object" || Array.isArray(body)) return NextResponse.json({ message: "اطلاعات ارسالی معتبر نیست. فرم را بررسی و دوباره ارسال کن." }, { status: 400 });
    if (body.role !== undefined && !["admin", "content", "finance"].includes(body.role)) return NextResponse.json({ message: "سطح دسترسی باید مدیر، محتوا یا مالی باشد." }, { status: 400 });
    const role = body.role as WorkspaceMemberRole ?? WorkspaceMemberRole.content;
    const result = await inviteWorkspaceMember({ actorUserId: userId, workspaceId: id, identifier: body.identifier ?? "", role });
    return NextResponse.json({ ok: true, result }, { status: 201 });
  });
}
