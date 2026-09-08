import {
  Prisma,
  WorkspaceCollaborationInviteStatus,
  WorkspaceMemberRole,
  WorkspaceTeamMemberStatus,
  WorkspaceType,
} from "@prisma/client";
import { dbCreateNotification } from "@/lib/data/notifications";
import { prisma } from "@/lib/db/prisma";
import { WorkspaceError } from "@/lib/workspaces/errors";
import {
  canAssignWorkspaceRole,
  canManageWorkspaceMemberRole,
  workspaceSupportsInternalMembers,
} from "@/lib/workspaces/member-policy";

function roleLabel(role: WorkspaceMemberRole) {
  if (role === WorkspaceMemberRole.admin) return "مدیر";
  if (role === WorkspaceMemberRole.content) return "مسئول محتوا";
  if (role === WorkspaceMemberRole.finance) return "مسئول مالی";
  return "مالک";
}

async function revokePendingDelegationsByUser(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  userId: string,
) {
  const now = new Date();
  const collaborationInvites = await tx.workspaceCollaborationInvite.findMany({
    where: {
      workspaceId,
      invitedByUserId: userId,
      status: WorkspaceCollaborationInviteStatus.pending,
    },
    select: { id: true, teamMemberId: true },
  });

  if (collaborationInvites.length) {
    await tx.workspaceCollaborationInvite.updateMany({
      where: {
        id: { in: collaborationInvites.map((invite) => invite.id) },
        status: WorkspaceCollaborationInviteStatus.pending,
      },
      data: {
        status: WorkspaceCollaborationInviteStatus.revoked,
        revokedAt: now,
        email: null,
        phone: null,
      },
    });
    await tx.workspaceTeamMember.updateMany({
      where: {
        id: { in: collaborationInvites.map((invite) => invite.teamMemberId) },
        status: WorkspaceTeamMemberStatus.pending,
      },
      data: {
        status: WorkspaceTeamMemberStatus.revoked,
        consentVisible: false,
        managerVisible: false,
      },
    });
  }

  // Legacy internal invitations are authorizations too. Once the inviter loses
  // member-management authority, their still-pending grants must no longer be
  // redeemable. The status column is intentionally string-backed for backwards
  // compatibility with the legacy invitation flow.
  await tx.workspaceInvite.updateMany({
    where: {
      workspaceId,
      invitedByUserId: userId,
      status: "pending",
    },
    data: { status: "revoked" },
  });
}

