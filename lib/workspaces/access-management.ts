import crypto from "node:crypto";
import { WorkspaceMemberRole } from "@prisma/client";
import { normalizeIranPhone } from "@/lib/auth/phone";
import { sendUserAlertEmail } from "@/lib/communications/email";
import { sendSmsMessage } from "@/lib/communications/sms";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import { WorkspaceError } from "@/lib/workspaces/errors";
import { emitNotificationEvent } from "@/lib/notifications/events";
import {
  assertWorkspaceMemberAdminAccess,
  inviteWorkspaceMember,
} from "@/lib/workspaces/service";

const ACCESS_INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ACCESS_ROLES = new Set<WorkspaceMemberRole>([
  WorkspaceMemberRole.admin,
  WorkspaceMemberRole.content,
  WorkspaceMemberRole.finance,
]);

function clean(value: unknown, max = 160) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function normalizeRole(value: unknown) {
  const role = clean(value, 20) as WorkspaceMemberRole;
  if (!ACCESS_ROLES.has(role)) {
    throw new WorkspaceError(
      "INVALID_WORKSPACE_ROLE",
      "نقش دسترسی باید «مدیریت محتوا»، «امور مالی» یا «مدیر» باشد.",
      400,
    );
  }
  return role;
}

async function assertOrganizationAdmin(actorUserId: string, workspaceId: string) {
  const access = await assertWorkspaceMemberAdminAccess(actorUserId, workspaceId);
  if (access.workspace.type !== "organization") {
    throw new WorkspaceError(
      "WORKSPACE_ACCESS_PERSONAL_UNSUPPORTED",
      "مدیریت افراد دارای دسترسی فقط برای هویت مستقل شرکت یا برند فعال است.",
      400,
    );
  }
  return access;
}

function accessInviteHref(inviteId: string, rawToken: string) {
  return "/access-invite/" + encodeURIComponent(inviteId) + "#token=" + encodeURIComponent(rawToken);
}

async function verifiedRecipientUser(email: string | null, phone: string | null) {
  if (email) {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        status: true,
        mergedIntoUserId: true,
      },
    });
    if (user && user.status === "active" && !user.mergedIntoUserId && user.emailVerifiedAt) return user;
    return null;
  }
  if (phone) {
    const normalized = normalizeIranPhone(phone);
    const user = await prisma.user.findUnique({
      where: { phone: normalized },
      select: {
        id: true,
        email: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        status: true,
        mergedIntoUserId: true,
      },
    });
    if (user && user.status === "active" && !user.mergedIntoUserId && user.phoneVerifiedAt) return user;
  }
  return null;
}

async function deliverWorkspaceAccessInvite(inviteId: string, rawToken: string) {
  const invite = await prisma.workspaceInvite.findUnique({
    where: { id: inviteId },
    include: {
      workspace: { select: { id: true, displayName: true, status: true } },
    },
  });
  if (!invite || invite.status !== "pending" || invite.workspace.status !== "active") {
    throw new WorkspaceError("WORKSPACE_INVITE_NOT_FOUND", "دعوت فعال پیدا نشد.", 404);
  }

  const targetUser = await verifiedRecipientUser(invite.email, invite.phone);
  const targetHref = accessInviteHref(invite.id, rawToken);

  if (targetUser) {
    await dbCreateNotification({
      userId: targetUser.id,
      type: "workspace_invite",
      title: "دعوت دسترسی به " + invite.workspace.displayName,
      body: "برای مدیریت این هویت با حساب خودت وارد شو و دعوت را تأیید کن.",
      targetHref,
      dedupeKey: "workspace-access-invite:" + invite.id,
    });
    if (targetUser.emailVerifiedAt && targetUser.email) {
      await sendUserAlertEmail({
        to: targetUser.email,
        title: "دعوت دسترسی به " + invite.workspace.displayName,
        body: "برای مشاهده و پذیرش دعوت، وارد حساب رواج خودت شو.",
        targetHref,
      }).catch(() => null);
    }
    return "delivered" as const;
  }

  if (invite.email) {
    const result = await sendUserAlertEmail({
      to: invite.email,
      title: "دعوت دسترسی به " + invite.workspace.displayName,
      body: "با همین ایمیل در رواج وارد شو یا حساب بساز و سپس دعوت را تأیید کن.",
      targetHref,
    }).catch(() => ({ sent: false }));
    return result.sent ? "delivered" as const : "failed" as const;
  }

  if (invite.phone) {
    try {
      await sendSmsMessage(
        invite.phone,
        "دعوت دسترسی به " + invite.workspace.displayName + "\nhttps://rawag.ir" + targetHref,
      );
      return "delivered" as const;
    } catch {
      return "failed" as const;
    }
  }

  return "failed" as const;
}

