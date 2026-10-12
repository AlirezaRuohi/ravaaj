import { BillingCycle, Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { appendAdminAudit, type AdminAuditContext } from "@/lib/admin/audit-service";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { checkPlusV2Activation, type PlusV2SubscriptionSnapshot } from "@/lib/revenue/plus-v2-access";

export const PILOT_SOURCE = "internal_preview";
export const PILOT_MAX_DAYS = 7;

export class PlusV2PilotError extends Error {
  constructor(readonly code: string, readonly status = 400) {
    super(code);
    this.name = "PlusV2PilotError";
  }
}

export function pilotDatabaseIdentity(raw: string | undefined) {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (!["postgres:", "postgresql:"].includes(u.protocol) || !u.hostname || !u.pathname.slice(1))
      return null;
    return `${u.hostname.toLowerCase()}/${decodeURIComponent(u.pathname.slice(1))}`;
  } catch { return null; }
}
export function pilotEnvironmentAllowed(env: Record<string, string | undefined> = process.env) {
  const staging = env.RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY;
  const production = env.RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY;
  const connected = pilotDatabaseIdentity(env.DATABASE_URL);
  const direct = env.DIRECT_URL ? pilotDatabaseIdentity(env.DIRECT_URL) : connected;
  return env.RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED === "true"
    && (env.VERCEL_ENV === "preview" || (env.NODE_ENV === "development" && !env.VERCEL_ENV))
    && env.VERCEL_ENV !== "production"
    && Boolean(staging && production && staging !== production
      && connected === staging && direct === staging);
}

export type PilotGrantInput = {
  userId: string;
  workspaceId: string | null;
  planKey: "discover" | "growth" | "peak";
  days: number;
  reason: string;
};

export function validatePilotGrant(raw: unknown): PilotGrantInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw new PlusV2PilotError("INVALID_BODY");
  const value = raw as Record<string, unknown>;
  const userId = typeof value.userId === "string" ? value.userId.trim() : "";
  const workspaceId = typeof value.workspaceId === "string" ? value.workspaceId.trim() : null;
  const reason = typeof value.reason === "string" ? value.reason.trim() : "";
  if (!/^[A-Za-z0-9_-]{5,120}$/.test(userId) ||
    (workspaceId !== null && !/^[A-Za-z0-9_-]{5,120}$/.test(workspaceId)))
    throw new PlusV2PilotError("INVALID_IDENTIFIERS");
  if (!["discover", "growth", "peak"].includes(String(value.planKey)))
    throw new PlusV2PilotError("INVALID_PLAN");
  const planKey = value.planKey as PilotGrantInput["planKey"];
  if ((planKey === "discover" && workspaceId !== null) ||
    (planKey !== "discover" && !workspaceId))
    throw new PlusV2PilotError("INVALID_SCOPE");
  if (typeof value.days !== "number" || !Number.isSafeInteger(value.days)
    || value.days < 1 || value.days > PILOT_MAX_DAYS)
    throw new PlusV2PilotError("INVALID_DURATION");
  if (reason.length < 12 || reason.length > 500)
    throw new PlusV2PilotError("REASON_REQUIRED");
  return { userId, workspaceId, planKey, days: value.days, reason };
}

function assertPilotEnvironment() {
  if (!pilotEnvironmentAllowed())
    throw new PlusV2PilotError("PILOT_NOT_AVAILABLE", 409);
}

export async function pilotGrantOverview() {
  assertPilotEnvironment();
  const now = new Date();
  const grants = await prisma.plusV2Subscription.findMany({
    where: { accessSource: PILOT_SOURCE, currentPeriodEnd: { gt: now } },
    orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
      currentPeriodStart: true, currentPeriodEnd: true, cancelAtPeriodEnd: true, createdAt: true },
  });
  return { grants, checkoutAvailable: false };
}

