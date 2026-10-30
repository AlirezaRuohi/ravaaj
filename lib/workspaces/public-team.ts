import { databaseFailure } from "@/lib/db/error-policy";
import { Prisma, WorkspaceMemberRole, WorkspaceTeamMemberStatus, WorkspaceTeamMemberType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { cleanPublicMultilineText, cleanPublicText, normalizePublicHttpUrl, PUBLIC_PROFILE_LIMITS } from "@/lib/public-profiles/validation";
import { assertWorkspaceMemberAdminAccess } from "@/lib/workspaces/service";
import { validatePublicTeamMemberInput } from "@/lib/validation/profile-input-validation";

export class PublicTeamError extends Error {
  constructor(public code: string, message: string, public httpStatus = 400) {
    super(message);
    this.name = "PublicTeamError";
  }
}

const PUBLIC_ORDER_MAX = 10_000;

async function assertAdminInTx(tx: Prisma.TransactionClient, actorUserId: string, workspaceId: string) {
  const membership = await tx.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: actorUserId } },
    select: { role: true, status: true, workspace: { select: { status: true } } },
  });
  const allowed = new Set<WorkspaceMemberRole>([WorkspaceMemberRole.owner, WorkspaceMemberRole.admin]);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active" || !allowed.has(membership.role)) {
    throw new PublicTeamError("FORBIDDEN", "اجازه مدیریت تیم عمومی این فضای کاری را نداری.", 403);
  }
}

function normalizeOrder(value: unknown) {
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isInteger(number) || number < 0 || number > PUBLIC_ORDER_MAX) {
    throw new PublicTeamError("INVALID_ORDER", "ترتیب نمایش عضو معتبر نیست.");
  }
  return number;
}

export async function listManagedPublicTeamMembers(actorUserId: string, workspaceId: string) {
  await assertWorkspaceMemberAdminAccess(actorUserId, workspaceId);
  const members = await prisma.workspaceTeamMember.findMany({
    where: { workspaceId, status: WorkspaceTeamMemberStatus.active },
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
      status: true,
      consentAt: true,
      consentVisible: true,
      managerVisible: true,
      publicOrder: true,
      user: { select: { username: true, publicProfile: { select: { visibility: true } } } },
    },
  });
  return members.map((member) => {
    const registeredUsername = member.user?.username ?? null;
    const registeredProfilePublic = member.user?.publicProfile?.visibility === "public";
    const destination = registeredProfilePublic && registeredUsername
      ? { kind: "internal" as const, href: `/people/${encodeURIComponent(registeredUsername)}` }
      : member.portfolioUrl
        ? { kind: "portfolio" as const, href: member.portfolioUrl }
        : member.websiteUrl
          ? { kind: "website" as const, href: member.websiteUrl }
          : null;
    return {
      ...member,
      consentAt: member.consentAt?.toISOString() ?? null,
      effectivelyVisible: member.status === WorkspaceTeamMemberStatus.active && Boolean(member.consentAt) && member.consentVisible && member.managerVisible,
      registeredUsername,
      registeredProfilePublic,
      destination,
      user: undefined,
    };
  });
}

