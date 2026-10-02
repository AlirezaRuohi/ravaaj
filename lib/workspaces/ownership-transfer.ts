import { Prisma, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import {
  getEffectiveWorkspaceLimitsInTransaction,
  getWorkspaceStorageUsageInTransaction,
} from "@/lib/revenue/quotas";
import { WorkspaceError } from "@/lib/workspaces/errors";

export type TransferableEntityType = "product" | "need" | "campaign";

const ADMIN_ROLES = new Set<WorkspaceMemberRole>([
  WorkspaceMemberRole.owner,
  WorkspaceMemberRole.admin,
]);

function clean(value: unknown, max = 160) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function membershipForTransfer(
  tx: Prisma.TransactionClient,
  userId: string,
  workspaceId: string,
) {
  const membership = await tx.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: true },
  });
  if (
    !membership ||
    membership.status !== "active" ||
    membership.workspace.status !== "active" ||
    !ADMIN_ROLES.has(membership.role)
  ) {
    throw new WorkspaceError(
      "WORKSPACE_OWNERSHIP_TRANSFER_FORBIDDEN",
      "انتقال مالکیت فقط بین هویت‌هایی ممکن است که در هر دو، مالک یا مدیر فعال باشی.",
      403,
    );
  }
  return membership;
}

type LocatedEntity = {
  id: string;
  slug: string;
  title: string;
  ownerWorkspaceId: string | null;
  legacyOwnerUserId: string | null;
  financialLocked: boolean;
};

async function locateEntity(
  tx: Prisma.TransactionClient,
  entityType: TransferableEntityType,
  slug: string,
): Promise<LocatedEntity | null> {
  if (entityType === "product") {
    const row = await tx.product.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        ownerWorkspaceId: true,
        creatorId: true,
      },
    });
    return row ? {
      id: row.id,
      slug: row.slug,
      title: row.title,
      ownerWorkspaceId: row.ownerWorkspaceId,
      legacyOwnerUserId: row.creatorId,
      financialLocked: false,
    } : null;
  }

  if (entityType === "need") {
    const row = await tx.need.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        ownerWorkspaceId: true,
        authorUserId: true,
        _count: { select: { payments: true } },
      },
    });
    return row ? {
      id: row.id,
      slug: row.slug,
      title: row.title,
      ownerWorkspaceId: row.ownerWorkspaceId,
      legacyOwnerUserId: row.authorUserId,
      financialLocked: row._count.payments > 0,
    } : null;
  }

  const row = await tx.campaign.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      ownerWorkspaceId: true,
      creatorId: true,
      currentAmount: true,
      _count: { select: { payments: true } },
      settlement: { select: { id: true } },
    },
  });
  return row ? {
    id: row.id,
    slug: row.slug,
    title: row.title,
    ownerWorkspaceId: row.ownerWorkspaceId,
    legacyOwnerUserId: row.creatorId,
    financialLocked: row.currentAmount > 0 || row._count.payments > 0 || Boolean(row.settlement),
  } : null;
}

function assertSourceOwnership(input: {
  actorUserId: string;
  entity: LocatedEntity;
  sourceWorkspace: Awaited<ReturnType<typeof membershipForTransfer>>["workspace"];
}) {
  if (input.entity.ownerWorkspaceId) {
    if (input.entity.ownerWorkspaceId !== input.sourceWorkspace.id) {
      throw new WorkspaceError(
        "OWNERSHIP_SOURCE_MISMATCH",
        "این محتوا متعلق به هویت مبدا انتخاب‌شده نیست.",
        409,
      );
    }
    return;
  }

  if (
    input.sourceWorkspace.type !== WorkspaceType.personal ||
    input.sourceWorkspace.createdByUserId !== input.actorUserId ||
    input.entity.legacyOwnerUserId !== input.actorUserId
  ) {
    throw new WorkspaceError(
      "OWNERSHIP_SOURCE_MISMATCH",
      "مالکیت قدیمی این محتوا با هویت مبدا قابل اثبات نیست.",
      409,
    );
  }
}

async function quotaWarningsForTransfer(
  tx: Prisma.TransactionClient,
  input: {
    targetWorkspaceId: string;
    entityType: TransferableEntityType;
    entityId: string;
  },
) {
  const mediaOwnerTypes =
    input.entityType === "need"
      ? ["need", "idea"]
      : [input.entityType];
  const media = await tx.mediaAsset.findMany({
    where: {
      ownerType: { in: mediaOwnerTypes },
      ownerId: input.entityId,
      deletedAt: null,
    },
    select: { id: true, size: true, workspaceId: true },
  });

  const movingMedia = media.filter((asset) => asset.workspaceId !== input.targetWorkspaceId);
  const movingBytes = movingMedia.reduce((total, asset) => total + asset.size, 0);
  const [limits, currentStorage] = await Promise.all([
    getEffectiveWorkspaceLimitsInTransaction(tx, input.targetWorkspaceId),
    getWorkspaceStorageUsageInTransaction(tx, input.targetWorkspaceId),
  ]);

  const warnings: string[] = [];
  const projectedStorage = currentStorage + movingBytes;
  if (projectedStorage > limits.workspaceStorageBytes) {
    warnings.push(
      "پس از انتقال، مصرف فضای ذخیره‌سازی مقصد بالاتر از سقف پلن است؛ فایل‌های موجود حفظ می‌شوند اما آپلود تازه تا آزادشدن فضا یا ارتقای پلن محدود خواهد بود.",
    );
  }

  if (input.entityType === "product") {
    const [feedbackActive, alertsActive, offersActive, targetAlertsOutsideProduct] = await Promise.all([
      tx.growthFeedbackForm.count({ where: { productId: input.entityId, status: "active" } }),
      tx.performanceAlertRule.count({ where: { productId: input.entityId, status: "active" } }),
      tx.productSpecialOffer.count({ where: { productId: input.entityId, status: "active" } }),
      tx.performanceAlertRule.count({
        where: {
          workspaceId: input.targetWorkspaceId,
          status: "active",
          productId: { not: input.entityId },
        },
      }),
    ]);

    if (feedbackActive > limits.activeFeedbackFormsPerEntity) {
      warnings.push("فرم بازخورد فعال محصول از سقف پلن مقصد بیشتر است؛ داده حفظ می‌شود اما ایجاد/فعال‌سازی بیشتر محدود خواهد بود.");
    }
    if (targetAlertsOutsideProduct + alertsActive > limits.activePerformanceAlertRules) {
      warnings.push("قواعد هشدار فعال پس از انتقال از سقف پلن مقصد بیشتر می‌شوند؛ قواعد موجود حفظ می‌شوند اما رشد بیشتر محدود خواهد بود.");
    }
    if (offersActive > limits.activeSpecialOffersPerProduct) {
      warnings.push("پیشنهادهای ویژه فعال محصول از سقف پلن مقصد بیشترند؛ داده موجود حفظ می‌شود اما فعال‌سازی بیشتر محدود خواهد بود.");
    }
  }

  return {
    warnings,
    mediaIds: movingMedia.map((asset) => asset.id),
    movingBytes,
    projectedStorage,
    storageLimit: limits.workspaceStorageBytes,
  };
}

