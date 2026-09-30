import { Prisma, SubscriptionStatus } from "@prisma/client";
import { getPlanLimits, type RawagPlanLimits } from "@/lib/revenue/plus-contract";

type QuotaTx = Pick<
  Prisma.TransactionClient,
  "subscription" | "workspaceMember" | "workspaceInvite"
>;

export class WorkspaceQuotaExceededError extends Error {
  readonly code = "WORKSPACE_QUOTA_EXCEEDED" as const;

  constructor(
    message: string,
    readonly limit: number,
    readonly used: number,
  ) {
    super(message);
    this.name = "WorkspaceQuotaExceededError";
  }
}

export async function getEffectiveWorkspaceLimitsInTransaction(
  tx: QuotaTx,
  workspaceId: string,
  now = new Date(),
): Promise<Readonly<RawagPlanLimits>> {
  const subscription = await tx.subscription.findFirst({
    where: {
      workspaceId,
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now },
      currentPeriodEnd: { gt: now },
    },
    include: { plan: { select: { key: true } } },
    orderBy: [{ currentPeriodEnd: "desc" }, { createdAt: "desc" }],
  });
  return getPlanLimits(subscription?.plan.key);
}

export async function getManagingMemberUsageInTransaction(
  tx: QuotaTx,
  workspaceId: string,
  now = new Date(),
) {
  const [activeMembers, pendingInvites] = await Promise.all([
    tx.workspaceMember.count({
      where: { workspaceId, status: "active" },
    }),
    tx.workspaceInvite.count({
      where: {
        workspaceId,
        status: "pending",
        expiresAt: { gt: now },
      },
    }),
  ]);
  return {
    activeMembers,
    pendingInvites,
    reserved: activeMembers + pendingInvites,
  };
}

export async function assertCanReserveWorkspaceMember(
  tx: QuotaTx,
  workspaceId: string,
  now = new Date(),
) {
  const [limits, usage] = await Promise.all([
    getEffectiveWorkspaceLimitsInTransaction(tx, workspaceId, now),
    getManagingMemberUsageInTransaction(tx, workspaceId, now),
  ]);
  if (usage.reserved >= limits.managingMembers) {
    throw new WorkspaceQuotaExceededError(
      "ظرفیت اعضای مدیریتی این فضای کاری تکمیل شده است. ابتدا یک دعوت یا عضو را مدیریت کن.",
      limits.managingMembers,
      usage.reserved,
    );
  }
  return { limits, usage };
}

export async function assertReservedWorkspaceMemberCapacity(
  tx: QuotaTx,
  workspaceId: string,
  now = new Date(),
) {
  const [limits, usage] = await Promise.all([
    getEffectiveWorkspaceLimitsInTransaction(tx, workspaceId, now),
    getManagingMemberUsageInTransaction(tx, workspaceId, now),
  ]);
  if (usage.reserved > limits.managingMembers) {
    throw new WorkspaceQuotaExceededError(
      "پس از تغییر پلن، ظرفیت اعضای این فضای کاری کمتر شده است. تا مدیریت ظرفیت، دعوت تازه قابل پذیرش نیست.",
      limits.managingMembers,
      usage.reserved,
    );
  }
  return { limits, usage };
}
