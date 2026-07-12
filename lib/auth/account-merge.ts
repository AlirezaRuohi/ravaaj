import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";

export class AccountMergeConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountMergeConflictError";
  }
}

const mergeAliasKey = (userId: string) => `user-merge:${userId}`;

export async function resolveMergedUserId(userId: string) {
  let current = userId;
  for (let depth = 0; depth < 5; depth += 1) {
    const cached = await redis.get(mergeAliasKey(current));
    if (cached) {
      current = cached;
      continue;
    }
    const user = await prisma.user.findUnique({
      where: { id: current },
      select: { mergedIntoUserId: true },
    });
    if (!user?.mergedIntoUserId) break;
    await redis.set(
      mergeAliasKey(current),
      user.mergedIntoUserId,
      "EX",
      60 * 60 * 24 * 30,
    );
    current = user.mergedIntoUserId;
  }
  return current;
}

async function mergeInteractionRows(
  tx: Prisma.TransactionClient,
  sourceUserId: string,
  targetUserId: string,
) {
  const sourceRows = await tx.entityInteraction.findMany({
    where: { userId: sourceUserId },
  });
  for (const row of sourceRows) {
    const duplicate = await tx.entityInteraction.findUnique({
      where: {
        userId_entityType_slug_type: {
          userId: targetUserId,
          entityType: row.entityType,
          slug: row.slug,
          type: row.type,
        },
      },
      select: { id: true },
    });
    if (duplicate) await tx.entityInteraction.delete({ where: { id: row.id } });
    else
      await tx.entityInteraction.update({
        where: { id: row.id },
        data: { userId: targetUserId },
      });
  }
}

async function mergeDiscussionReports(
  tx: Prisma.TransactionClient,
  sourceUserId: string,
  targetUserId: string,
) {
  const reports = await tx.discussionReport.findMany({
    where: { reporterId: sourceUserId },
  });
  for (const report of reports) {
    const duplicate = await tx.discussionReport.findUnique({
      where: {
        discussionId_reporterId: {
          discussionId: report.discussionId,
          reporterId: targetUserId,
        },
      },
      select: { id: true },
    });
    if (duplicate)
      await tx.discussionReport.delete({ where: { id: report.id } });
    else
      await tx.discussionReport.update({
        where: { id: report.id },
        data: { reporterId: targetUserId },
      });
  }
}

async function mergeAdminRecordUserReferences(
  tx: Prisma.TransactionClient,
  sourceUserId: string,
  targetUserId: string,
) {
  const rows = await tx.adminRecord.findMany({
    where: {
      OR: [
        { data: { path: ["ownerUserId"], equals: sourceUserId } },
        { data: { path: ["userId"], equals: sourceUserId } },
        { data: { path: ["uploaderUserId"], equals: sourceUserId } },
        { data: { path: ["uploadedById"], equals: sourceUserId } },
        { data: { path: ["removedByUserId"], equals: sourceUserId } },
        { data: { path: ["ownerId"], equals: sourceUserId } },
      ],
    },
  });

  const directFields = [
    "ownerUserId",
    "userId",
    "uploaderUserId",
    "removedByUserId",
  ] as const;
  for (const row of rows) {
    const data = { ...((row.data ?? {}) as Record<string, unknown>) };
    let changed = false;
    for (const field of directFields) {
      if (data[field] === sourceUserId) {
        data[field] = targetUserId;
        changed = true;
      }
    }
    if (data.uploadedByType === "user" && data.uploadedById === sourceUserId) {
      data.uploadedById = targetUserId;
      changed = true;
    }
    if (data.ownerType === "user" && data.ownerId === sourceUserId) {
      data.ownerId = targetUserId;
      if (data.entityId === sourceUserId) data.entityId = targetUserId;
      changed = true;
    }
    if (changed) {
      await tx.adminRecord.update({
        where: { id: row.id },
        data: { data: data as Prisma.InputJsonValue },
      });
    }
  }
}

