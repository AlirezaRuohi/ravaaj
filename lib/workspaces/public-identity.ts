import { WorkspaceTeamMemberStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

/**
 * Authorization and public attribution are intentionally independent.
 * WorkspaceMember must never be used to decide whether a person's name/role is
 * exposed publicly. Organization attribution requires explicit public-team
 * consent; legacy personal content falls back to its individual creator.
 */
export async function userIsPublicWorkspaceMaker(input: {
  userId: string;
  ownerWorkspaceId?: string | null;
  legacyOwnerUserId?: string | null;
}) {
  if (!input.ownerWorkspaceId) return Boolean(input.legacyOwnerUserId && input.legacyOwnerUserId === input.userId);
  const teamMember = await prisma.workspaceTeamMember.findUnique({
    where: { workspaceId_userId: { workspaceId: input.ownerWorkspaceId, userId: input.userId } },
    select: { status: true, consentAt: true, consentVisible: true, managerVisible: true },
  });
  return Boolean(
    teamMember &&
    teamMember.status === WorkspaceTeamMemberStatus.active &&
    teamMember.consentAt &&
    teamMember.consentVisible &&
    teamMember.managerVisible
  );
}

export async function listPublicWorkspaceMakerUserIds(workspaceId: string) {
  const rows = await prisma.workspaceTeamMember.findMany({
    where: {
      workspaceId,
      userId: { not: null },
      status: WorkspaceTeamMemberStatus.active,
      consentAt: { not: null },
      consentVisible: true,
      managerVisible: true,
    },
    select: { userId: true },
  });
  return rows.flatMap((row) => row.userId ? [row.userId] : []);
}