export async function updateManagedPublicTeamMember(input: {
  actorUserId: string;
  workspaceId: string;
  memberId: string;
  displayName?: unknown;
  publicTitle?: unknown;
  publicBio?: unknown;
  portfolioUrl?: unknown;
  websiteUrl?: unknown;
  managerVisible?: unknown;
  publicOrder?: unknown;
  remove?: boolean;
}) {
  const validationIssue = validatePublicTeamMemberInput(input as unknown as Record<string, unknown>)[0];
  if (validationIssue) throw new PublicTeamError("INVALID_INPUT", validationIssue.message);
  return prisma.$transaction(async (tx) => {
    await assertAdminInTx(tx, input.actorUserId, input.workspaceId);
    if (input.remove) {
      const removed = await tx.workspaceTeamMember.updateMany({
        where: { id: input.memberId, workspaceId: input.workspaceId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
        data: { status: WorkspaceTeamMemberStatus.revoked, managerVisible: false, consentVisible: false, externalConsentTokenHash: null },
      });
      if (removed.count !== 1) throw new PublicTeamError("TEAM_MEMBER_NOT_FOUND", "عضو فعال تیم پیدا نشد.", 404);
      return { id: input.memberId, status: WorkspaceTeamMemberStatus.revoked, removed: true };
    }

    const data: {
      displayName?: string;
      publicTitle?: string;
      publicBio?: string | null;
      portfolioUrl?: string | null;
      websiteUrl?: string | null;
      managerVisible?: boolean;
      publicOrder?: number;
    } = {};
    if (input.displayName !== undefined) {
      if (typeof input.displayName !== "string") throw new PublicTeamError("INVALID_DISPLAY_NAME", "نام عمومی عضو معتبر نیست.");
      const displayName = cleanPublicText(input.displayName, PUBLIC_PROFILE_LIMITS.displayName);
      if (!displayName) throw new PublicTeamError("DISPLAY_NAME_REQUIRED", "نام عمومی عضو نمی‌تواند خالی باشد.");
      data.displayName = displayName;
    }
    if (input.publicTitle !== undefined) {
      if (typeof input.publicTitle !== "string") throw new PublicTeamError("INVALID_PUBLIC_TITLE", "عنوان عمومی همکار معتبر نیست.");
      const publicTitle = cleanPublicText(input.publicTitle, PUBLIC_PROFILE_LIMITS.headline);
      if (!publicTitle) throw new PublicTeamError("PUBLIC_TITLE_REQUIRED", "عنوان عمومی همکار نمی‌تواند خالی باشد.");
      data.publicTitle = publicTitle;
    }
    if (input.publicBio !== undefined) {
      if (input.publicBio !== null && typeof input.publicBio !== "string") throw new PublicTeamError("INVALID_PUBLIC_BIO", "معرفی عمومی همکار معتبر نیست.");
      data.publicBio = cleanPublicMultilineText(input.publicBio, PUBLIC_PROFILE_LIMITS.bio);
    }
    if (input.portfolioUrl !== undefined) {
      if (input.portfolioUrl !== null && typeof input.portfolioUrl !== "string") throw new PublicTeamError("INVALID_PORTFOLIO_URL", "لینک نمونه‌کار معتبر نیست.");
      const portfolioUrl = normalizePublicHttpUrl(input.portfolioUrl);
      if (typeof input.portfolioUrl === "string" && input.portfolioUrl.trim() && !portfolioUrl) {
        throw new PublicTeamError("INVALID_PORTFOLIO_URL", "لینک نمونه‌کار باید یک آدرس وب معتبر باشد.");
      }
      data.portfolioUrl = portfolioUrl;
    }
    if (input.websiteUrl !== undefined) {
      if (input.websiteUrl !== null && typeof input.websiteUrl !== "string") throw new PublicTeamError("INVALID_WEBSITE_URL", "وب‌سایت معتبر نیست.");
      const websiteUrl = normalizePublicHttpUrl(input.websiteUrl);
      if (typeof input.websiteUrl === "string" && input.websiteUrl.trim() && !websiteUrl) {
        throw new PublicTeamError("INVALID_WEBSITE_URL", "وب‌سایت باید یک آدرس وب معتبر باشد.");
      }
      data.websiteUrl = websiteUrl;
    }
    if (input.managerVisible !== undefined) {
      if (typeof input.managerVisible !== "boolean") throw new PublicTeamError("INVALID_MANAGER_VISIBILITY", "وضعیت نمایش مدیر معتبر نیست.");
      data.managerVisible = input.managerVisible;
    }
    if (input.publicOrder !== undefined) data.publicOrder = normalizeOrder(input.publicOrder);
    if (!Object.keys(data).length) throw new PublicTeamError("NO_CHANGES", "تغییری برای ذخیره ارسال نشده است.");

    const claimed = await tx.workspaceTeamMember.updateMany({
      where: { id: input.memberId, workspaceId: input.workspaceId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
      data,
    });
    if (claimed.count !== 1) throw new PublicTeamError("TEAM_MEMBER_NOT_ACTIVE", "فقط عضو تأییدشده قابل مدیریت عمومی است.", 409);
    const updated = await tx.workspaceTeamMember.findUnique({
      where: { id: input.memberId },
      select: { id: true, status: true, displayName: true, publicTitle: true, publicBio: true, portfolioUrl: true, websiteUrl: true, consentVisible: true, managerVisible: true, publicOrder: true, consentAt: true },
    });
    if (!updated) throw new PublicTeamError("TEAM_MEMBER_NOT_FOUND", "عضو تیم پیدا نشد.", 404);
    return { ...updated, effectivelyVisible: Boolean(updated.consentAt) && updated.consentVisible && updated.managerVisible };
  });
}

export async function listMyPublicTeamMemberships(userId: string) {
  const rows = await prisma.workspaceTeamMember.findMany({
    where: { userId, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: {
      id: true,
      displayName: true,
      publicTitle: true,
      consentVisible: true,
      managerVisible: true,
      publicOrder: true,
      workspace: { select: { id: true, slug: true, displayName: true, status: true } },
    },
  });
  return rows.map((row) => ({ ...row, effectivelyVisible: row.consentVisible && row.managerVisible && row.workspace.status === "active" }));
}

export async function updateMyPublicTeamConsent(userId: string, memberId: string, visible: boolean) {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.workspaceTeamMember.updateMany({
      where: { id: memberId, userId, memberType: WorkspaceTeamMemberType.registered, status: WorkspaceTeamMemberStatus.active, consentAt: { not: null } },
      data: { consentVisible: visible },
    });
    if (claimed.count !== 1) throw new PublicTeamError("TEAM_MEMBER_NOT_FOUND", "همکاری فعال پیدا نشد.", 404);
    const updated = await tx.workspaceTeamMember.findUnique({
      where: { id: memberId },
      select: { id: true, consentVisible: true, managerVisible: true, workspace: { select: { slug: true, status: true } } },
    });
    if (!updated) throw new PublicTeamError("TEAM_MEMBER_NOT_FOUND", "همکاری فعال پیدا نشد.", 404);
    return {
      id: updated.id,
      consentVisible: updated.consentVisible,
      managerVisible: updated.managerVisible,
      effectivelyVisible: updated.consentVisible && updated.managerVisible && updated.workspace.status === "active",
      workspaceSlug: updated.workspace.slug,
    };
  });
}

export function publicTeamErrorResponse(error: unknown) {
  if (error instanceof PublicTeamError) return { status: error.httpStatus, body: { message: error.message, code: error.code } };
  const failure = databaseFailure(error);
  if (failure) return failure;
  const message = error instanceof Error ? error.message : "عملیات تیم عمومی ناموفق بود.";
  if (message.includes("WORKSPACE_MEMBER_ADMIN_FORBIDDEN") || message.includes("WORKSPACE_MEMBERS_FORBIDDEN") || (error && typeof error === "object" && "code" in error && error.code === "WORKSPACE_MEMBERS_FORBIDDEN")) {
    return { status: 403, body: { message: "اجازه مدیریت تیم عمومی این فضای کاری را نداری.", code: "FORBIDDEN" } };
  }
  return { status: 500, body: { message: "عملیات تیم عمومی موقتاً ناموفق بود.", code: "INTERNAL_ERROR" } };
}
