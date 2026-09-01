import { PublicProfileVisibility, WorkspaceTeamMemberStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { resolvePublicTeamDestination } from "@/lib/public-profiles/navigation";
import { assertWorkspaceMemberAdminAccess } from "@/lib/workspaces/service";

export class PublicTeamError extends Error {
  constructor(public code: string, message: string, public httpStatus = 400) {
    super(message);
    this.name = "PublicTeamError";
  }
}

export async function listManagedPublicTeam(actorUserId: string, workspaceId: string) {
  await assertWorkspaceMemberAdminAccess(actorUserId, workspaceId);
  const members = await prisma.workspaceTeamMember.findMany({
    where: { workspaceId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
    orderBy: [{ publicOrder: "asc" }, { createdAt: "asc" }],
    take: 100,
    select: {
      id: true,
      memberType: true,
      displayName: true,
      avatarUrl: true,
      publicTitle: true,
      publicBio: true,
      portfolioUrl: true,
      websiteUrl: true,
      publicVisible: true,
      consentVisible: true,
      managerVisible: true,
      publicOrder: true,
      user: { select: { username: true, publicProfile: { select: { visibility: true } } } },
    },
  });
  return members.map((member) => ({
    ...member,
    destination: resolvePublicTeamDestination({
      registeredUsername: member.user?.username,
      registeredProfileVisible: member.user?.publicProfile?.visibility === PublicProfileVisibility.public,
      portfolioUrl: member.portfolioUrl,
      websiteUrl: member.websiteUrl,
    }),
  }));
}

export async function updateManagedPublicTeamMember(input: {
  actorUserId: string;
  workspaceId: string;
  memberId: string;
  managerVisible?: unknown;
  publicOrder?: unknown;
}) {
  await assertWorkspaceMemberAdminAccess(input.actorUserId, input.workspaceId);
  const existing = await prisma.workspaceTeamMember.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
    select: { id: true, consentVisible: true, managerVisible: true },
  });
  if (!existing) throw new PublicTeamError("TEAM_MEMBER_NOT_FOUND", "همکار فعال پیدا نشد.", 404);

  const data: Record<string, unknown> = {};
  if (input.publicOrder !== undefined) {
    const value = Number(input.publicOrder);
    if (!Number.isInteger(value) || value < 0 || value > 9999) throw new PublicTeamError("INVALID_ORDER", "ترتیب نمایش معتبر نیست.");
    data.publicOrder = value;
  }
  if (input.managerVisible !== undefined && typeof input.managerVisible !== "boolean") {
    throw new PublicTeamError("INVALID_VISIBILITY", "وضعیت نمایش معتبر نیست.");
  }
  const managerVisible = input.managerVisible === undefined ? existing.managerVisible : input.managerVisible;
  data.managerVisible = managerVisible;
  data.publicVisible = Boolean(existing.consentVisible && managerVisible);

  return prisma.workspaceTeamMember.update({ where: { id: existing.id }, data });
}

export async function setOwnTeamVisibility(input: { userId: string; memberId: string; visible: boolean }) {
  const member = await prisma.workspaceTeamMember.findFirst({
    where: { id: input.memberId, userId: input.userId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
    select: { id: true, managerVisible: true },
  });
  if (!member) throw new PublicTeamError("TEAM_MEMBER_NOT_FOUND", "همکاری عمومی پیدا نشد.", 404);
  return prisma.workspaceTeamMember.update({
    where: { id: member.id },
    data: { consentVisible: input.visible, publicVisible: Boolean(input.visible && member.managerVisible) },
    select: { id: true, consentVisible: true, managerVisible: true, publicVisible: true },
  });
}

export async function listOwnTeamMemberships(userId: string) {
  return prisma.workspaceTeamMember.findMany({
    where: { userId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
    orderBy: [{ createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      displayName: true,
      publicTitle: true,
      consentVisible: true,
      managerVisible: true,
      publicVisible: true,
      workspace: { select: { displayName: true, slug: true, status: true } },
    },
  });
}

export function publicTeamErrorResponse(error: unknown) {
  if (error instanceof PublicTeamError) return { status: error.httpStatus, body: { message: error.message, code: error.code } };
  const message = error instanceof Error ? error.message : "";
  if (message.includes("WORKSPACE_MEMBER_ADMIN_FORBIDDEN")) return { status: 403, body: { message: "اجازه مدیریت تیم را نداری.", code: "FORBIDDEN" } };
  return { status: 500, body: { message: "مدیریت تیم موقتاً ناموفق بود.", code: "INTERNAL_ERROR" } };
}
