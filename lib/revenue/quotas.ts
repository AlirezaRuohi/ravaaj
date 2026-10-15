import { Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPlanLimits, type RawagPlanLimits } from "@/lib/revenue/plus-contract";
import { getPlusV2Plan } from "@/lib/revenue/plus-v2-contract";

type QuotaTx = Pick<
  Prisma.TransactionClient,
  "subscription" | "plusV2Subscription" | "workspaceMember" | "workspaceInvite" | "mediaAsset"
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
  const legacyLimits = getPlanLimits(subscription?.plan.key);
  if (process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED !== "true") return legacyLimits;
  const v2Subscriptions = await tx.plusV2Subscription.findMany({
    where: {
      workspaceId,
      planKey: { in: ["growth", "peak"] },
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now },
      currentPeriodEnd: { gt: now },
    },
    select: { planKey: true },
    take: 10,
  });
  const plan = v2Subscriptions.some((row) => row.planKey === "peak") ? getPlusV2Plan("peak")
    : v2Subscriptions.some((row) => row.planKey === "growth") ? getPlusV2Plan("growth") : null;
  if (!plan && subscription?.plan.key === "pro") return legacyLimits;
  const quotaPlan = plan ?? getPlusV2Plan("free");
  if (!quotaPlan) throw new Error("PLUS_V2_QUOTA_CONTRACT_MISSING");
  return {
    ...legacyLimits,
    managingMembers: quotaPlan.memberLimit,
    workspaceStorageBytes: quotaPlan.workspaceStorageMiB * 1024 * 1024,
  };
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
    _sum: { size: true, variantBytes: true },
  });
  return (usage._sum.size ?? 0) + (usage._sum.variantBytes ?? 0);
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
          select: { workspaceId: true, size: true, variantBytes: true, deletedAt: true },
        })
      : Promise.resolve(null),
  ]);

  const previousContribution =
    previousAsset?.workspaceId === input.workspaceId && !previousAsset.deletedAt
      ? previousAsset.size + previousAsset.variantBytes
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

export async function assertV2PerContentMediaCapacityInTransaction(
  tx: QuotaTx,
  input: {
    workspaceId: string;
    ownerType: string;
    ownerId: string;
    nextAssetBytes: number;
    replacingMediaId?: string;
    now?: Date;
  },
) {
  if (process.env.RAWAG_PLUS_V2_QUOTAS_ENABLED !== "true") return null;
  if (!["product", "need", "campaign"].includes(input.ownerType) || !input.ownerId) return null;
  const now = input.now ?? new Date();
  const active = await tx.plusV2Subscription.findMany({
    where: {
      workspaceId: input.workspaceId, planKey: { in: ["growth", "peak"] },
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now },
    },
    select: { planKey: true },
    take: 10,
  });
  if (active.length === 0) {
    const legacy = await tx.subscription.findFirst({
      where: { workspaceId: input.workspaceId,
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
      include: { plan: { select: { key: true } } },
    });
    if (legacy?.plan.key === "pro") return null;
  }
  const plan = getPlusV2Plan(active.some((item) => item.planKey === "peak") ? "peak"
    : active.some((item) => item.planKey === "growth") ? "growth" : "free");
  if (!plan) throw new Error("PLUS_V2_MEDIA_CONTRACT_MISSING");
  const limit = plan.mediaMiBPerContent * 1024 * 1024;
  const [usage, previous] = await Promise.all([
    tx.mediaAsset.aggregate({
      where: {
        workspaceId: input.workspaceId,
        ownerType: input.ownerType,
        ownerId: input.ownerId,
        deletedAt: null,
        ...(input.replacingMediaId ? { id: { not: input.replacingMediaId } } : {}),
      },
      _sum: { size: true, variantBytes: true },
    }),
    input.replacingMediaId
      ? tx.mediaAsset.findUnique({ where: { id: input.replacingMediaId },
          select: { workspaceId: true, ownerType: true, ownerId: true, size: true, variantBytes: true, deletedAt: true } })
      : Promise.resolve(null),
  ]);
  const usedExcludingPrevious = (usage._sum.size ?? 0) + (usage._sum.variantBytes ?? 0);
  const previousContribution = previous && !previous.deletedAt && previous.workspaceId === input.workspaceId
    && previous.ownerType === input.ownerType && previous.ownerId === input.ownerId ? previous.size + previous.variantBytes : 0;
  const current = usedExcludingPrevious + previousContribution;
  const requested = Math.floor(input.nextAssetBytes);
  if (!Number.isSafeInteger(requested) || requested < 0) {
    throw new WorkspaceQuotaExceededError("حجم رسانه معتبر نیست.", limit, current);
  }
  const next = usedExcludingPrevious + requested;
  if (isQuotaIncreaseBlocked({ current, next, limit })) {
    throw new WorkspaceQuotaExceededError(
      "سقف رسانه این محتوا تکمیل شده است. موارد قبلی حذف نمی‌شوند؛ برای افزودن رسانه فضا آزاد کن یا پلن را ارتقا بده.",
      limit, current,
    );
  }
  return { used: current, projected: next, limit };
}
