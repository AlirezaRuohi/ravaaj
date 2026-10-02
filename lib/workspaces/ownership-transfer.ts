import { Prisma, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { acquireTransactionAdvisoryLock } from "@/lib/db/advisory-lock";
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
  galleryImages: number;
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
        gallery: true,
      },
    });
    const galleryImages = Array.isArray(row?.gallery)
      ? row.gallery.length
      : row?.gallery && typeof row.gallery === "object" && !Array.isArray(row.gallery)
        ? Array.isArray((row.gallery as Prisma.JsonObject).urls)
          ? ((row.gallery as Prisma.JsonObject).urls as Prisma.JsonArray).length
          : 0
        : 0;
    return row ? {
      id: row.id,
      slug: row.slug,
      title: row.title,
      ownerWorkspaceId: row.ownerWorkspaceId,
      legacyOwnerUserId: row.creatorId,
      financialLocked: false,
      galleryImages,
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
      galleryImages: 0,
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
    galleryImages: 0,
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

async function lockTransferResources(
  tx: Prisma.TransactionClient,
  input: {
    sourceWorkspaceId: string;
    targetWorkspaceId: string;
    entityType: TransferableEntityType;
    entityId: string;
  },
) {
  const keys = new Set<string>([
    `rawag-workspace-storage:${input.sourceWorkspaceId}`,
    `rawag-workspace-storage:${input.targetWorkspaceId}`,
  ]);
  if (input.entityType === "product") {
    keys.add(`rawag-product-gallery:${input.entityId}`);
    for (const workspaceId of [input.sourceWorkspaceId, input.targetWorkspaceId]) {
      for (const tool of ["feedback", "alert", "offer"]) {
        keys.add(`rawag-growth:${workspaceId}:${tool}:${input.entityId}`);
      }
    }
  }

  for (const key of [...keys].sort()) {
    await acquireTransactionAdvisoryLock(tx, key);
  }
}

async function assertTargetCapacityForTransfer(
  tx: Prisma.TransactionClient,
  input: {
    sourceWorkspaceId: string;
    targetWorkspaceId: string;
    entityType: TransferableEntityType;
    entity: LocatedEntity;
  },
) {
  await lockTransferResources(tx, {
    sourceWorkspaceId: input.sourceWorkspaceId,
    targetWorkspaceId: input.targetWorkspaceId,
    entityType: input.entityType,
    entityId: input.entity.id,
  });

  const mediaOwnerTypes = input.entityType === "need" ? ["need", "idea"] : [input.entityType];
  const media = await tx.mediaAsset.findMany({
    where: {
      ownerType: { in: mediaOwnerTypes },
      ownerId: input.entity.id,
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
  if (movingBytes > 0 && currentStorage + movingBytes > limits.workspaceStorageBytes) {
    throw new WorkspaceError(
      "OWNERSHIP_TARGET_QUOTA_EXCEEDED",
      "فضای ذخیره‌سازی هویت مقصد برای انتقال این محتوا کافی نیست. ابتدا فضا آزاد یا پلن مقصد را ارتقا بده.",
      409,
    );
  }

  if (input.entityType === "product") {
    if (input.entity.galleryImages > limits.productGalleryImages) {
      throw new WorkspaceError(
        "OWNERSHIP_TARGET_QUOTA_EXCEEDED",
        `گالری این محصول از سقف ${limits.productGalleryImages.toLocaleString("fa-IR")} تصویر در پلن مقصد بیشتر است.`,
        409,
      );
    }

    const [feedbackActive, alertsActive, offersActive, targetAlertsOutsideProduct] = await Promise.all([
      tx.growthFeedbackForm.count({ where: { productId: input.entity.id, status: "active" } }),
      tx.performanceAlertRule.count({ where: { productId: input.entity.id, status: "active" } }),
      tx.productSpecialOffer.count({ where: { productId: input.entity.id, status: "active" } }),
      tx.performanceAlertRule.count({
        where: {
          workspaceId: input.targetWorkspaceId,
          status: "active",
          productId: { not: input.entity.id },
        },
      }),
    ]);

    if (feedbackActive > limits.activeFeedbackFormsPerEntity) {
      throw new WorkspaceError(
        "OWNERSHIP_TARGET_QUOTA_EXCEEDED",
        "پلن هویت مقصد ظرفیت فرم بازخورد فعال این محصول را ندارد. ابتدا فرم را متوقف یا پلن مقصد را ارتقا بده.",
        409,
      );
    }
    if (targetAlertsOutsideProduct + alertsActive > limits.activePerformanceAlertRules) {
      throw new WorkspaceError(
        "OWNERSHIP_TARGET_QUOTA_EXCEEDED",
        "انتقال، تعداد هشدارهای فعال هویت مقصد را از سقف پلن عبور می‌دهد. ابتدا هشدارها را مدیریت کن.",
        409,
      );
    }
    if (offersActive > limits.activeSpecialOffersPerProduct) {
      throw new WorkspaceError(
        "OWNERSHIP_TARGET_QUOTA_EXCEEDED",
        "تعداد پیشنهادهای ویژه فعال این محصول از سقف پلن هویت مقصد بیشتر است.",
        409,
      );
    }
  }

  return {
    mediaIds: movingMedia.map((asset) => asset.id),
    movingBytes,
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

    await acquireTransactionAdvisoryLock(tx, `rawag-ownership:${input.entityType}:${slug}`);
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

    const quota = await assertTargetCapacityForTransfer(tx, {
      sourceWorkspaceId,
      targetWorkspaceId,
      entityType: input.entityType,
      entity,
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
      quotaWarningCount: 0,
    });

    return {
      entityType: input.entityType,
      id: entity.id,
      slug: entity.slug,
      title: entity.title,
      sourceWorkspaceId,
      targetWorkspaceId,
      mediaAssetsMoved: quota.mediaIds.length,
      warnings: [] as string[],
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
