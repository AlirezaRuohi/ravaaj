import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { redis } from "@/lib/redis";
import { revokeUserSessions } from "@/lib/auth/session";
import { mergeWalletAccounts } from "@/lib/wallet/service";

export class AccountMergeConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AccountMergeConflictError";
  }
}

const mergeAliasKey = (userId: string) => `user-merge:${userId}`;

function toJsonValue(value: unknown): Prisma.InputJsonValue {
  // Prisma JSON does not accept Date instances or undefined values. Account
  // archives must remain serializable even when an included relation contains
  // timestamps.
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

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

async function mergeReactionRows(
  tx: Prisma.TransactionClient,
  sourceUserId: string,
  targetUserId: string,
) {
  const reactions = await tx.reaction.findMany({
    where: { userId: sourceUserId },
    select: { id: true, productId: true },
  });
  for (const reaction of reactions) {
    const duplicate = await tx.reaction.findUnique({
      where: { productId_userId: { productId: reaction.productId, userId: targetUserId } },
      select: { id: true },
    });
    if (duplicate) {
      await tx.reaction.delete({ where: { id: reaction.id } });
    } else {
      await tx.reaction.update({ where: { id: reaction.id }, data: { userId: targetUserId } });
    }
  }
}

async function mergePaymentGatewayAccessRows(
  tx: Prisma.TransactionClient,
  sourceUserId: string,
  targetUserId: string,
) {
  const rows = await tx.paymentGatewayAccess.findMany({
    where: { userId: sourceUserId },
    select: { id: true, gatewayId: true },
  });
  for (const row of rows) {
    await tx.paymentGatewayAccess.upsert({
      where: { gatewayId_userId: { gatewayId: row.gatewayId, userId: targetUserId } },
      create: { gatewayId: row.gatewayId, userId: targetUserId },
      update: {},
    });
    await tx.paymentGatewayAccess.delete({ where: { id: row.id } });
  }
}

async function mergeLaunchReminderRows(
  tx: Prisma.TransactionClient,
  sourceUserId: string,
  targetUserId: string,
) {
  const rows = await tx.launchReminder.findMany({
    where: { userId: sourceUserId },
    select: { id: true, launchKey: true, phone: true },
  });
  for (const row of rows) {
    const duplicate = await tx.launchReminder.findFirst({
      where: {
        id: { not: row.id },
        launchKey: row.launchKey,
        OR: [{ userId: targetUserId }, { phone: row.phone }],
      },
      select: { id: true },
    });
    if (duplicate) {
      await tx.launchReminder.delete({ where: { id: row.id } });
    } else {
      await tx.launchReminder.update({ where: { id: row.id }, data: { userId: targetUserId } });
    }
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

export type AdminAccountMergeOverride = {
  supportTicketId: string;
  reason: string;
  keepCreatorFrom?: "source" | "target";
  approvedByAdminId: string;
  approvedByEmail: string;
};

export async function mergeUserAccounts(input: {
  sourceUserId: string;
  targetUserId: string;
  verifiedEmail?: string;
  verifiedPhone?: string;
  adminOverride?: AdminAccountMergeOverride;
}) {
  if (!input.verifiedEmail && !input.verifiedPhone && !input.adminOverride) {
    throw new AccountMergeConflictError("راه ارتباطی تأییدشده برای ادغام مشخص نشده است.");
  }
  if (input.adminOverride && (!input.adminOverride.supportTicketId.trim() || input.adminOverride.reason.trim().length < 10)) {
    throw new AccountMergeConflictError("ادغام پشتیبانی به تیکت معتبر و دلیل کامل نیاز دارد.");
  }
  if (input.sourceUserId === input.targetUserId) {
    if (input.adminOverride) throw new AccountMergeConflictError("حساب مبدأ و مقصد نمی‌توانند یکسان باشند.");
    return prisma.user.update({
      where: { id: input.targetUserId },
      data: {
        ...(input.verifiedEmail ? { email: input.verifiedEmail, emailVerifiedAt: new Date() } : {}),
        ...(input.verifiedPhone ? { phone: input.verifiedPhone, phoneVerifiedAt: new Date() } : {}),
      },
    });
  }

  const result = await prisma.$transaction(async (tx) => {
    const lockKey = [input.sourceUserId, input.targetUserId].sort().join(":");
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`account-merge:${lockKey}`}))`;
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
    if (source.status !== "active" || target.status !== "active")
      throw new AccountMergeConflictError("ادغام فقط بین دو حساب فعال مجاز است.");
    if (source.mergedIntoUserId || target.mergedIntoUserId)
      throw new AccountMergeConflictError("یکی از حساب‌ها قبلاً ادغام شده است.");

    let supportTicket: { id: string } | null = null;
    if (input.adminOverride) {
      supportTicket = await tx.supportTicket.findFirst({
        where: {
          id: input.adminOverride.supportTicketId,
          category: "account_merge",
          status: { in: ["open", "answered"] },
          userId: target.id,
          message: { contains: source.id },
        },
        select: { id: true },
      });
      if (!supportTicket) throw new AccountMergeConflictError("تیکت بازِ معتبر برای این ادغام پیدا نشد.");
    } else if (source.creator && target.creator) {
      throw new AccountMergeConflictError("MERGE_SUPPORT_REQUIRED");
    }

    await tx.adminRecord.create({
      data: {
        entity: "accountMergeArchives",
        recordId: `merge-${source.id}-${target.id}-${Date.now()}`,
        status: "archived",
        riskLevel: "high",
        data: toJsonValue({
          sourceUserId: source.id,
          targetUserId: target.id,
          sourceIdentity: { phone: source.phone, email: source.email },
          targetIdentity: { phone: target.phone, email: target.email },
          sourceProfile: { name: source.name, username: source.username, role: source.role, city: source.city, bio: source.bio },
          sourceCreator: source.creator,
          targetCreator: target.creator,
          supportTicketId: input.adminOverride?.supportTicketId ?? null,
          reason: input.adminOverride?.reason ?? "verified_identity_merge",
          approvedByAdminId: input.adminOverride?.approvedByAdminId ?? null,
          approvedByEmail: input.adminOverride?.approvedByEmail ?? null,
          createdAt: new Date().toISOString(),
        }),
      },
    });

    await mergeInteractionRows(tx, source.id, target.id);
    await mergeDiscussionReports(tx, source.id, target.id);
    await mergeReactionRows(tx, source.id, target.id);
    await mergePaymentGatewayAccessRows(tx, source.id, target.id);
    await mergeLaunchReminderRows(tx, source.id, target.id);
    await mergeAdminRecordUserReferences(tx, source.id, target.id);
    await mergeWalletAccounts(tx, source.id, target.id);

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
      tx.notification.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.supportTicket.updateMany({
        where: { userId: source.id },
        data: { userId: target.id },
      }),
      tx.contactMessage.updateMany({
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
    } else if (source.creator && target.creator && input.adminOverride) {
      const keepSource = input.adminOverride.keepCreatorFrom === "source";
      const sourceMeta = (source.creator.metadata ?? {}) as Record<string, unknown>;
      const targetMeta = (target.creator.metadata ?? {}) as Record<string, unknown>;
      if (keepSource) {
        await tx.creator.update({
          where: { id: target.creator.id },
          data: {
            brandName: source.creator.brandName,
            bio: source.creator.bio,
            websiteUrl: source.creator.websiteUrl,
            trustLevel: source.creator.trustLevel,
            status: source.creator.status,
            verification: source.creator.verification,
            riskLevel: source.creator.riskLevel,
            metadata: { ...targetMeta, ...sourceMeta, mergedFromCreatorId: source.creator.id } as Prisma.InputJsonValue,
          },
        });
      }
      await tx.creator.update({
        where: { id: source.creator.id },
        data: {
          status: "merged",
          metadata: {
            ...sourceMeta,
            mergedIntoUserId: target.id,
            mergedIntoCreatorId: target.creator.id,
            archivedAt: new Date().toISOString(),
          } as Prisma.InputJsonValue,
        },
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

    const verifiedNow = new Date();
    const mergedEmail = input.verifiedEmail
      ?? (target.emailVerifiedAt ? target.email : null)
      ?? (source.emailVerifiedAt ? source.email : null)
      ?? target.email
      ?? source.email;
    const mergedEmailVerifiedAt = input.verifiedEmail
      ? verifiedNow
      : mergedEmail && mergedEmail === target.email
        ? target.emailVerifiedAt
        : mergedEmail && mergedEmail === source.email
          ? source.emailVerifiedAt
          : null;
    const mergedPhone = input.verifiedPhone
      ?? (target.phoneVerifiedAt ? target.phone : null)
      ?? (source.phoneVerifiedAt ? source.phone : null)
      ?? target.phone
      ?? source.phone;
    const mergedPhoneVerifiedAt = input.verifiedPhone
      ? verifiedNow
      : mergedPhone && mergedPhone === target.phone
        ? target.phoneVerifiedAt
        : mergedPhone && mergedPhone === source.phone
          ? source.phoneVerifiedAt
          : null;

    await tx.user.update({
      where: { id: source.id },
      data: {
        phone: null,
        phoneVerifiedAt: null,
        email: null,
        emailVerifiedAt: null,
        username: null,
        referralCode: null,
        status: "merged",
        mergedIntoUserId: target.id,
      },
    });

    const updatedTarget = await tx.user.update({
      where: { id: target.id },
      data: {
        email: mergedEmail,
        emailVerifiedAt: mergedEmailVerifiedAt,
        phone: mergedPhone,
        phoneVerifiedAt: mergedPhoneVerifiedAt,
        name: target.name ?? source.name,
        username: target.username ?? source.username,
        role: target.role ?? source.role,
        city: target.city ?? source.city,
        bio: target.bio ?? source.bio,
        avatar: target.avatar ?? source.avatar,
        profileCompleted: target.profileCompleted || source.profileCompleted,
        notificationSettings: toJsonValue(mergedNotificationSettings),
        dashboardShortcuts: toJsonValue(mergedDashboardShortcuts),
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

    if (supportTicket && input.adminOverride) {
      await tx.supportTicket.update({
        where: { id: supportTicket.id },
        data: {
          status: "closed",
          reply: `ادغام حساب با تأیید دوم انجام شد. دلیل: ${input.adminOverride.reason.slice(0, 1000)}`,
        },
      });
    }

    return updatedTarget;
  }, {
    maxWait: 10_000,
    timeout: 30_000,
  });

  // The database transaction is the source of truth. Session cleanup and the
  // Redis alias are best-effort follow-up work; a temporary Redis error must
  // not turn a completed account link into a false 500 response for the user.
  const cleanupTasks: Array<Promise<unknown>> = [
    revokeUserSessions(input.sourceUserId),
    redis.set(
      mergeAliasKey(input.sourceUserId),
      input.targetUserId,
      "EX",
      60 * 60 * 24 * 365,
    ),
  ];
  if (input.adminOverride) cleanupTasks.push(revokeUserSessions(input.targetUserId));

  const cleanupResults = await Promise.allSettled(cleanupTasks);
  cleanupResults.forEach((cleanupResult, index) => {
    if (cleanupResult.status === "rejected") {
      console.error("Post-merge account cleanup failed", {
        sourceUserId: input.sourceUserId,
        targetUserId: input.targetUserId,
        taskIndex: index,
        error:
          cleanupResult.reason instanceof Error
            ? cleanupResult.reason.message
            : String(cleanupResult.reason),
      });
    }
  });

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

export async function linkVerifiedPhone(userId: string, phone: string) {
  const normalizedPhone = phone.trim();
  const owner = await prisma.user.findUnique({
    where: { phone: normalizedPhone },
    select: { id: true },
  });
  if (!owner || owner.id === userId) {
    return prisma.user.update({
      where: { id: userId },
      data: { phone: normalizedPhone, phoneVerifiedAt: new Date() },
    });
  }
  return mergeUserAccounts({
    sourceUserId: owner.id,
    targetUserId: userId,
    verifiedPhone: normalizedPhone,
  });
}

export async function createMergeSupportTicket(input: {
  targetUserId: string;
  sourceUserId: string;
  identity: string;
}) {
  const existing = await prisma.supportTicket.findFirst({
    where: {
      userId: input.targetUserId,
      category: "account_merge",
      status: { in: ["open", "answered"] },
      message: { contains: input.sourceUserId },
    },
    select: { id: true },
  });
  if (existing) return existing;
  return prisma.supportTicket.create({
    data: {
      userId: input.targetUserId,
      category: "account_merge",
      subject: "درخواست ادغام دو حساب سازنده",
      message: `ادغام حساب ${input.sourceUserId} با حساب جاری پس از تأیید ${input.identity} نیازمند بررسی پشتیبانی است.`,
      status: "open",
    },
    select: { id: true },
  });
}