async function loadMemberManagementContext(
  tx: Prisma.TransactionClient,
  actorUserId: string,
  workspaceId: string,
  memberId: string,
) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`workspace-member-admin:${workspaceId}`}))`;

  const [actor, target, workspace] = await Promise.all([
    tx.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: actorUserId } },
      select: { id: true, userId: true, role: true, status: true },
    }),
    tx.workspaceMember.findFirst({
      where: { id: memberId, workspaceId },
      select: { id: true, userId: true, role: true, status: true },
    }),
    tx.workspace.findUnique({
      where: { id: workspaceId },
      select: { id: true, type: true, status: true, displayName: true },
    }),
  ]);

  if (!workspace || workspace.status !== "active") {
    throw new WorkspaceError("WORKSPACE_NOT_FOUND", "فضای کاری فعال پیدا نشد.", 404);
  }
  if (!workspaceSupportsInternalMembers(workspace.type)) {
    throw new WorkspaceError("PERSONAL_WORKSPACE_MEMBERS_FORBIDDEN", "حساب شخصی قابل اشتراک‌گذاری با عضو داخلی نیست.", 409);
  }
  if (
    !actor
    || actor.status !== "active"
    || (actor.role !== WorkspaceMemberRole.owner && actor.role !== WorkspaceMemberRole.admin)
  ) {
    throw new WorkspaceError("WORKSPACE_MEMBERS_FORBIDDEN", "اجازه مدیریت اعضای این مجموعه را نداری.", 403);
  }
  if (!target || target.status !== "active") {
    throw new WorkspaceError("WORKSPACE_MEMBER_NOT_FOUND", "عضو فعال مجموعه پیدا نشد.", 404);
  }
  if (target.userId === actorUserId) {
    throw new WorkspaceError("WORKSPACE_MEMBER_SELF_MANAGEMENT_FORBIDDEN", "نقش یا دسترسی خودت را از این مسیر تغییر نده.", 409);
  }
  if (!canManageWorkspaceMemberRole(actor.role, target.role)) {
    throw new WorkspaceError("WORKSPACE_MEMBER_ROLE_FORBIDDEN", "اجازه تغییر یا حذف این عضو را نداری.", 403);
  }

  return { actor, target, workspace };
}

export async function updateWorkspaceMemberRole(input: {
  actorUserId: string;
  workspaceId: string;
  memberId: string;
  role: WorkspaceMemberRole;
}) {
  if (input.role === WorkspaceMemberRole.owner) {
    throw new WorkspaceError("WORKSPACE_OWNER_TRANSFER_REQUIRED", "انتقال مالکیت باید از مسیر اختصاصی انتقال مالکیت انجام شود.", 409);
  }

  const result = await prisma.$transaction(async (tx) => {
    const context = await loadMemberManagementContext(tx, input.actorUserId, input.workspaceId, input.memberId);
    if (!canAssignWorkspaceRole(context.actor.role, input.role)) {
      throw new WorkspaceError("WORKSPACE_ROLE_ASSIGNMENT_FORBIDDEN", "اجازه واگذاری این نقش را نداری.", 403);
    }
    if (context.target.role === input.role) {
      return {
        id: context.target.id,
        userId: context.target.userId,
        role: context.target.role,
        status: context.target.status,
        workspaceName: context.workspace.displayName,
        changed: false,
      };
    }

    const updated = await tx.workspaceMember.updateMany({
      where: {
        id: context.target.id,
        workspaceId: input.workspaceId,
        status: "active",
        role: context.target.role,
      },
      data: { role: input.role },
    });
    if (updated.count !== 1) {
      throw new WorkspaceError("WORKSPACE_MEMBER_CONFLICT", "دسترسی این عضو هم‌زمان تغییر کرده است؛ صفحه را تازه کن.", 409);
    }

    if (context.target.role === WorkspaceMemberRole.admin && input.role !== WorkspaceMemberRole.admin) {
      await revokePendingDelegationsByUser(tx, input.workspaceId, context.target.userId);
    }

    return {
      id: context.target.id,
      userId: context.target.userId,
      role: input.role,
      status: "active",
      workspaceName: context.workspace.displayName,
      changed: true,
    };
  });

  if (result.changed) {
    await dbCreateNotification({
      userId: result.userId,
      type: "workspace_role_changed",
      title: `نقش تو در ${result.workspaceName} تغییر کرد`,
      body: `سطح دسترسی جدید: ${roleLabel(result.role)}.`,
      targetHref: "/me/workspaces",
      dedupeKey: `workspace-role:${input.workspaceId}:${result.id}:${result.role}:${Date.now()}`,
    }).catch(() => null);
  }

  return result;
}

export async function revokeWorkspaceMember(input: {
  actorUserId: string;
  workspaceId: string;
  memberId: string;
}) {
  const result = await prisma.$transaction(async (tx) => {
    const context = await loadMemberManagementContext(tx, input.actorUserId, input.workspaceId, input.memberId);
    const revoked = await tx.workspaceMember.updateMany({
      where: {
        id: context.target.id,
        workspaceId: input.workspaceId,
        status: "active",
        role: context.target.role,
      },
      data: { status: "revoked" },
    });
    if (revoked.count !== 1) {
      throw new WorkspaceError("WORKSPACE_MEMBER_CONFLICT", "دسترسی این عضو هم‌زمان تغییر کرده است؛ صفحه را تازه کن.", 409);
    }

    if (context.target.role === WorkspaceMemberRole.admin) {
      await revokePendingDelegationsByUser(tx, input.workspaceId, context.target.userId);
    }

    return {
      id: context.target.id,
      userId: context.target.userId,
      role: context.target.role,
      status: "revoked",
      workspaceName: context.workspace.displayName,
    };
  });

  // Revoking internal authorization deliberately does not remove the person's
  // separately consented public-team profile. Public presentation and private
  // authorization are independent contracts.
  await dbCreateNotification({
    userId: result.userId,
    type: "workspace_access_revoked",
    title: `دسترسی تو به ${result.workspaceName} پایان یافت`,
    body: "دسترسی داخلی این مجموعه برای حساب تو لغو شد.",
    targetHref: "/me/workspaces",
    dedupeKey: `workspace-access-revoked:${input.workspaceId}:${result.id}:${Date.now()}`,
  }).catch(() => null);

  return result;
}

export function isInternalMemberWorkspaceType(type: WorkspaceType) {
  return workspaceSupportsInternalMembers(type);
}