export async function grantPlusV2Pilot(input: PilotGrantInput, context: AdminAuditContext) {
  assertPilotEnvironment();
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-v2-pilot-user:${input.userId}`}))`;
    if (input.workspaceId)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-v2-pilot-workspace:${input.workspaceId}`}))`;
    const now = new Date();
    const end = new Date(now.getTime() + input.days * 86_400_000);
    const user = await tx.user.findUnique({ where: { id: input.userId },
      select: { id: true, status: true, mergedIntoUserId: true } });
    if (!user || user.status !== "active" || user.mergedIntoUserId)
      throw new PlusV2PilotError("USER_NOT_ACTIVE", 404);
    if (input.workspaceId) {
      const member = await tx.workspaceMember.findUnique({
        where: { workspaceId_userId: { workspaceId: input.workspaceId, userId: input.userId } },
        include: { workspace: { select: { status: true } } },
      });
      if (!member || member.status !== "active" || member.workspace.status !== "active"
        || !canManageWorkspaceFinance(member.role))
        throw new PlusV2PilotError("WORKSPACE_OWNER_REQUIRED", 403);
      const legacy = await tx.subscription.findFirst({ where: {
        workspaceId: input.workspaceId, plan: { key: "pro" },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodEnd: { gt: now }, currentPeriodStart: { lt: end },
      }, select: { id: true } });
      if (legacy) throw new PlusV2PilotError("LEGACY_PRO_OVERLAP", 409);
    }
    const current = await tx.plusV2Subscription.findMany({
      where: { status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        OR: [{ ownerUserId: input.userId }, ...(input.workspaceId ? [{ workspaceId: input.workspaceId }] : [])],
        currentPeriodStart: { lt: end }, currentPeriodEnd: { gt: now } },
      select: { id: true, ownerUserId: true, workspaceId: true, planKey: true, status: true,
        billingCycle: true, currentPeriodStart: true, currentPeriodEnd: true },
    });
    const candidate: PlusV2SubscriptionSnapshot = {
      id: "new-pilot", ownerUserId: input.userId, workspaceId: input.workspaceId,
      planKey: input.planKey, status: "trialing", billingCycle: "monthly",
      currentPeriodStart: now, currentPeriodEnd: end,
    };
    const validation = checkPlusV2Activation(candidate, current as PlusV2SubscriptionSnapshot[]);
    if (!validation.ok) throw new PlusV2PilotError(validation.reason.toUpperCase(), 409);
    const row = await tx.plusV2Subscription.create({ data: {
      ownerUserId: input.userId, workspaceId: input.workspaceId, planKey: input.planKey,
      status: SubscriptionStatus.trialing, billingCycle: BillingCycle.monthly,
      currentPeriodStart: now, currentPeriodEnd: end, cancelAtPeriodEnd: true,
      accessSource: PILOT_SOURCE, sourcePaymentId: null,
      metadata: { internalPreview: true, paymentAmount: null,
        adminId: context.actorAdminId ?? null, expiresAutomatically: true },
    }, select: { id: true, planKey: true, currentPeriodEnd: true, status: true } });
    await tx.plusV2SubscriptionAudit.create({ data: {
      subscriptionId: row.id, eventType: "internal_preview_granted",
      metadata: { actorAdminId: context.actorAdminId ?? null,
        noPayment: true, expiresAt: row.currentPeriodEnd.toISOString(), reason: input.reason },
    } });
    await appendAdminAudit(tx, context, { actionType: "plus_v2_pilot_grant",
      targetEntity: "plus_v2_subscriptions", targetId: row.id,
      reason: input.reason, after: { ownerUserId: input.userId, workspaceId: input.workspaceId,
        planKey: input.planKey, expiresAt: row.currentPeriodEnd.toISOString(),
        source: PILOT_SOURCE, hasPayment: false } });
    return row;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 12000 });
}

export async function revokePlusV2Pilot(input: { subscriptionId: string; reason: string }, context: AdminAuditContext) {
  assertPilotEnvironment();
  if (!/^[A-Za-z0-9_-]{5,120}$/.test(input.subscriptionId) ||
    typeof input.reason !== "string" || input.reason.trim().length < 12 ||
    input.reason.trim().length > 500)
    throw new PlusV2PilotError("INVALID_REVOCATION");
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-v2-pilot-revoke:${input.subscriptionId}`}))`;
    const existing = await tx.plusV2Subscription.findUnique({ where: { id: input.subscriptionId } });
    if (!existing || existing.accessSource !== PILOT_SOURCE || existing.sourcePaymentId)
      throw new PlusV2PilotError("NOT_PILOT_GRANT", 404);
    if (existing.status === SubscriptionStatus.canceled) return { id: existing.id, duplicate: true };
    const updated = await tx.plusV2Subscription.update({ where: { id: existing.id },
      data: { status: SubscriptionStatus.canceled, cancelAtPeriodEnd: true } });
    await tx.plusV2SubscriptionAudit.create({ data: {
      subscriptionId: existing.id, eventType: "internal_preview_revoked",
      metadata: { actorAdminId: context.actorAdminId ?? null, reason: input.reason.trim() },
    } });
    await appendAdminAudit(tx, context, { actionType: "plus_v2_pilot_revoke",
      targetEntity: "plus_v2_subscriptions", targetId: existing.id,
      reason: input.reason.trim(), before: { status: existing.status, source: existing.accessSource },
      after: { status: updated.status } });
    return { id: existing.id, duplicate: false };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted, timeout: 12000 });
}
