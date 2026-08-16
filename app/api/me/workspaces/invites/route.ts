import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { setActiveWorkspaceCookie } from "@/lib/workspaces/context";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { token?: string };
  const raw = String(body.token ?? "").trim();
  if (!raw) return NextResponse.json({ message: "کد دعوت را وارد کن." }, { status: 400 });
  const tokenHash = crypto.createHash("sha256").update(raw).digest("hex");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, phone: true } });
  const invite = await prisma.workspaceInvite.findUnique({ where: { tokenHash }, include: { workspace: { select: { id: true, displayName: true, status: true } } } });
  if (!invite || invite.status !== "pending" || invite.expiresAt <= new Date() || invite.workspace.status !== "active") return NextResponse.json({ message: "این دعوت معتبر نیست یا منقضی شده است." }, { status: 404 });
  const normalizedEmail = user?.email?.toLowerCase() ?? null;
  if ((invite.email && invite.email.toLowerCase() !== normalizedEmail) || (invite.phone && invite.phone !== user?.phone)) return NextResponse.json({ message: "این دعوت برای حساب دیگری صادر شده است." }, { status: 403 });
  await prisma.$transaction(async (tx) => {
    await tx.workspaceMember.upsert({ where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId } }, create: { workspaceId: invite.workspaceId, userId, role: invite.role }, update: { role: invite.role, status: "active" } });
    await tx.workspaceInvite.update({ where: { id: invite.id }, data: { status: "accepted", acceptedAt: new Date() } });
  });
  await setActiveWorkspaceCookie(invite.workspaceId);
  return NextResponse.json({ ok: true, workspaceId: invite.workspaceId, workspaceName: invite.workspace.displayName });
}
