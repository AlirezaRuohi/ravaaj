import { NextResponse } from "next/server";
import { WorkspaceCollaborationInviteStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ message: "ابتدا وارد رواج شو." }, { status: 401 });
  const invites = await prisma.workspaceCollaborationInvite.findMany({
    where: { targetUserId: userId, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { gt: new Date() } },
    select: {
      id: true,
      expiresAt: true,
      accessRole: true,
      workspace: { select: { displayName: true, slug: true } },
      teamMember: { select: { displayName: true, publicTitle: true, avatarUrl: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 20,
  });
  return NextResponse.json({
    invites: invites.map((invite) => ({ ...invite, expiresAt: invite.expiresAt.toISOString(), requestsWorkspaceAccess: Boolean(invite.accessRole), accessRole: undefined })),
  }, { headers: { "Cache-Control": "private, no-store" } });
}
