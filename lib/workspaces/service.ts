import crypto from "crypto";
import { WorkspaceError } from "@/lib/workspaces/errors";
import { OrganizationType, Prisma, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { normalizeIranPhone } from "@/lib/auth/phone";
import { canManageWorkspaceContent, canManageWorkspaceFinance, canManageWorkspaceMembers, type WorkspaceSummary } from "@/lib/workspaces/types";
import { assertCanReserveWorkspaceMember, WorkspaceQuotaExceededError } from "@/lib/revenue/quotas";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { acquireTransactionAdvisoryLock } from "@/lib/db/advisory-lock";

const ORGANIZATION_TYPES = new Set<OrganizationType>([
  OrganizationType.startup,
  OrganizationType.company,
  OrganizationType.brand,
  OrganizationType.team,
  OrganizationType.other,
]);

function clean(value: unknown, max = 160) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

export function normalizeWorkspaceWebsiteUrl(value: unknown) {
  const raw = clean(value, 300);
  if (!raw) return null;
  const candidate = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

export function normalizeWorkspaceSlug(value: unknown) {
  const normalized = clean(value, 64)
    .toLowerCase()
    .replace(/[‌‍‎‏]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/[^\p{L}\p{N}-]+/gu, "")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized.slice(0, 48);
}

function personalWorkspaceId(userId: string) {
  return `ws_personal_${userId}`;
}

async function workspaceSlugTaken(slug: string, db: Prisma.TransactionClient) {
  const workspace = await db.workspace.findUnique({ where: { slug }, select: { id: true } });
  if (workspace) return true;
  try {
    return Boolean(await db.workspaceSlugAlias.findUnique({ where: { slug }, select: { id: true } }));
  } catch (error) {
    // During a rolling additive migration, old databases do not have the alias
    // table yet. Existing workspace creation must keep working until migration deploy.
    if (isDatabaseSchemaDriftError(error)) return false;
    throw error;
  }
}

async function uniqueWorkspaceSlug(preferred: string, fallback: string, db: Prisma.TransactionClient) {
  const base = normalizeWorkspaceSlug(preferred) || normalizeWorkspaceSlug(fallback) || `workspace-${crypto.randomBytes(4).toString("hex")}`;
  let slug = base;
  let suffix = 2;
  while (await workspaceSlugTaken(slug, db)) {
    slug = `${base.slice(0, 42)}-${suffix++}`;
  }
  return slug;
}

export async function ensurePersonalWorkspaceForUser(userId: string, db: Prisma.TransactionClient = prisma as unknown as Prisma.TransactionClient) {
  const existing = await db.workspaceMember.findFirst({
    where: { userId, status: "active", workspace: { type: WorkspaceType.personal, status: "active" } },
    include: { workspace: { include: { organization: true } } },
  });
  if (existing) return existing.workspace;

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, username: true, avatar: true, bio: true, createdAt: true },
  });
  if (!user) throw new WorkspaceError("USER_NOT_FOUND", "حساب کاربری پیدا نشد. دوباره وارد رواج شو.", 401);

  const id = personalWorkspaceId(user.id);
  const foundById = await db.workspace.findUnique({ where: { id } });
  if (foundById) {
    await db.workspaceMember.upsert({
      where: { workspaceId_userId: { workspaceId: foundById.id, userId } },
      create: { workspaceId: foundById.id, userId, role: WorkspaceMemberRole.owner },
      update: { role: WorkspaceMemberRole.owner, status: "active" },
    });
    return foundById;
  }

  const displayName = clean(user.name) || "سازنده رواج";
  const slug = await uniqueWorkspaceSlug(user.username ?? "", `personal-${user.id}`, db);
  return db.workspace.create({
    data: {
      id,
      type: WorkspaceType.personal,
      displayName,
      slug,
      avatar: user.avatar,
      bio: user.bio,
      createdByUserId: user.id,
      createdAt: user.createdAt,
      members: { create: { userId: user.id, role: WorkspaceMemberRole.owner } },
    },
  });
}

