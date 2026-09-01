import crypto from "node:crypto";
import {
  Prisma,
  WorkspaceCollaborationInviteStatus,
  WorkspaceMemberRole,
  WorkspaceTeamMemberStatus,
  WorkspaceTeamMemberType,
} from "@prisma/client";
import { normalizeIranPhone } from "@/lib/auth/phone";
import { sendUserAlertEmail } from "@/lib/communications/email";
import { sendSmsMessage } from "@/lib/communications/sms";
import { prisma } from "@/lib/db/prisma";
import { dbCreateNotification } from "@/lib/data/notifications";
import {
  PUBLIC_PROFILE_LIMITS,
  cleanPublicText,
  normalizePublicHttpUrl,
  normalizePublicImageUrl,
} from "@/lib/public-profiles/validation";
import { assertWorkspaceMemberAdminAccess } from "@/lib/workspaces/service";

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const DELIVERY_COOLDOWN_MS = 60 * 1000;
const MAX_DELIVERY_ATTEMPTS = 8;
const WORKSPACE_DAILY_DELIVERY_BUDGET = 50;
const ACTOR_HOURLY_CREATE_BUDGET = 20;
const RECIPIENT_DAILY_CREATE_BUDGET = 8;

export const COLLABORATION_INVITE_TTL_SECONDS = INVITE_TTL_MS / 1000;
export const COLLABORATION_INVITE_RESEND_SECONDS = DELIVERY_COOLDOWN_MS / 1000;
export const COLLABORATION_INVITE_MAX_DELIVERY_ATTEMPTS = MAX_DELIVERY_ATTEMPTS;
export const COLLABORATION_INVITE_WORKSPACE_DAILY_BUDGET = WORKSPACE_DAILY_DELIVERY_BUDGET;
export const COLLABORATION_INVITE_ACTOR_HOURLY_CREATE_BUDGET = ACTOR_HOURLY_CREATE_BUDGET;
export const COLLABORATION_INVITE_RECIPIENT_DAILY_CREATE_BUDGET = RECIPIENT_DAILY_CREATE_BUDGET;

export class CollaborationInviteError extends Error {
  constructor(public code: string, message: string, public httpStatus = 400) {
    super(message);
    this.name = "CollaborationInviteError";
  }
}

type Recipient = {
  isEmail: boolean;
  identifier: string;
  recipientKey: string;
};

function normalizeRecipient(value: unknown): Recipient {
  const raw = typeof value === "string" ? value.trim().slice(0, 160) : "";
  if (!raw) throw new CollaborationInviteError("IDENTIFIER_REQUIRED", "ایمیل یا شماره موبایل همکار را وارد کن.");
  const isEmail = raw.includes("@");
  const identifier = isEmail ? raw.toLowerCase() : normalizeIranPhone(raw);
  if (isEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier)) {
    throw new CollaborationInviteError("INVALID_EMAIL", "ایمیل همکار معتبر نیست.");
  }
  if (!isEmail && !/^09\d{9}$/.test(identifier)) {
    throw new CollaborationInviteError("INVALID_PHONE", "شماره موبایل همکار معتبر نیست.");
  }
  const recipientKey = crypto.createHash("sha256").update(`${isEmail ? "email" : "phone"}:${identifier}`).digest("hex");
  return { isEmail, identifier, recipientKey };
}

function normalizeAccessRole(value: unknown): WorkspaceMemberRole | null {
  if (value == null || value === "" || value === "none") return null;
  const role = String(value) as WorkspaceMemberRole;
  if (![WorkspaceMemberRole.admin, WorkspaceMemberRole.content, WorkspaceMemberRole.finance].includes(role)) {
    throw new CollaborationInviteError("INVALID_ACCESS_ROLE", "سطح دسترسی دعوت معتبر نیست.");
  }
  return role;
}

function makeRawToken() {
  return crypto.randomBytes(32).toString("base64url");
}

