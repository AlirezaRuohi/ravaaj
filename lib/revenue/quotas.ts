import { Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPlanLimits, type RawagPlanLimits } from "@/lib/revenue/plus-contract";

type QuotaTx = Pick<
  Prisma.TransactionClient,
  "subscription" | "workspaceMember" | "workspaceInvite" | "mediaAsset"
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

export function isQuotaIncreaseBlocked(input: {
  current: number;
  next: number;
  limit: number;
}) {
  return input.next > input.limit && input.next > input.current;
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

export async function getWorkspaceStorageUsageInTransaction(
  tx: QuotaTx,
  workspaceId: string,
  excludingMediaId?: string,
) {
  const usage = await tx.mediaAsset.aggregate({
    where: {
      workspaceId,
      deletedAt: null,
      ...(excludingMediaId ? { id: { not: excludingMediaId } } : {}),
    },
    _sum: { size: true },
  });
  return usage._sum.size ?? 0;
}

export async function assertWorkspaceStorageCapacityInTransaction(
  tx: QuotaTx,
  input: {
    workspaceId: string;
    nextAssetBytes: number;
    replacingMediaId?: string;
    now?: Date;
  },
) {
  const nextAssetBytes = Math.max(0, Math.floor(input.nextAssetBytes));
  const [limits, usedExcludingAsset, previousAsset] = await Promise.all([
    getEffectiveWorkspaceLimitsInTransaction(tx, input.workspaceId, input.now),
    getWorkspaceStorageUsageInTransaction(tx, input.workspaceId, input.replacingMediaId),
    input.replacingMediaId
      ? tx.mediaAsset.findUnique({
          where: { id: input.replacingMediaId },
          select: { workspaceId: true, size: true, deletedAt: true },
        })
      : Promise.resolve(null),
  ]);

  const previousContribution =
    previousAsset?.workspaceId === input.workspaceId && !previousAsset.deletedAt
      ? previousAsset.size
      : 0;
  const current = usedExcludingAsset + previousContribution;
  const projected = usedExcludingAsset + nextAssetBytes;

  if (isQuotaIncreaseBlocked({
    current,
    next: projected,
    limit: limits.workspaceStorageBytes,
  })) {
    throw new WorkspaceQuotaExceededError(
      "فضای ذخیره‌سازی این Workspace به سقف پلن رسیده است. فایل‌های قبلی حذف نمی‌شوند، اما برای آپلود جدید باید فضا آزاد یا پلن ارتقا داده شود.",
      limits.workspaceStorageBytes,
      current,
    );
  }

  return {
    limits,
    used: current,
    projected,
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

export async function getWorkspaceQuotaUsage(
  workspaceId: string,
  now = new Date(),
) {
  return prisma.$transaction(async (tx) => {
    const limits = await getEffectiveWorkspaceLimitsInTransaction(tx, workspaceId, now);
    const [members, storageBytes] = await Promise.all([
      getManagingMemberUsageInTransaction(tx, workspaceId, now),
      getWorkspaceStorageUsageInTransaction(tx, workspaceId),
    ]);
    return {
      managingMembers: {
        active: members.activeMembers,
        pendingInvites: members.pendingInvites,
        used: members.reserved,
        limit: limits.managingMembers,
      },
      storageBytes: {
        used: storageBytes,
        limit: limits.workspaceStorageBytes,
      },
      productGalleryImages: {
        limit: limits.productGalleryImages,
      },
      specialOffers: {
        limit: limits.activeSpecialOffersPerProduct,
      },
      analyticsHistoryDays: {
        limit: limits.analyticsHistoryDays,
      },
    };
  });
}