export async function syncPersonalWorkspaceProfile(userId: string, db: Prisma.TransactionClient = prisma) {
  const workspace = await ensurePersonalWorkspaceForUser(userId, db);
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      name: true,
      username: true,
      avatar: true,
      bio: true,
      publicProfile: { select: { followAccountIdentity: true } },
    },
  });
  if (!user) return workspace;
  // Before a public-profile row exists, keep the legacy internal account sync.
  // Once it exists, the explicit public identity policy controls name/avatar sync.
  const followsAccountIdentity = user.publicProfile?.followAccountIdentity ?? true;

  return db.workspace.update({
    where: { id: workspace.id },
    data: {
      // Public identity sync is opt-in and never changes the public URL.
      // Slug changes have their own explicit audited mutation with aliases.
      displayName: followsAccountIdentity ? (clean(user.name) || "سازنده رواج") : workspace.displayName,
      avatar: followsAccountIdentity ? user.avatar : workspace.avatar,
      bio: followsAccountIdentity ? user.bio : workspace.bio,
    },
  });
}

type OrganizationWorkspaceRecord = Prisma.WorkspaceGetPayload<{
  include: { organization: true; creatorProfile: true };
}>;

export async function createOrganizationWorkspace(input: {
  userId: string;
  displayName: string;
  slug?: string | null;
  organizationType: OrganizationType | string;
  websiteUrl?: string | null;
  industry?: string | null;
  city?: string | null;
}, db?: Prisma.TransactionClient): Promise<OrganizationWorkspaceRecord> {
  if (!db) {
    return prisma.$transaction(
      (tx) => createOrganizationWorkspace(input, tx),
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
  const displayName = clean(input.displayName, 100);
  if (displayName.length < 2) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "نام مجموعه را کامل وارد کن.");
  const organizationType = input.organizationType as OrganizationType;
  if (!ORGANIZATION_TYPES.has(organizationType)) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "نوع مجموعه معتبر نیست.");
  const user = await db.user.findUnique({ where: { id: input.userId }, select: { id: true } });
  if (!user) throw new WorkspaceError("USER_NOT_FOUND", "حساب کاربری پیدا نشد. دوباره وارد رواج شو.", 401);
  const slug = await uniqueWorkspaceSlug(input.slug ?? "", displayName.replace(/\s+/g, "-"), db);
  await acquireTransactionAdvisoryLock(db, `rawag-workspace-slug:${slug}`);
  if (await workspaceSlugTaken(slug, db)) {
    throw new WorkspaceError("WORKSPACE_SLUG_CONFLICT", "این شناسه عمومی قبلاً استفاده شده است.", 409);
  }

  return db.workspace.create({
    data: {
      type: WorkspaceType.organization,
      displayName,
      slug,
      websiteUrl: normalizeWorkspaceWebsiteUrl(input.websiteUrl),
      createdByUserId: input.userId,
      members: { create: { userId: input.userId, role: WorkspaceMemberRole.owner } },
      organization: {
        create: {
          organizationType,
          industry: clean(input.industry, 120) || null,
          city: clean(input.city, 80) || null,
        },
      },
      creatorProfile: {
        create: {
          brandName: displayName,
          status: "active",
          verification: "unverified",
        },
      },
    },
    include: { organization: true, creatorProfile: true },
  });
}