export async function listWorkspaceAccessState(actorUserId: string, workspaceId: string) {
  await assertOrganizationAdmin(actorUserId, workspaceId);
  const now = new Date();
  await prisma.workspaceInvite.updateMany({
    where: { workspaceId, status: "pending", expiresAt: { lte: now } },
    data: { status: "expired" },
  });

  const [members, invites] = await Promise.all([
    prisma.workspaceMember.findMany({
      where: { workspaceId, status: "active" },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            avatar: true,
            email: true,
            phone: true,
          },
        },
      },
      orderBy: [{ role: "asc" }, { joinedAt: "asc" }],
      take: 100,
    }),
    prisma.workspaceInvite.findMany({
      where: { workspaceId, status: "pending", expiresAt: { gt: now } },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return {
    members: members.map((member) => ({
      id: member.id,
      role: member.role,
      joinedAt: member.joinedAt.toISOString(),
      user: {
        displayName:
          clean(member.user.name, 100) ||
          member.user.email ||
          member.user.phone ||
          "کاربر رواج",
        avatar: member.user.avatar,
        email: member.user.email,
        phone: member.user.phone,
      },
    })),
    invites: invites.map((invite) => ({
      id: invite.id,
      recipient: invite.email ?? invite.phone ?? "",
      role: invite.role,
      expiresAt: invite.expiresAt.toISOString(),
      createdAt: invite.createdAt.toISOString(),
    })),
  };
}

export async function createWorkspaceAccessInvite(input: {
  actorUserId: string;
  workspaceId: string;
  identifier: string;
  role: unknown;
}) {
  await assertOrganizationAdmin(input.actorUserId, input.workspaceId);
  const role = normalizeRole(input.role);
  const invite = await inviteWorkspaceMember({
    actorUserId: input.actorUserId,
    workspaceId: input.workspaceId,
    identifier: input.identifier,
    role,
  });

  let deliveryStatus: "delivered" | "failed" = "failed";
  try {
    deliveryStatus = await deliverWorkspaceAccessInvite(invite.id, invite.inviteToken);
  } catch (error) {
    console.error("Workspace access invite delivery failed", {
      inviteId: invite.id,
      workspaceId: input.workspaceId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  return {
    id: invite.id,
    recipient: invite.email ?? invite.phone ?? "",
    role: invite.role,
    expiresAt: invite.expiresAt.toISOString(),
    deliveryStatus,
  };
}

export async function updateWorkspaceAccessMember(input: {
  actorUserId: string;
  workspaceId: string;
  memberId: string;
  role: unknown;
}) {
  const accessState = await assertOrganizationAdmin(input.actorUserId, input.workspaceId);
  const role = normalizeRole(input.role);
  const target = await prisma.workspaceMember.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId, status: "active" },
    select: { id: true, role: true, userId: true },
  });
  if (!target) throw new WorkspaceError("WORKSPACE_MEMBER_NOT_FOUND", "عضو فعال پیدا نشد.", 404);
  if (target.role === WorkspaceMemberRole.owner) {
    throw new WorkspaceError(
      "WORKSPACE_OWNER_PROTECTED",
      "نقش مالک از این بخش قابل تغییر نیست.",
      409,
    );
  }

  const updated = await prisma.workspaceMember.update({
    where: { id: target.id },
    data: { role },
    select: { id: true, role: true, status: true, userId: true },
  });
  await emitNotificationEvent({
    eventKey: `identity-access:${input.workspaceId}:${updated.userId}:role:${updated.role}:${updated.id}`,
    type: "identity.access.changed",
    entityType: "workspace",
    entityId: input.workspaceId,
    ownerUserId: updated.userId,
    actorUserId: input.actorUserId,
    payload: { title: accessState.workspace.displayName, role: updated.role, changeType: "role_changed", targetHref: "/me" },
    recipients: [{ type: "USER", id: updated.userId }],
  });
  return updated;
}

export async function revokeWorkspaceAccessMember(input: {
  actorUserId: string;
  workspaceId: string;
  memberId: string;
}) {
  const accessState = await assertOrganizationAdmin(input.actorUserId, input.workspaceId);
  const target = await prisma.workspaceMember.findFirst({
    where: { id: input.memberId, workspaceId: input.workspaceId, status: "active" },
    select: { id: true, role: true, userId: true },
  });
  if (!target) throw new WorkspaceError("WORKSPACE_MEMBER_NOT_FOUND", "عضو فعال پیدا نشد.", 404);
  if (target.role === WorkspaceMemberRole.owner) {
    throw new WorkspaceError(
      "WORKSPACE_OWNER_PROTECTED",
      "دسترسی مالک از این بخش قابل لغو نیست.",
      409,
    );
  }

  const claimed = await prisma.workspaceMember.updateMany({
    where: {
      id: target.id,
      workspaceId: input.workspaceId,
      status: "active",
      role: { not: WorkspaceMemberRole.owner },
    },
    data: { status: "revoked" },
  });
  if (claimed.count !== 1) {
    throw new WorkspaceError("WORKSPACE_MEMBER_NOT_FOUND", "عضو دیگر فعال نیست.", 409);
  }
  await emitNotificationEvent({
    eventKey: `identity-access:${input.workspaceId}:${target.userId}:revoked:${target.id}`,
    type: "identity.access.changed",
    entityType: "workspace",
    entityId: input.workspaceId,
    ownerUserId: target.userId,
    actorUserId: input.actorUserId,
    payload: { title: accessState.workspace.displayName, changeType: "access_revoked", targetHref: "/me" },
    recipients: [{ type: "USER", id: target.userId }],
  });
  return { id: target.id, revoked: true };
}

export async function resendWorkspaceAccessInvite(input: {
  actorUserId: string;
  workspaceId: string;
  inviteId: string;
}) {
  await assertOrganizationAdmin(input.actorUserId, input.workspaceId);
  const now = new Date();
  const invite = await prisma.workspaceInvite.findFirst({
    where: {
      id: input.inviteId,
      workspaceId: input.workspaceId,
      status: "pending",
      expiresAt: { gt: now },
    },
    select: {
      id: true,
      tokenHash: true,
      expiresAt: true,
    },
  });
  if (!invite) throw new WorkspaceError("WORKSPACE_INVITE_NOT_FOUND", "دعوت معلق پیدا نشد.", 404);

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const nextExpiresAt = new Date(Date.now() + ACCESS_INVITE_TTL_MS);

  const claimed = await prisma.workspaceInvite.updateMany({
    where: {
      id: invite.id,
      workspaceId: input.workspaceId,
      status: "pending",
      expiresAt: { gt: now },
    },
    data: { tokenHash, expiresAt: nextExpiresAt },
  });
  if (claimed.count !== 1) {
    throw new WorkspaceError("WORKSPACE_INVITE_NOT_FOUND", "دعوت دیگر فعال نیست.", 409);
  }

  const deliveryStatus = await deliverWorkspaceAccessInvite(invite.id, rawToken).catch(() => "failed" as const);
  if (deliveryStatus === "failed") {
    await prisma.workspaceInvite.updateMany({
      where: { id: invite.id, workspaceId: input.workspaceId, status: "pending", tokenHash },
      data: { tokenHash: invite.tokenHash, expiresAt: invite.expiresAt },
    });
  }

  return {
    ok: true,
    deliveryStatus,
    expiresAt: (deliveryStatus === "delivered" ? nextExpiresAt : invite.expiresAt).toISOString(),
  };
}

export async function revokeWorkspaceAccessInvite(input: {
  actorUserId: string;
  workspaceId: string;
  inviteId: string;
}) {
  await assertOrganizationAdmin(input.actorUserId, input.workspaceId);
  const claimed = await prisma.workspaceInvite.updateMany({
    where: { id: input.inviteId, workspaceId: input.workspaceId, status: "pending" },
    data: {
      status: "revoked",
      email: null,
      phone: null,
    },
  });
  if (claimed.count !== 1) {
    throw new WorkspaceError("WORKSPACE_INVITE_NOT_FOUND", "دعوت معلق پیدا نشد.", 404);
  }
  return { ok: true };
}