export async function transferContentOwnership(input: {
  actorUserId: string;
  sourceWorkspaceId: string;
  targetWorkspaceId: string;
  entityType: TransferableEntityType;
  slug: string;
}) {
  const sourceWorkspaceId = clean(input.sourceWorkspaceId);
  const targetWorkspaceId = clean(input.targetWorkspaceId);
  const slug = clean(input.slug);
  if (!sourceWorkspaceId || !targetWorkspaceId || !slug) {
    throw new WorkspaceError("INVALID_OWNERSHIP_TRANSFER", "مبدا، مقصد و محتوا را کامل مشخص کن.", 400);
  }
  if (!["product", "need", "campaign"].includes(input.entityType)) {
    throw new WorkspaceError("INVALID_OWNERSHIP_TRANSFER", "نوع محتوا برای انتقال معتبر نیست.", 400);
  }
  if (sourceWorkspaceId === targetWorkspaceId) {
    throw new WorkspaceError("INVALID_OWNERSHIP_TRANSFER", "هویت مبدا و مقصد باید متفاوت باشند.", 400);
  }

  return prisma.$transaction(async (tx) => {
    const [sourceMembership, targetMembership] = await Promise.all([
      membershipForTransfer(tx, input.actorUserId, sourceWorkspaceId),
      membershipForTransfer(tx, input.actorUserId, targetWorkspaceId),
    ]);

    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`rawag-ownership:${input.entityType}:${slug}`}))`;
    const entity = await locateEntity(tx, input.entityType, slug);
    if (!entity) {
      throw new WorkspaceError("OWNERSHIP_ENTITY_NOT_FOUND", "محتوای انتخاب‌شده پیدا نشد.", 404);
    }
    assertSourceOwnership({
      actorUserId: input.actorUserId,
      entity,
      sourceWorkspace: sourceMembership.workspace,
    });

    if (entity.financialLocked) {
      throw new WorkspaceError(
        "OWNERSHIP_FINANCIAL_LOCKED",
        "این محتوا سابقه مالی دارد و برای حفظ حقوق تسویه و حسابرسی، انتقال مالکیت آن از این مسیر مجاز نیست.",
        409,
      );
    }

    const quota = await quotaWarningsForTransfer(tx, {
      targetWorkspaceId,
      entityType: input.entityType,
      entityId: entity.id,
    });

    if (input.entityType === "product") {
      await tx.product.update({
        where: { id: entity.id },
        data: { ownerWorkspaceId: targetWorkspaceId },
      });
      await Promise.all([
        tx.growthFeedbackForm.updateMany({
          where: { productId: entity.id },
          data: { workspaceId: targetWorkspaceId },
        }),
        tx.performanceAlertRule.updateMany({
          where: { productId: entity.id },
          data: { workspaceId: targetWorkspaceId },
        }),
        tx.productSpecialOffer.updateMany({
          where: { productId: entity.id },
          data: { workspaceId: targetWorkspaceId },
        }),
      ]);
    } else if (input.entityType === "need") {
      await tx.need.update({
        where: { id: entity.id },
        data: { ownerWorkspaceId: targetWorkspaceId },
      });
    } else {
      await tx.campaign.update({
        where: { id: entity.id },
        data: { ownerWorkspaceId: targetWorkspaceId },
      });
    }

    if (quota.mediaIds.length) {
      await tx.mediaAsset.updateMany({
        where: { id: { in: quota.mediaIds } },
        data: { workspaceId: targetWorkspaceId },
      });
    }

    console.info("[workspace-ownership-transfer]", {
      entityType: input.entityType,
      entityId: entity.id,
      sourceWorkspaceId,
      targetWorkspaceId,
      mediaAssetsMoved: quota.mediaIds.length,
      quotaWarningCount: quota.warnings.length,
    });

    return {
      entityType: input.entityType,
      id: entity.id,
      slug: entity.slug,
      title: entity.title,
      sourceWorkspaceId,
      targetWorkspaceId,
      mediaAssetsMoved: quota.mediaIds.length,
      warnings: quota.warnings,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
