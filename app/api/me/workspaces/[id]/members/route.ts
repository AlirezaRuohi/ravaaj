import { NextResponse } from "next/server";
import { WorkspaceMemberRole } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { isSameOriginMutation } from "@/lib/http/same-origin";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership, inviteWorkspaceMember } from "@/lib/workspaces/service";
import { canManageWorkspaceMembers } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const { id } = await params;
  const membership = await getWorkspaceMembership(userId, id);
  if (!membership || membership.status !== "active") return NextResponse.json({ message: "دسترسی نداری." }, { status: 403 });
  const members = await prisma.workspaceMember.findMany({
    where: { workspaceId: id, status: "active" },
    include: { user: { select: { id: true, name: true, email: true, phone: true, avatar: true, lastLoginAt: true } } },
    orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
  });
  const canSeeContactDetails = canManageWorkspaceMembers(membership.role);
  const safeMembers = members.map((member) => ({
    ...member,
    user: canSeeContactDetails ? member.user : { ...member.user, email: null, phone: null, lastLoginAt: null },
  }));
  return NextResponse.json({ members: safeMembers }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!isSameOriginMutation(request)) return NextResponse.json({ message: "Origin درخواست معتبر نیست." }, { status: 403 });
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { identifier?: string; role?: string };
  const role = ["admin", "content", "finance"].includes(body.role ?? "") ? body.role as WorkspaceMemberRole : WorkspaceMemberRole.content;
  try {
    const result = await inviteWorkspaceMember({ actorUserId: userId, workspaceId: id, identifier: body.identifier ?? "", role });
    return NextResponse.json({ ok: true, result }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "دعوت عضو ناموفق بود.";
    const status = message.includes("FORBIDDEN") ? 403 : 400;
    return NextResponse.json({ message }, { status });
  }
}