export async function mergeUserAccounts(input: {
  sourceUserId: string;
  targetUserId: string;
  verifiedEmail: string;
}) {
  if (input.sourceUserId === input.targetUserId) {
    return prisma.user.update({
      where: { id: input.targetUserId },
      data: { email: input.verifiedEmail, emailVerifiedAt: new Date() },
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const [source, target] = await Promise.all([
      tx.user.findUnique({
        where: { id: input.sourceUserId },
        include: { creator: true },
      }),
      tx.user.findUnique({
        where: { id: input.targetUserId },
        include: { creator: true },
      }),
    ]);
    if (!source || !target)
      throw new AccountMergeConflictError("یکی از حساب‌ها پیدا نشد.");
    if (source.mergedIntoUserId)
      throw new AccountMergeConflictError("این حساب قبلاً ادغام شده است.");
    if (source.creator && target.creator) {
      throw new AccountMergeConflictError(
        "هر دو حساب پروفایل سازنده دارند و برای ادغام نیاز به بررسی پشتیبانی است.",
      );
    }

    await mergeInteractionRows(tx, source.id, target.id);
    await mergeDiscussionReports(tx, source.id, target.id);
    await mergeAdminRecordUserReferences(tx, source.id, target.id);

    await Promise.all([
      tx.product.updateMany({
        where: { creatorId: source.id },
        data: { creatorId: target.id },
      }),
      tx.need.updateMany({
        where: { authorUserId: source.id },
        data: { authorUserId: target.id },
      }),
      tx.campaign.updateMany({
        where: { creatorId: source.id },
        data: { creatorId: target.id },
      }),
      tx.payment.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.campaignOrder.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.campaignStopRequest.updateMany({
        where: { requestedById: source.id },
        data: { requestedById: target.id },
      }),
      tx.discussion.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.discussionReply.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.reaction.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.notification.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.supportTicket.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.user.updateMany({
        where: { referredById: source.id, id: { not: target.id } },
        data: { referredById: target.id },
      }),
    ]);

    if (source.creator && !target.creator) {
      await tx.creator.update({
        where: { id: source.creator.id },
        data: { userId: target.id },
      });
    }

    const mergedNotificationSettings = {
      ...((source.notificationSettings as Record<string, unknown> | null) ??
        {}),
      ...((target.notificationSettings as Record<string, unknown> | null) ??
        {}),
    };
    const mergedDashboardShortcuts = {
      ...((source.dashboardShortcuts as Record<string, unknown> | null) ?? {}),
      ...((target.dashboardShortcuts as Record<string, unknown> | null) ?? {}),
    };

    await tx.user.update({
      where: { id: source.id },
      data: {
        phone: null,
        email: null,
        username: null,
        referralCode: null,
        credit: 0,
        status: "merged",
        mergedIntoUserId: target.id,
      },
    });

    const updatedTarget = await tx.user.update({
      where: { id: target.id },
      data: {
        email: input.verifiedEmail,
        emailVerifiedAt: new Date(),
        phone: target.phone ?? source.phone,
        phoneVerifiedAt: target.phone
          ? target.phoneVerifiedAt
          : source.phoneVerifiedAt,
        name: target.name ?? source.name,
        username: target.username ?? source.username,
        role: target.role ?? source.role,
        city: target.city ?? source.city,
        bio: target.bio ?? source.bio,
        avatar: target.avatar ?? source.avatar,
        profileCompleted: target.profileCompleted || source.profileCompleted,
        credit: { increment: source.credit },
        notificationSettings: mergedNotificationSettings,
        dashboardShortcuts: mergedDashboardShortcuts,
        referralCode: target.referralCode ?? source.referralCode,
        referredById:
          target.referredById === source.id
            ? source.referredById === target.id
              ? null
              : source.referredById
            : (target.referredById ??
              (source.referredById === target.id ? null : source.referredById)),
        lastLoginAt: new Date(),
      },
    });

    return updatedTarget;
  });

  await redis.set(
    mergeAliasKey(input.sourceUserId),
    input.targetUserId,
    "EX",
    60 * 60 * 24 * 365,
  );
  return result;
}

export async function linkVerifiedEmail(userId: string, email: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const owner = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });
  if (!owner || owner.id === userId) {
    return prisma.user.update({
      where: { id: userId },
      data: { email: normalizedEmail, emailVerifiedAt: new Date() },
    });
  }
  return mergeUserAccounts({
    sourceUserId: owner.id,
    targetUserId: userId,
    verifiedEmail: normalizedEmail,
  });
}