function tokenHash(rawToken: string) {
  return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function tokenMatches(rawToken: string, expectedHash: string) {
  const actual = Buffer.from(tokenHash(rawToken), "hex");
  const expected = Buffer.from(expectedHash, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function inviteTokenMatches(rawToken: string, invite: { tokenHash: string; nextTokenHash?: string | null }) {
  return tokenMatches(rawToken, invite.tokenHash) || Boolean(invite.nextTokenHash && tokenMatches(rawToken, invite.nextTokenHash));
}

function inviteHref(id: string, rawToken?: string | null) {
  const base = `/team-invite/${encodeURIComponent(id)}`;
  // Keep external magic tokens in the URL fragment. Fragments are not sent in
  // HTTP requests, CDN logs or Referer headers; the client submits it in JSON.
  return rawToken ? `${base}#token=${encodeURIComponent(rawToken)}` : base;
}

async function findVerifiedRecipientUser(recipient: Recipient) {
  const user = recipient.isEmail
    ? await prisma.user.findUnique({
        where: { email: recipient.identifier },
        select: { id: true, name: true, username: true, avatar: true, email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true },
      })
    : await prisma.user.findUnique({
        where: { phone: recipient.identifier },
        select: { id: true, name: true, username: true, avatar: true, email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true },
      });
  if (!user) return null;
  if (recipient.isEmail && !user.emailVerifiedAt) return null;
  if (!recipient.isEmail && !user.phoneVerifiedAt) return null;
  return user;
}

async function assertCreateInviteBudget(actorUserId: string, recipientKey: string) {
  const now = Date.now();
  const hourAgo = new Date(now - 60 * 60 * 1000);
  const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
  const [actorHourly, recipientDaily] = await Promise.all([
    prisma.workspaceCollaborationInvite.count({ where: { invitedByUserId: actorUserId, createdAt: { gte: hourAgo } } }),
    prisma.workspaceCollaborationInvite.count({ where: { recipientKey, createdAt: { gte: dayAgo } } }),
  ]);
  if (actorHourly >= ACTOR_HOURLY_CREATE_BUDGET) {
    throw new CollaborationInviteError("ACTOR_INVITE_RATE_LIMIT", "تعداد دعوت‌های جدید این حساب در یک ساعت اخیر بیش از حد مجاز است.", 429);
  }
  if (recipientDaily >= RECIPIENT_DAILY_CREATE_BUDGET) {
    throw new CollaborationInviteError("RECIPIENT_INVITE_RATE_LIMIT", "برای این مقصد در ۲۴ ساعت اخیر دعوت‌های زیادی ارسال شده است.", 429);
  }
}

async function assertWorkspaceDeliveryBudget(workspaceId: string) {
  const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const aggregate = await prisma.workspaceCollaborationInvite.aggregate({
    where: { workspaceId, lastDeliveryAttemptAt: { gte: dayAgo } },
    _sum: { deliveryAttempts: true },
  });
  if ((aggregate._sum.deliveryAttempts ?? 0) >= WORKSPACE_DAILY_DELIVERY_BUDGET) {
    throw new CollaborationInviteError(
      "WORKSPACE_DELIVERY_BUDGET",
      "سقف ارسال دعوت این فضای کاری در ۲۴ ساعت اخیر پر شده است.",
      429,
    );
  }
}

async function expireStalePendingInvite(workspaceId: string, recipientKey: string) {
  const now = new Date();
  const stale = await prisma.workspaceCollaborationInvite.findMany({
    where: { workspaceId, recipientKey, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { lte: now } },
    select: { id: true, teamMemberId: true },
  });
  if (!stale.length) return;
  await prisma.$transaction(async (tx) => {
    await tx.workspaceCollaborationInvite.updateMany({
      where: { id: { in: stale.map((item) => item.id) }, status: WorkspaceCollaborationInviteStatus.pending },
      data: { status: WorkspaceCollaborationInviteStatus.expired },
    });
    await tx.workspaceTeamMember.updateMany({
      where: { id: { in: stale.map((item) => item.teamMemberId) }, status: WorkspaceTeamMemberStatus.pending },
      data: { status: WorkspaceTeamMemberStatus.expired, publicVisible: false, consentVisible: false },
    });
  });
}

async function deliverInvitation(input: {
  inviteId: string;
  workspaceName: string;
  targetUserId: string | null;
  targetEmail: string | null;
  targetPhone: string | null;
  rawToken: string;
  attemptAlreadyClaimed?: boolean;
}) {
  const claim = input.attemptAlreadyClaimed ? { count: 1 } : await prisma.workspaceCollaborationInvite.updateMany({
    where: {
      id: input.inviteId,
      status: WorkspaceCollaborationInviteStatus.pending,
      deliveryAttempts: { lt: MAX_DELIVERY_ATTEMPTS },
    },
    data: {
      deliveryAttempts: { increment: 1 },
      lastDeliveryAttemptAt: new Date(),
    },
  });
  if (claim.count !== 1) {
    throw new CollaborationInviteError("DELIVERY_BUDGET_EXHAUSTED", "سقف ارسال این دعوت پر شده است.", 429);
  }

  const registeredHref = inviteHref(input.inviteId);
  const externalHref = inviteHref(input.inviteId, input.rawToken);
  let delivered = false;

  if (input.targetUserId) {
    await dbCreateNotification({
      userId: input.targetUserId,
      type: "workspace_invite",
      title: `دعوت همکاری در ${input.workspaceName}`,
      body: "یک دعوت همکاری جدید برایت ثبت شده است. قبل از اضافه‌شدن، باید خودت آن را تأیید کنی.",
      targetHref: registeredHref,
      dedupeKey: `workspace-collaboration-invite:${input.inviteId}`,
    });
    delivered = true;
    // Transactional invitation email is best-effort. The in-app invitation is
    // already durable and the email never carries a magic token for a known user.
    if (input.targetEmail) {
      await sendUserAlertEmail({
        to: input.targetEmail,
        title: `دعوت همکاری در ${input.workspaceName}`,
        body: "برای مشاهده و پذیرش دعوت، وارد حساب رواج خودت شو.",
        targetHref: registeredHref,
      }).catch(() => null);
    }
  } else if (input.targetEmail) {
    const result = await sendUserAlertEmail({
      to: input.targetEmail,
      title: `دعوت همکاری در ${input.workspaceName}`,
      body: "برای تأیید حضور خودت در تیم سازنده، لینک امن دعوت را باز کن.",
      targetHref: externalHref,
    });
    delivered = result.sent;
  } else if (input.targetPhone) {
    await sendSmsMessage(
      input.targetPhone,
      `دعوت همکاری در ${input.workspaceName}\nhttps://rawag.ir${externalHref}`,
    );
    delivered = true;
  }

  if (delivered) {
    await prisma.workspaceCollaborationInvite.update({
      where: { id: input.inviteId },
      data: { lastDeliveredAt: new Date() },
    });
  }
  return delivered;
}

export type CreateCollaborationInviteInput = {
  actorUserId: string;
  workspaceId: string;
  identifier: string;
  displayName: string;
  publicTitle: string;
  publicBio?: string | null;
  avatarUrl?: string | null;
  portfolioUrl?: string | null;
  websiteUrl?: string | null;
  accessRole?: string | null;
};

export async function createCollaborationInvite(input: CreateCollaborationInviteInput) {
  await assertWorkspaceMemberAdminAccess(input.actorUserId, input.workspaceId);
  const recipient = normalizeRecipient(input.identifier);
  const displayName = cleanPublicText(input.displayName, PUBLIC_PROFILE_LIMITS.displayName);
  const publicTitle = cleanPublicText(input.publicTitle, PUBLIC_PROFILE_LIMITS.headline);
  if (!displayName) throw new CollaborationInviteError("DISPLAY_NAME_REQUIRED", "نام همکار را وارد کن.");
  if (!publicTitle) throw new CollaborationInviteError("PUBLIC_TITLE_REQUIRED", "عنوان عمومی همکار را وارد کن.");
  const publicBio = cleanPublicText(input.publicBio, PUBLIC_PROFILE_LIMITS.bio);
  const avatarUrl = normalizePublicImageUrl(input.avatarUrl);
  const portfolioUrl = normalizePublicHttpUrl(input.portfolioUrl);
  const websiteUrl = normalizePublicHttpUrl(input.websiteUrl);
  const accessRole = normalizeAccessRole(input.accessRole);

  await Promise.all([
    assertWorkspaceDeliveryBudget(input.workspaceId),
    assertCreateInviteBudget(input.actorUserId, recipient.recipientKey),
  ]);
  await expireStalePendingInvite(input.workspaceId, recipient.recipientKey);
  const pending = await prisma.workspaceCollaborationInvite.findFirst({
    where: { workspaceId: input.workspaceId, recipientKey: recipient.recipientKey, status: WorkspaceCollaborationInviteStatus.pending },
    select: { id: true },
  });
  if (pending) throw new CollaborationInviteError("INVITE_ALREADY_PENDING", "برای این همکار یک دعوت فعال وجود دارد.", 409);
  const alreadyAccepted = await prisma.workspaceCollaborationInvite.findFirst({
    where: {
      workspaceId: input.workspaceId,
      recipientKey: recipient.recipientKey,
      status: WorkspaceCollaborationInviteStatus.accepted,
      teamMember: { status: WorkspaceTeamMemberStatus.active },
    },
    select: { id: true },
  });
  if (alreadyAccepted) throw new CollaborationInviteError("ALREADY_TEAM_MEMBER", "این همکار از قبل عضو تأییدشده تیم است.", 409);

  const targetUser = await findVerifiedRecipientUser(recipient);
  if (targetUser) {
    const activeTeamMember = await prisma.workspaceTeamMember.findUnique({
      where: { workspaceId_userId: { workspaceId: input.workspaceId, userId: targetUser.id } },
      select: { id: true, status: true, publicVisible: true },
    });
    if (activeTeamMember?.status === WorkspaceTeamMemberStatus.active) {
      throw new CollaborationInviteError("ALREADY_TEAM_MEMBER", "این کاربر از قبل عضو تأییدشده تیم است.", 409);
    }
  }

  const workspace = await prisma.workspace.findUnique({
    where: { id: input.workspaceId },
    select: { id: true, displayName: true, status: true },
  });
  if (!workspace || workspace.status !== "active") {
    throw new CollaborationInviteError("WORKSPACE_UNAVAILABLE", "فضای کاری در دسترس نیست.", 404);
  }

  const rawToken = makeRawToken();
  const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
  let created: { invite: { id: string; status: WorkspaceCollaborationInviteStatus; expiresAt: Date }; teamMember: { id: string } };
  try {
    created = await prisma.$transaction(async (tx) => {
    // Preflight limits above improve UX; these advisory locks + repeated counts
    // are the authoritative anti-abuse boundary under concurrent requests.
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`collaboration-invite:workspace:${input.workspaceId}`}))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`collaboration-invite:actor:${input.actorUserId}`}))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`collaboration-invite:recipient:${input.workspaceId}:${recipient.recipientKey}`}))`;

    const now = Date.now();
    const hourAgo = new Date(now - 60 * 60 * 1000);
    const dayAgo = new Date(now - 24 * 60 * 60 * 1000);
    const [actorHourly, recipientDaily, workspaceDelivery, freshWorkspace, freshPending, freshAccepted] = await Promise.all([
      tx.workspaceCollaborationInvite.count({ where: { invitedByUserId: input.actorUserId, createdAt: { gte: hourAgo } } }),
      tx.workspaceCollaborationInvite.count({ where: { recipientKey: recipient.recipientKey, createdAt: { gte: dayAgo } } }),
      tx.workspaceCollaborationInvite.aggregate({ where: { workspaceId: input.workspaceId, lastDeliveryAttemptAt: { gte: dayAgo } }, _sum: { deliveryAttempts: true } }),
      tx.workspace.findUnique({ where: { id: input.workspaceId }, select: { status: true } }),
      tx.workspaceCollaborationInvite.findFirst({ where: { workspaceId: input.workspaceId, recipientKey: recipient.recipientKey, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { gt: new Date(now) } }, select: { id: true } }),
      tx.workspaceCollaborationInvite.findFirst({ where: { workspaceId: input.workspaceId, recipientKey: recipient.recipientKey, status: WorkspaceCollaborationInviteStatus.accepted, teamMember: { status: WorkspaceTeamMemberStatus.active } }, select: { id: true } }),
    ]);
    if (!freshWorkspace || freshWorkspace.status !== "active") throw new CollaborationInviteError("WORKSPACE_UNAVAILABLE", "فضای کاری در دسترس نیست.", 404);
    if (actorHourly >= ACTOR_HOURLY_CREATE_BUDGET) throw new CollaborationInviteError("ACTOR_INVITE_RATE_LIMIT", "تعداد دعوت‌های جدید این حساب در یک ساعت اخیر بیش از حد مجاز است.", 429);
    if (recipientDaily >= RECIPIENT_DAILY_CREATE_BUDGET) throw new CollaborationInviteError("RECIPIENT_INVITE_RATE_LIMIT", "برای این مقصد در ۲۴ ساعت اخیر دعوت‌های زیادی ارسال شده است.", 429);
    if ((workspaceDelivery._sum.deliveryAttempts ?? 0) >= WORKSPACE_DAILY_DELIVERY_BUDGET) throw new CollaborationInviteError("WORKSPACE_DELIVERY_BUDGET", "سقف ارسال دعوت این فضای کاری در ۲۴ ساعت اخیر پر شده است.", 429);
    if (freshPending) throw new CollaborationInviteError("INVITE_ALREADY_PENDING", "برای این همکار یک دعوت فعال وجود دارد.", 409);
    if (freshAccepted) throw new CollaborationInviteError("ALREADY_TEAM_MEMBER", "این همکار از قبل عضو تأییدشده تیم است.", 409);

    let teamMember = targetUser
      ? await tx.workspaceTeamMember.findUnique({
          where: { workspaceId_userId: { workspaceId: input.workspaceId, userId: targetUser.id } },
        })
      : null;
    if (teamMember?.status === WorkspaceTeamMemberStatus.active) {
      throw new CollaborationInviteError("ALREADY_TEAM_MEMBER", "این کاربر از قبل عضو تأییدشده تیم است.", 409);
    }

    if (!teamMember && !targetUser) {
      const previous = await tx.workspaceCollaborationInvite.findFirst({
        where: { workspaceId: input.workspaceId, recipientKey: recipient.recipientKey },
        orderBy: { createdAt: "desc" },
        select: { teamMember: true },
      });
      if (previous?.teamMember && previous.teamMember.status !== WorkspaceTeamMemberStatus.active) {
        teamMember = previous.teamMember;
      }
    }

    const teamData = {
      memberType: targetUser ? WorkspaceTeamMemberType.registered : WorkspaceTeamMemberType.external,
      userId: targetUser?.id ?? null,
      displayName,
      avatarUrl: avatarUrl ?? normalizePublicImageUrl(targetUser?.avatar) ?? null,
      publicTitle,
      publicBio,
      portfolioUrl,
      websiteUrl,
      publicVisible: false,
      consentVisible: false,
      managerVisible: true,
      status: WorkspaceTeamMemberStatus.pending,
      consentAt: null,
    };
    teamMember = teamMember
      ? await tx.workspaceTeamMember.update({ where: { id: teamMember.id }, data: teamData })
      : await tx.workspaceTeamMember.create({ data: { workspaceId: input.workspaceId, ...teamData } });

    const invite = await tx.workspaceCollaborationInvite.create({
      data: {
        workspaceId: input.workspaceId,
        teamMemberId: teamMember.id,
        invitedByUserId: input.actorUserId,
        targetUserId: targetUser?.id ?? null,
        email: recipient.isEmail ? recipient.identifier : null,
        phone: recipient.isEmail ? null : recipient.identifier,
        recipientKey: recipient.recipientKey,
        accessRole,
        tokenHash: tokenHash(rawToken),
        expiresAt,
      },
    });
    return { invite, teamMember };
    });
  } catch (error) {
    const code = error && typeof error === "object" && "code" in error ? String((error as { code?: unknown }).code ?? "") : "";
    if (code === "P2002") {
      throw new CollaborationInviteError("INVITE_ALREADY_PENDING", "برای این همکار یک دعوت فعال وجود دارد.", 409);
    }
    throw error;
  }

  let deliveryStatus: "delivered" | "failed" = "failed";
  try {
    const delivered = await deliverInvitation({
      inviteId: created.invite.id,
      workspaceName: workspace.displayName,
      targetUserId: targetUser?.id ?? null,
      targetEmail: targetUser?.emailVerifiedAt ? targetUser.email : recipient.isEmail ? recipient.identifier : null,
      targetPhone: !recipient.isEmail ? recipient.identifier : null,
      rawToken,
    });
    deliveryStatus = delivered ? "delivered" : "failed";
  } catch (error) {
    console.error("Collaboration invite delivery failed", {
      inviteId: created.invite.id,
      workspaceId: input.workspaceId,
      error: error instanceof Error ? error.message : String(error),
    });
  }

  // The raw magic token is intentionally never returned to the inviter. For an
  // external recipient, possession of that token is the consent credential.
  return {
    id: created.invite.id,
    teamMemberId: created.teamMember.id,
    status: created.invite.status,
    expiresAt: created.invite.expiresAt,
    deliveryStatus,
    targetRegistered: Boolean(targetUser),
  };
}

function publicInviteView(invite: {
  id: string;
  status: WorkspaceCollaborationInviteStatus;
  expiresAt: Date;
  accessRole: WorkspaceMemberRole | null;
  workspace: { displayName: string; slug: string };
  teamMember: { displayName: string; publicTitle: string; publicBio: string | null; avatarUrl: string | null; portfolioUrl: string | null; websiteUrl: string | null };
}) {
  return {
    id: invite.id,
    status: invite.status,
    expiresAt: invite.expiresAt.toISOString(),
    workspace: { displayName: invite.workspace.displayName, slug: invite.workspace.slug },
    collaborator: {
      displayName: invite.teamMember.displayName,
      publicTitle: invite.teamMember.publicTitle,
      publicBio: invite.teamMember.publicBio,
      avatarUrl: invite.teamMember.avatarUrl,
      portfolioUrl: invite.teamMember.portfolioUrl,
      websiteUrl: invite.teamMember.websiteUrl,
    },
    requestsWorkspaceAccess: Boolean(invite.accessRole),
    accessRole: invite.accessRole,
  };
}

async function loadInviteForResponse(id: string) {
  const invite = await prisma.workspaceCollaborationInvite.findUnique({
    where: { id },
    include: {
      workspace: { select: { displayName: true, slug: true, status: true } },
      teamMember: { select: { id: true, displayName: true, publicTitle: true, publicBio: true, avatarUrl: true, portfolioUrl: true, websiteUrl: true, status: true } },
    },
  });
  if (!invite || invite.workspace.status !== "active") return null;
  if (invite.status === WorkspaceCollaborationInviteStatus.pending && invite.expiresAt <= new Date()) {
    await prisma.$transaction([
      prisma.workspaceCollaborationInvite.updateMany({
        where: { id: invite.id, status: WorkspaceCollaborationInviteStatus.pending },
        data: { status: WorkspaceCollaborationInviteStatus.expired },
      }),
      prisma.workspaceTeamMember.updateMany({
        where: { id: invite.teamMemberId, status: WorkspaceTeamMemberStatus.pending },
        data: { status: WorkspaceTeamMemberStatus.expired, publicVisible: false, consentVisible: false },
      }),
    ]);
    return null;
  }
  return invite;
}

async function sessionUserMatchesRecipient(userId: string | null | undefined, invite: { targetUserId: string | null; email: string | null; phone: string | null }) {
  if (!userId) return false;
  if (invite.targetUserId) return invite.targetUserId === userId;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true, status: true },
  });
  if (!user || user.status !== "active") return false;
  if (invite.email && user.emailVerifiedAt && user.email?.toLowerCase() === invite.email.toLowerCase()) return true;
  if (invite.phone && user.phoneVerifiedAt && user.phone === invite.phone) return true;
  return false;
}

async function authorizeInviteResponse(input: { id: string; sessionUserId?: string | null; rawToken?: string | null }) {
  const invite = await loadInviteForResponse(input.id);
  if (!invite || invite.status !== WorkspaceCollaborationInviteStatus.pending) {
    throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
  }

  const sessionMatches = await sessionUserMatchesRecipient(input.sessionUserId, invite);
  if (invite.targetUserId) {
    if (!sessionMatches) throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
    return { invite, matchedUserId: input.sessionUserId! };
  }
  if (sessionMatches) return { invite, matchedUserId: input.sessionUserId! };

  const rawToken = String(input.rawToken ?? "").trim();
  if (!rawToken || !inviteTokenMatches(rawToken, invite)) {
    throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
  }
  return { invite, matchedUserId: null };
}

async function assertFreshMatchedRecipient(
  tx: Prisma.TransactionClient,
  invite: { targetUserId: string | null; email: string | null; phone: string | null },
  matchedUserId: string,
) {
  const user = await tx.user.findUnique({
    where: { id: matchedUserId },
    select: { id: true, status: true, email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true, mergedIntoUserId: true },
  });
  if (!user || user.status !== "active" || user.mergedIntoUserId) {
    throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
  }
  if (invite.targetUserId) {
    if (invite.targetUserId !== matchedUserId) throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
    return;
  }
  const emailMatches = Boolean(invite.email && user.emailVerifiedAt && user.email?.toLowerCase() === invite.email.toLowerCase());
  const phoneMatches = Boolean(invite.phone && user.phoneVerifiedAt && user.phone === invite.phone);
  if (!emailMatches && !phoneMatches) throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
}

export async function inspectCollaborationInvite(input: { id: string; sessionUserId?: string | null; rawToken?: string | null }) {
  const { invite } = await authorizeInviteResponse(input);
  return publicInviteView(invite);
}

export async function acceptCollaborationInvite(input: { id: string; sessionUserId?: string | null; rawToken?: string | null }) {
  const authorized = await authorizeInviteResponse(input);
  if (authorized.invite.accessRole && !authorized.matchedUserId) {
    throw new CollaborationInviteError(
      "REGISTRATION_REQUIRED",
      "برای پذیرش دعوتی که دسترسی داخلی دارد، ابتدا با همان ایمیل یا شماره وارد رواج شو.",
      409,
    );
  }

  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const invite = await tx.workspaceCollaborationInvite.findUnique({ where: { id: input.id } });
    if (!invite || invite.status !== WorkspaceCollaborationInviteStatus.pending || invite.expiresAt <= now) {
      throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
    }
    if (authorized.matchedUserId) {
      await assertFreshMatchedRecipient(tx, invite, authorized.matchedUserId);
    } else {
      const rawToken = String(input.rawToken ?? "").trim();
      if (!rawToken || !inviteTokenMatches(rawToken, invite)) {
        throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت معتبر نیست یا دیگر فعال نیست.", 404);
      }
    }

    let finalTeamMemberId = invite.teamMemberId;
    if (authorized.matchedUserId) {
      const duplicate = await tx.workspaceTeamMember.findUnique({
        where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId: authorized.matchedUserId } },
      });
      if (duplicate && duplicate.id !== invite.teamMemberId) {
        if (duplicate.status === WorkspaceTeamMemberStatus.active) {
          throw new CollaborationInviteError("ALREADY_TEAM_MEMBER", "این کاربر هم‌زمان به عضو فعال تیم تبدیل شده است؛ دعوت تازه‌ای لازم نیست.", 409);
        }
        const invited = await tx.workspaceTeamMember.findUnique({ where: { id: invite.teamMemberId } });
        if (!invited) throw new CollaborationInviteError("TEAM_MEMBER_MISSING", "رکورد همکار پیدا نشد.", 409);
        await tx.workspaceTeamMember.update({
          where: { id: duplicate.id },
          data: {
            memberType: WorkspaceTeamMemberType.registered,
            userId: authorized.matchedUserId,
            displayName: invited.displayName,
            avatarUrl: invited.avatarUrl ?? duplicate.avatarUrl,
            publicTitle: invited.publicTitle,
            publicBio: invited.publicBio,
            portfolioUrl: invited.portfolioUrl,
            websiteUrl: invited.websiteUrl,
            status: WorkspaceTeamMemberStatus.active,
            consentAt: now,
            publicVisible: true,
            consentVisible: true,
            managerVisible: true,
          },
        });
        await tx.workspaceCollaborationInvite.updateMany({
          where: { teamMemberId: invite.teamMemberId },
          data: { teamMemberId: duplicate.id },
        });
        await tx.workspaceTeamMember.delete({ where: { id: invite.teamMemberId } });
        finalTeamMemberId = duplicate.id;
      } else {
        await tx.workspaceTeamMember.update({
          where: { id: invite.teamMemberId },
          data: {
            memberType: WorkspaceTeamMemberType.registered,
            userId: authorized.matchedUserId,
            status: WorkspaceTeamMemberStatus.active,
            consentAt: now,
            publicVisible: true,
            consentVisible: true,
            managerVisible: true,
          },
        });
      }

      if (invite.accessRole) {
        const existingMembership = await tx.workspaceMember.findUnique({
          where: { workspaceId_userId: { workspaceId: invite.workspaceId, userId: authorized.matchedUserId } },
        });
        if (!existingMembership) {
          await tx.workspaceMember.create({
            data: { workspaceId: invite.workspaceId, userId: authorized.matchedUserId, role: invite.accessRole },
          });
        } else if (existingMembership.status !== "active" && existingMembership.role !== WorkspaceMemberRole.owner) {
          await tx.workspaceMember.update({
            where: { id: existingMembership.id },
            data: { status: "active", role: invite.accessRole },
          });
        }
        // Never silently downgrade/change an already-active permission role.
      }
    } else {
      await tx.workspaceTeamMember.update({
        where: { id: invite.teamMemberId },
        data: { status: WorkspaceTeamMemberStatus.active, consentAt: now, publicVisible: true, consentVisible: true, managerVisible: true },
      });
    }

    const acceptedTokenHash = authorized.matchedUserId ? invite.tokenHash : tokenHash(String(input.rawToken ?? "").trim());
    const claimed = await tx.workspaceCollaborationInvite.updateMany({
      where: { id: invite.id, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { gt: now } },
      data: { status: WorkspaceCollaborationInviteStatus.accepted, acceptedAt: now, teamMemberId: finalTeamMemberId, tokenHash: acceptedTokenHash, nextTokenHash: null },
    });
    if (claimed.count !== 1) throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت دیگر فعال نیست.", 409);
    return { workspaceId: invite.workspaceId, teamMemberId: finalTeamMemberId, invitedByUserId: invite.invitedByUserId, grantedAccess: Boolean(invite.accessRole && authorized.matchedUserId) };
  });

  await dbCreateNotification({
    userId: result.invitedByUserId,
    type: "workspace_invite",
    title: "دعوت همکاری پذیرفته شد",
    body: "همکار دعوت‌شده حضور خود را در تیم تأیید کرد.",
    targetHref: "/me/workspaces",
    dedupeKey: `workspace-collaboration-accepted:${input.id}`,
  }).catch(() => null);

  return result;
}

export async function declineCollaborationInvite(input: { id: string; sessionUserId?: string | null; rawToken?: string | null }) {
  const authorized = await authorizeInviteResponse(input);
  const now = new Date();
  const result = await prisma.$transaction(async (tx) => {
    const fresh = await tx.workspaceCollaborationInvite.findUnique({ where: { id: authorized.invite.id } });
    if (!fresh || fresh.status !== WorkspaceCollaborationInviteStatus.pending || fresh.expiresAt <= now) {
      throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت دیگر فعال نیست.", 409);
    }
    if (authorized.matchedUserId) {
      await assertFreshMatchedRecipient(tx, fresh, authorized.matchedUserId);
    } else {
      const rawToken = String(input.rawToken ?? "").trim();
      if (!rawToken || !inviteTokenMatches(rawToken, fresh)) {
        throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت دیگر فعال نیست.", 404);
      }
    }
    const claimed = await tx.workspaceCollaborationInvite.updateMany({
      where: { id: authorized.invite.id, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { gt: now } },
      data: { status: WorkspaceCollaborationInviteStatus.declined, declinedAt: now, nextTokenHash: null },
    });
    if (claimed.count !== 1) throw new CollaborationInviteError("INVITE_NOT_FOUND", "این دعوت دیگر فعال نیست.", 409);
    await tx.workspaceTeamMember.updateMany({
      where: { id: authorized.invite.teamMemberId, status: WorkspaceTeamMemberStatus.pending },
      data: { status: WorkspaceTeamMemberStatus.declined, publicVisible: false, consentVisible: false },
    });
    return { invitedByUserId: authorized.invite.invitedByUserId };
  });
  await dbCreateNotification({
    userId: result.invitedByUserId,
    type: "workspace_invite",
    title: "دعوت همکاری رد شد",
    body: "همکار دعوت‌شده این دعوت را نپذیرفت.",
    targetHref: "/me/workspaces",
    dedupeKey: `workspace-collaboration-declined:${input.id}`,
  }).catch(() => null);
  return { ok: true };
}

export async function listManagedCollaborationInvites(actorUserId: string, workspaceId: string) {
  await assertWorkspaceMemberAdminAccess(actorUserId, workspaceId);
  const expired = await prisma.workspaceCollaborationInvite.findMany({
    where: { workspaceId, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { lte: new Date() } },
    select: { id: true, teamMemberId: true },
  });
  if (expired.length) {
    await prisma.$transaction([
      prisma.workspaceCollaborationInvite.updateMany({
        where: { id: { in: expired.map((item) => item.id) }, status: WorkspaceCollaborationInviteStatus.pending },
        data: { status: WorkspaceCollaborationInviteStatus.expired },
      }),
      prisma.workspaceTeamMember.updateMany({
        where: { id: { in: expired.map((item) => item.teamMemberId) }, status: WorkspaceTeamMemberStatus.pending },
        data: { status: WorkspaceTeamMemberStatus.expired, publicVisible: false, consentVisible: false },
      }),
    ]);
  }
  const invites = await prisma.workspaceCollaborationInvite.findMany({
    where: { workspaceId },
    include: { teamMember: { select: { displayName: true, publicTitle: true, status: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return invites.map((invite) => ({
    id: invite.id,
    status: invite.status,
    recipient: invite.email ?? invite.phone ?? "",
    accessRole: invite.accessRole,
    expiresAt: invite.expiresAt.toISOString(),
    lastDeliveredAt: invite.lastDeliveredAt?.toISOString() ?? null,
    deliveryAttempts: invite.deliveryAttempts,
    teamMember: invite.teamMember,
  }));
}

export async function resendCollaborationInvite(actorUserId: string, workspaceId: string, inviteId: string) {
  await assertWorkspaceMemberAdminAccess(actorUserId, workspaceId);
  await assertWorkspaceDeliveryBudget(workspaceId);
  const invite = await prisma.workspaceCollaborationInvite.findFirst({
    where: { id: inviteId, workspaceId },
    include: { workspace: { select: { displayName: true, status: true } }, targetUser: { select: { id: true, email: true, emailVerifiedAt: true } } },
  });
  if (!invite || invite.status !== WorkspaceCollaborationInviteStatus.pending || invite.workspace.status !== "active") {
    throw new CollaborationInviteError("INVITE_NOT_FOUND", "دعوت فعال پیدا نشد.", 404);
  }
  if (invite.expiresAt <= new Date()) {
    await prisma.$transaction([
      prisma.workspaceCollaborationInvite.update({ where: { id: invite.id }, data: { status: WorkspaceCollaborationInviteStatus.expired } }),
      prisma.workspaceTeamMember.updateMany({ where: { id: invite.teamMemberId, status: WorkspaceTeamMemberStatus.pending }, data: { status: WorkspaceTeamMemberStatus.expired } }),
    ]);
    throw new CollaborationInviteError("INVITE_EXPIRED", "این دعوت منقضی شده است؛ دعوت تازه بساز.", 409);
  }
  if (invite.deliveryAttempts >= MAX_DELIVERY_ATTEMPTS) {
    throw new CollaborationInviteError("DELIVERY_BUDGET_EXHAUSTED", "سقف ارسال مجدد این دعوت پر شده است.", 429);
  }
  if (invite.lastDeliveryAttemptAt && Date.now() - invite.lastDeliveryAttemptAt.getTime() < DELIVERY_COOLDOWN_MS) {
    const retryAfter = Math.ceil((DELIVERY_COOLDOWN_MS - (Date.now() - invite.lastDeliveryAttemptAt.getTime())) / 1000);
    throw new CollaborationInviteError("RESEND_COOLDOWN", `برای ارسال مجدد ${retryAfter} ثانیه صبر کن.`, 429);
  }

  const rawToken = makeRawToken();
  const stagedHash = tokenHash(rawToken);
  const claimBefore = new Date(Date.now() - DELIVERY_COOLDOWN_MS);
  const renewedExpiresAt = new Date(Date.now() + INVITE_TTL_MS);
  const claimed = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`collaboration-invite:workspace:${workspaceId}`}))`;
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`collaboration-invite:resend:${invite.id}`}))`;
    const dayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const aggregate = await tx.workspaceCollaborationInvite.aggregate({
      where: { workspaceId, lastDeliveryAttemptAt: { gte: dayAgo } },
      _sum: { deliveryAttempts: true },
    });
    if ((aggregate._sum.deliveryAttempts ?? 0) >= WORKSPACE_DAILY_DELIVERY_BUDGET) {
      throw new CollaborationInviteError("WORKSPACE_DELIVERY_BUDGET", "سقف ارسال دعوت این فضای کاری در ۲۴ ساعت اخیر پر شده است.", 429);
    }
    return tx.workspaceCollaborationInvite.updateMany({
      where: {
        id: invite.id,
        status: WorkspaceCollaborationInviteStatus.pending,
        deliveryAttempts: { lt: MAX_DELIVERY_ATTEMPTS },
        OR: [{ lastDeliveryAttemptAt: null }, { lastDeliveryAttemptAt: { lte: claimBefore } }],
      },
      data: {
        // Keep the currently working token valid until the newly generated link
        // is actually delivered. Both hashes are accepted during this short
        // hand-off window, so a provider failure never burns the old link.
        nextTokenHash: stagedHash,
        expiresAt: renewedExpiresAt,
        deliveryAttempts: { increment: 1 },
        lastDeliveryAttemptAt: new Date(),
      },
    });
  });
  if (claimed.count !== 1) {
    throw new CollaborationInviteError("RESEND_COOLDOWN", "ارسال مجدد هنوز مجاز نیست یا سقف ارسال پر شده است.", 429);
  }
  const delivered = await deliverInvitation({
    inviteId: invite.id,
    workspaceName: invite.workspace.displayName,
    targetUserId: invite.targetUserId,
    targetEmail: invite.targetUser?.emailVerifiedAt ? invite.targetUser.email : invite.email,
    targetPhone: invite.phone,
    rawToken,
    attemptAlreadyClaimed: true,
  });
  if (delivered) {
    await prisma.workspaceCollaborationInvite.updateMany({
      where: { id: invite.id, status: WorkspaceCollaborationInviteStatus.pending, nextTokenHash: stagedHash },
      data: { tokenHash: stagedHash, nextTokenHash: null },
    });
  }
  // If delivery is unknown/failed, nextTokenHash intentionally remains valid
  // alongside the old token: neither a previously delivered link nor a link
  // that may have left the provider during a timeout is invalidated.
  return { ok: true, deliveryStatus: delivered ? "delivered" as const : "failed" as const };
}

export async function revokeCollaborationInvite(actorUserId: string, workspaceId: string, inviteId: string) {
  await assertWorkspaceMemberAdminAccess(actorUserId, workspaceId);
  const invite = await prisma.workspaceCollaborationInvite.findFirst({ where: { id: inviteId, workspaceId } });
  if (!invite || invite.status !== WorkspaceCollaborationInviteStatus.pending) {
    throw new CollaborationInviteError("INVITE_NOT_FOUND", "دعوت فعال پیدا نشد.", 404);
  }
  const now = new Date();
  await prisma.$transaction(async (tx) => {
    const claimed = await tx.workspaceCollaborationInvite.updateMany({
      where: { id: invite.id, workspaceId, status: WorkspaceCollaborationInviteStatus.pending, expiresAt: { gt: now } },
      data: { status: WorkspaceCollaborationInviteStatus.revoked, revokedAt: now, nextTokenHash: null },
    });
    if (claimed.count !== 1) throw new CollaborationInviteError("INVITE_NOT_FOUND", "دعوت دیگر فعال نیست.", 409);
    await tx.workspaceTeamMember.updateMany({
      where: { id: invite.teamMemberId, status: WorkspaceTeamMemberStatus.pending },
      data: { status: WorkspaceTeamMemberStatus.revoked, publicVisible: false, consentVisible: false },
    });
  });
  return { ok: true };
}

export function collaborationInviteErrorResponse(error: unknown) {
  if (error instanceof CollaborationInviteError) {
    return { status: error.httpStatus, body: { message: error.message, code: error.code } };
  }
  const message = error instanceof Error ? error.message : "عملیات دعوت همکاری ناموفق بود.";
  if (message.includes("WORKSPACE_MEMBER_ADMIN_FORBIDDEN")) {
    return { status: 403, body: { message: "اجازه مدیریت اعضای این فضای کاری را نداری.", code: "FORBIDDEN" } };
  }
  return { status: 500, body: { message: "عملیات دعوت همکاری موقتاً ناموفق بود.", code: "INTERNAL_ERROR" } };
}

/**
 * When an external collaborator later verifies the invited email/phone in a
 * Ravaj account, link the already-consented public team row to that account.
 * This never publishes a UserPublicProfile; personal-profile visibility stays
 * opt-in and is handled separately in Phase 3.
 */
export async function claimExternalTeamMembershipsForUser(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, emailVerifiedAt: true, phone: true, phoneVerifiedAt: true, status: true },
  });
  if (!user || user.status !== "active") return { claimed: 0 };

  const recipientKeys: string[] = [];
  if (user.email && user.emailVerifiedAt) {
    recipientKeys.push(crypto.createHash("sha256").update(`email:${user.email.toLowerCase()}`).digest("hex"));
  }
  if (user.phone && user.phoneVerifiedAt) {
    recipientKeys.push(crypto.createHash("sha256").update(`phone:${user.phone}`).digest("hex"));
  }
  if (!recipientKeys.length) return { claimed: 0 };

  const candidates = await prisma.workspaceCollaborationInvite.findMany({
    where: {
      recipientKey: { in: recipientKeys },
      status: WorkspaceCollaborationInviteStatus.accepted,
      teamMember: { memberType: WorkspaceTeamMemberType.external, userId: null, status: WorkspaceTeamMemberStatus.active },
    },
    select: { id: true, workspaceId: true, teamMemberId: true },
    orderBy: { acceptedAt: "asc" },
  });

  let claimed = 0;
  for (const candidate of candidates) {
    await prisma.$transaction(async (tx) => {
      const external = await tx.workspaceTeamMember.findUnique({ where: { id: candidate.teamMemberId } });
      if (!external || external.memberType !== WorkspaceTeamMemberType.external || external.userId) return;
      const existing = await tx.workspaceTeamMember.findUnique({
        where: { workspaceId_userId: { workspaceId: candidate.workspaceId, userId } },
      });
      if (existing && existing.id !== external.id) {
        if (existing.status !== WorkspaceTeamMemberStatus.active && external.status === WorkspaceTeamMemberStatus.active) {
          await tx.workspaceTeamMember.update({
            where: { id: existing.id },
            data: {
              displayName: external.displayName,
              avatarUrl: external.avatarUrl ?? existing.avatarUrl,
              publicTitle: external.publicTitle,
              publicBio: external.publicBio,
              portfolioUrl: external.portfolioUrl,
              websiteUrl: external.websiteUrl,
              status: WorkspaceTeamMemberStatus.active,
              consentAt: external.consentAt,
              publicVisible: external.publicVisible,
              consentVisible: external.consentVisible,
              managerVisible: external.managerVisible,
            },
          });
        }
        await tx.workspaceCollaborationInvite.updateMany({ where: { teamMemberId: external.id }, data: { teamMemberId: existing.id, targetUserId: userId } });
        await tx.workspaceTeamMember.delete({ where: { id: external.id } });
      } else {
        await tx.workspaceTeamMember.update({
          where: { id: external.id },
          data: { memberType: WorkspaceTeamMemberType.registered, userId },
        });
        await tx.workspaceCollaborationInvite.updateMany({ where: { teamMemberId: external.id }, data: { targetUserId: userId } });
      }
      claimed += 1;
    });
  }
  return { claimed };
}

/** External collaborators can revisit the original magic-link to review or
 * withdraw their own public-team consent after accepting. The raw token is
 * never stored server-side and remains the sole credential for this operation.
 */
export async function manageExternalCollaborationVisibility(input: { id: string; rawToken?: string | null; visible?: boolean }) {
  const rawToken = String(input.rawToken ?? "").trim();
  if (!rawToken) throw new CollaborationInviteError("INVITE_NOT_FOUND", "لینک امن همکاری معتبر نیست.", 404);
  const invite = await prisma.workspaceCollaborationInvite.findUnique({
    where: { id: input.id },
    select: {
      id: true,
      status: true,
      targetUserId: true,
      tokenHash: true,
      nextTokenHash: true,
      teamMember: {
        select: {
          id: true,
          status: true,
          consentAt: true,
          consentVisible: true,
          managerVisible: true,
          publicVisible: true,
          displayName: true,
          publicTitle: true,
          portfolioUrl: true,
          websiteUrl: true,
          workspace: { select: { displayName: true, slug: true } },
        },
      },
    },
  });
  if (!invite || invite.status !== WorkspaceCollaborationInviteStatus.accepted || invite.targetUserId || !inviteTokenMatches(rawToken, invite)) {
    throw new CollaborationInviteError("INVITE_NOT_FOUND", "لینک امن همکاری معتبر نیست.", 404);
  }
  if (invite.teamMember.status !== WorkspaceTeamMemberStatus.active || !invite.teamMember.consentAt) {
    throw new CollaborationInviteError("TEAM_MEMBER_NOT_FOUND", "همکاری فعال پیدا نشد.", 404);
  }
  if (typeof input.visible === "boolean") {
    const updated = await prisma.workspaceTeamMember.update({
      where: { id: invite.teamMember.id },
      data: {
        consentVisible: input.visible,
        publicVisible: Boolean(input.visible && invite.teamMember.managerVisible),
      },
      select: { consentVisible: true, managerVisible: true, publicVisible: true },
    });
    return { ...updated, workspace: invite.teamMember.workspace, collaborator: { displayName: invite.teamMember.displayName, publicTitle: invite.teamMember.publicTitle } };
  }
  return {
    consentVisible: invite.teamMember.consentVisible,
    managerVisible: invite.teamMember.managerVisible,
    publicVisible: invite.teamMember.publicVisible,
    workspace: invite.teamMember.workspace,
    collaborator: {
      displayName: invite.teamMember.displayName,
      publicTitle: invite.teamMember.publicTitle,
      portfolioUrl: invite.teamMember.portfolioUrl,
      websiteUrl: invite.teamMember.websiteUrl,
    },
  };
}