export async function renameWorkspaceSlug(input: {
  actorUserId: string;
  workspaceId: string;
  slug: string;
}) {
  const normalized = normalizeWorkspaceSlug(input.slug);
  if (!normalized) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "شناسه عمومی معتبر نیست.", 400);

  const access = await getWorkspaceMembership(input.actorUserId, input.workspaceId);
  if (
    !access ||
    access.status !== "active" ||
    access.workspace.status !== "active" ||
    !canManageWorkspaceMembers(access.role)
  ) {
    throw new WorkspaceError("WORKSPACE_SLUG_FORBIDDEN", "اجازه تغییر آدرس عمومی این هویت را نداری.", 403);
  }

  return prisma.$transaction(async (tx) => {
    await acquireTransactionAdvisoryLock(tx, `rawag-workspace-slug:${normalized}`);
    const current = await tx.workspace.findUnique({
      where: { id: input.workspaceId },
      select: { id: true, slug: true, status: true },
    });
    if (!current || current.status !== "active") {
      throw new WorkspaceError("WORKSPACE_NOT_FOUND", "هویت فعال پیدا نشد.", 404);
    }
    if (current.slug === normalized) {
      return { previousSlug: current.slug, slug: current.slug, changed: false };
    }

    const [workspaceConflict, aliasConflict] = await Promise.all([
      tx.workspace.findUnique({ where: { slug: normalized }, select: { id: true } }),
      tx.workspaceSlugAlias.findUnique({ where: { slug: normalized }, select: { workspaceId: true } }),
    ]);
    if (
      (workspaceConflict && workspaceConflict.id !== current.id) ||
      (aliasConflict && aliasConflict.workspaceId !== current.id)
    ) {
      throw new WorkspaceError("WORKSPACE_SLUG_CONFLICT", "این شناسه عمومی قبلاً استفاده شده است.", 409);
    }

    await tx.workspaceSlugAlias.upsert({
      where: { slug: current.slug },
      create: { workspaceId: current.id, slug: current.slug },
      update: { workspaceId: current.id },
    });
    // If the requested canonical slug was historically owned by this same
    // workspace, it stops being an alias once it becomes canonical again.
    await tx.workspaceSlugAlias.deleteMany({
      where: { workspaceId: current.id, slug: normalized },
    });
    await tx.workspace.update({ where: { id: current.id }, data: { slug: normalized } });

    return { previousSlug: current.slug, slug: normalized, changed: true };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}

export async function listUserWorkspaces(userId: string): Promise<WorkspaceSummary[]> {
  await ensurePersonalWorkspaceForUser(userId);
  const memberships = await prisma.workspaceMember.findMany({
    where: { userId, status: "active", workspace: { status: "active" } },
    include: { workspace: { include: { organization: true } } },
    orderBy: [{ role: "asc" }, { createdAt: "asc" }],
  });
  return memberships.map(({ role, workspace }) => ({
    id: workspace.id,
    type: workspace.type,
    displayName: workspace.displayName,
    slug: workspace.slug,
    avatar: workspace.avatar,
    bio: workspace.bio,
    websiteUrl: workspace.websiteUrl,
    role,
    organizationType: workspace.organization?.organizationType ?? null,
    verificationStatus: workspace.organization?.verificationStatus ?? null,
  }));
}

export async function getWorkspaceMembership(userId: string, workspaceId: string) {
  return prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: { include: { organization: true, creatorProfile: true } } },
  });
}

export async function resolveWorkspaceForUser(userId: string, requestedWorkspaceId?: string | null) {
  await ensurePersonalWorkspaceForUser(userId);
  if (requestedWorkspaceId) {
    const membership = await getWorkspaceMembership(userId, requestedWorkspaceId);
    if (membership?.status === "active" && membership.workspace.status === "active") return membership;
  }
  const personal = await prisma.workspaceMember.findFirst({
    where: { userId, status: "active", workspace: { type: WorkspaceType.personal, status: "active" } },
    include: { workspace: { include: { organization: true, creatorProfile: true } } },
  });
  if (!personal) throw new WorkspaceError("WORKSPACE_NOT_FOUND", "فضای کاری فعال پیدا نشد. از فهرست حساب‌ها یک فضای کاری انتخاب کن.", 404);
  return personal;
}

/**
 * Resolves the publisher identity for a new content mutation.
 * An explicitly requested workspace is never allowed to fall back silently:
 * it must be active and the current user must have content permission.
 * Only legacy requests that omit the identity use the personal workspace default.
 */
export async function resolveContentWorkspaceForUser(userId: string, requestedWorkspaceId?: string | null) {
  const requested = clean(requestedWorkspaceId, 160);
  if (requested) return assertWorkspaceContentAccess(userId, requested);

  const personal = await resolveWorkspaceForUser(userId, null);
  if (!canManageWorkspaceContent(personal.role)) {
    throw new WorkspaceError("WORKSPACE_CONTENT_FORBIDDEN", "در هویت پیش‌فرض اجازه ثبت یا ویرایش محتوا نداری.", 403);
  }
  return personal;
}

export async function assertWorkspaceContentAccess(userId: string, workspaceId: string) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active" || !canManageWorkspaceContent(membership.role)) {
    throw new WorkspaceError("WORKSPACE_CONTENT_FORBIDDEN", "اجازه مدیریت محتوای این فضای کاری را نداری.", 403);
  }
  return membership;
}

export async function assertWorkspaceFinanceAccess(userId: string, workspaceId: string) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active" || !canManageWorkspaceFinance(membership.role)) {
    throw new WorkspaceError("WORKSPACE_FINANCE_FORBIDDEN", "برای مشاهده یا تغییر اطلاعات مالی این فضای کاری، دسترسی مالک، مدیر یا مسئول مالی لازم است.", 403);
  }
  return membership;
}

export async function assertWorkspaceMemberAdminAccess(userId: string, workspaceId: string) {
  const membership = await getWorkspaceMembership(userId, workspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active" || !canManageWorkspaceMembers(membership.role)) {
    throw new WorkspaceError("WORKSPACE_MEMBERS_FORBIDDEN", "فقط مالک یا مدیر فعال فضای کاری می‌تواند اعضا را مدیریت کند.", 403);
  }
  return membership;
}

export async function userCanManageOwnedEntity(input: {
  userId: string;
  ownerWorkspaceId?: string | null;
  legacyOwnerUserId?: string | null;
  finance?: boolean;
}) {
  if (input.legacyOwnerUserId && input.legacyOwnerUserId === input.userId) return true;
  if (!input.ownerWorkspaceId) return false;
  const membership = await getWorkspaceMembership(input.userId, input.ownerWorkspaceId);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active") return false;
  return input.finance ? canManageWorkspaceFinance(membership.role) : canManageWorkspaceContent(membership.role);
}

export async function inviteWorkspaceMember(input: {
  actorUserId: string;
  workspaceId: string;
  identifier: string;
  role: WorkspaceMemberRole;
}) {
  await assertWorkspaceMemberAdminAccess(input.actorUserId, input.workspaceId);
  if (input.role === WorkspaceMemberRole.owner) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "نقش Owner از مسیر دعوت قابل واگذاری نیست.");
  const rawIdentifier = clean(input.identifier, 160);
  if (!rawIdentifier) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "ایمیل یا شماره موبایل عضو را وارد کن.");
  const isEmail = rawIdentifier.includes("@");
  const identifier = isEmail ? rawIdentifier.toLowerCase() : normalizeIranPhone(rawIdentifier);
  if (!isEmail && !/^09\d{9}$/.test(identifier)) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "شماره موبایل دعوت معتبر نیست.");
  if (isEmail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(identifier)) throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "ایمیل دعوت معتبر نیست.");

  const user = isEmail
    ? await prisma.user.findUnique({ where: { email: identifier }, select: { id: true } })
    : await prisma.user.findUnique({ where: { phone: identifier }, select: { id: true } });
  if (user) {
    const existingMembership = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId: input.workspaceId, userId: user.id } },
      select: { id: true, role: true, status: true },
    });
    if (existingMembership?.status === "active") {
      throw new WorkspaceError("INVALID_WORKSPACE_INPUT", "این کاربر از قبل عضو فعال فضای کاری است؛ تغییر سطح دسترسی از مسیر مدیریت اعضا انجام می‌شود.");
    }
  }

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  try {
    const invite = await prisma.$transaction(async (tx) => {
      await acquireTransactionAdvisoryLock(tx, `rawag-workspace-members:${input.workspaceId}`);

      await tx.workspaceInvite.updateMany({
        where: {
          workspaceId: input.workspaceId,
          status: "pending",
          expiresAt: { lte: now },
        },
        data: { status: "expired" },
      });

      const existingPending = await tx.workspaceInvite.findFirst({
        where: {
          workspaceId: input.workspaceId,
          status: "pending",
          expiresAt: { gt: now },
          ...(isEmail ? { email: identifier } : { phone: identifier }),
        },
        orderBy: { createdAt: "desc" },
      });

      if (existingPending) {
        return tx.workspaceInvite.update({
          where: { id: existingPending.id },
          data: { invitedByUserId: input.actorUserId, role: input.role, tokenHash, expiresAt },
        });
      }

      await assertCanReserveWorkspaceMember(tx, input.workspaceId, now);
      return tx.workspaceInvite.create({
        data: {
          workspaceId: input.workspaceId,
          invitedByUserId: input.actorUserId,
          email: isEmail ? identifier : null,
          phone: isEmail ? null : identifier,
          role: input.role,
          tokenHash,
          expiresAt,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    // Even when the recipient already has a Ravaj account, membership is never
    // activated here. The recipient must explicitly accept using their own
    // verified identity in /api/me/workspaces/invites.
    return { ...invite, inviteToken: rawToken };
  } catch (error) {
    if (error instanceof WorkspaceQuotaExceededError) {
      throw new WorkspaceError(error.code, error.message, 409);
    }
    throw error;
  }
}

export type WorkspaceTransactionClient = Prisma.TransactionClient;
