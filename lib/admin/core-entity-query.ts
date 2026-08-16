import { Prisma } from "@prisma/client";
import { auditActionLabel, auditSubjectTitle, auditSummary, auditTargetLabel, summarizeAuditChanges } from "@/lib/admin/audit-labels";
import { prisma } from "@/lib/db/prisma";
import type { EntityKind } from "@/app/admin/_data/ravaj-template-db";

export type AdminCorePage = {
  total: number;
  page: number;
  pageSize: number;
  data: Array<Record<string, unknown>>;
};

type QueryOptions = {
  q?: string;
  status?: string | null;
  risk?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  page: number;
  pageSize: number;
};

function jsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function iso(value: Date | null | undefined) {
  return value?.toISOString() ?? null;
}

function maskedIban(value: unknown) {
  const iban = String(value ?? "").replace(/\s+/g, "").toUpperCase();
  if (!iban) return "";
  return `${iban.slice(0, 4)} •••• •••• •••• •••• ••${iban.slice(-4)}`;
}

function normalizedCommentType(value: string | null | undefined) {
  const text = String(value ?? "").trim().toLowerCase();
  if (["products", "product"].includes(text)) return "product";
  if (["campaigns", "campaign", "hamrahi"].includes(text)) return "campaign";
  if (["needs", "need", "ideas", "idea"].includes(text)) return "need";
  return text;
}

function discussionEntity(row: { productId: string | null; campaignId: string | null; needId: string | null }) {
  if (row.campaignId) return { entityType: "campaign", entityId: row.campaignId };
  if (row.productId) return { entityType: "product", entityId: row.productId };
  if (row.needId) return { entityType: "need", entityId: row.needId };
  return { entityType: "unknown", entityId: "" };
}

async function userPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const where: Prisma.UserWhereInput = {
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
            { username: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(options.status && options.status !== "all" ? { status: options.status } : {}),
    ...(options.risk && options.risk !== "all" ? { riskLevel: options.risk as never } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.user.findMany({ where, orderBy: { updatedAt: "desc" }, skip, take: options.pageSize, include: { walletAccount: true } }),
    prisma.user.count({ where }),
  ]);
  const ids = rows.map((row) => row.id);
  const profiles = ids.length
    ? await prisma.adminRecord.findMany({ where: { entity: "userAdminProfiles", recordId: { in: ids } } })
    : [];
  const overlay = new Map(profiles.map((row) => [row.recordId, jsonObject(row.data)]));
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => ({
      id: row.id,
      title: row.name || row.username || row.phone || row.email || row.id,
      name: row.name,
      username: row.username,
      phone: row.phone,
      email: row.email,
      role: row.role,
      status: row.status,
      riskLevel: row.riskLevel,
      city: row.city,
      credit: row.walletAccount?.bonusBalance ?? 0,
      walletCashBalance: row.walletAccount?.cashBalance ?? 0,
      walletBonusBalance: row.walletAccount?.bonusBalance ?? 0,
      walletReservedBalance: (row.walletAccount?.reservedCash ?? 0) + (row.walletAccount?.reservedBonus ?? 0),
      walletBalance: (row.walletAccount?.cashBalance ?? 0) + (row.walletAccount?.bonusBalance ?? 0),
      profileCompleted: row.profileCompleted,
      phoneVerifiedAt: iso(row.phoneVerifiedAt),
      emailVerifiedAt: iso(row.emailVerifiedAt),
      mergedIntoUserId: row.mergedIntoUserId,
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      ...overlay.get(row.id),
    })),
  };
}

async function creatorPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const where: Prisma.CreatorWhereInput = {
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { brandName: { contains: q, mode: "insensitive" } },
            { user: { is: { name: { contains: q, mode: "insensitive" } } } },
            { user: { is: { phone: { contains: q } } } },
            { user: { is: { email: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
    ...(options.status && options.status !== "all" ? { status: options.status } : {}),
    ...(options.risk && options.risk !== "all" ? { riskLevel: options.risk as never } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.creator.findMany({ where, include: { user: true }, orderBy: { updatedAt: "desc" }, skip, take: options.pageSize }),
    prisma.creator.count({ where }),
  ]);
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => ({
      id: row.id,
      userId: row.userId,
      title: row.brandName,
      brandName: row.brandName,
      name: row.user?.name ?? row.brandName,
      phone: row.user?.phone ?? null,
      email: row.user?.email ?? null,
      status: row.status,
      verification: row.verification,
      trustLevel: row.trustLevel,
      riskLevel: row.riskLevel,
      bio: row.bio,
      websiteUrl: row.websiteUrl,
      metadata: row.metadata,
      settlementIbanStatus: String(jsonObject(row.metadata).settlementIbanStatus ?? "missing"),
      shabaStatus: String(jsonObject(row.metadata).settlementIbanStatus ?? "missing"),
      maskedShaba: maskedIban(jsonObject(row.metadata).settlementIban),
      settlementIbanRejectionReason: jsonObject(row.metadata).settlementIbanRejectionReason ?? null,
      settlementIbanSubmittedAt: jsonObject(row.metadata).settlementIbanSubmittedAt ?? null,
      settlementIbanReviewedAt: jsonObject(row.metadata).settlementIbanReviewedAt ?? null,
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
    })),
  };
}

async function paymentPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const where: Prisma.PaymentWhereInput = {
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { orderCode: { contains: q, mode: "insensitive" } },
            { title: { contains: q, mode: "insensitive" } },
            { gatewayRef: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(options.status && options.status !== "all" ? { status: options.status as never } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.payment.findMany({ where, orderBy: { updatedAt: "desc" }, skip, take: options.pageSize }),
    prisma.payment.count({ where }),
  ]);
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => ({
      id: row.id,
      title: row.title,
      orderCode: row.orderCode,
      status: row.status,
      amount: row.amount,
      currency: row.currency,
      method: row.method,
      mock: row.mock,
      gatewayRef: row.gatewayRef,
      userId: row.userId,
      campaignId: row.campaignId,
      needId: row.needId,
      metadata: row.metadata,
      verifiedAt: iso(row.verifiedAt),
      failedAt: iso(row.failedAt),
      refundedAt: iso(row.refundedAt),
      refundReason: row.refundReason,
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
    })),
  };
}

async function settlementPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const where: Prisma.CampaignSettlementWhereInput = {
    ...(options.status && options.status !== "all" ? { status: options.status } : {}),
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { campaignId: { contains: q, mode: "insensitive" } },
            { campaign: { is: { title: { contains: q, mode: "insensitive" } } } },
            { campaign: { is: { slug: { contains: q, mode: "insensitive" } } } },
            { campaign: { is: { creator: { is: { name: { contains: q, mode: "insensitive" } } } } } },
          ],
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.campaignSettlement.findMany({
      where,
      include: {
        campaign: {
          select: {
            title: true,
            slug: true,
            creatorId: true,
            creator: {
              select: {
                name: true,
                phone: true,
                email: true,
                creator: { select: { metadata: true } },
              },
            },
          },
        },
      },
      orderBy: { updatedAt: "desc" },
      skip,
      take: options.pageSize,
    }),
    prisma.campaignSettlement.count({ where }),
  ]);
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => {
      const creatorMetadata = jsonObject(row.campaign.creator?.creator?.metadata);
      const settlementMetadata = jsonObject(row.metadata);
      return {
        id: row.id,
        title: `تسویه · ${row.campaign.title}`,
        status: row.status,
        campaignId: row.campaignId,
        campaignTitle: row.campaign.title,
        campaignSlug: row.campaign.slug,
        creatorId: row.campaign.creatorId,
        creatorName: row.campaign.creator?.name || row.campaign.creator?.phone || row.campaign.creator?.email || "—",
        shabaStatus: String(creatorMetadata.settlementIbanStatus ?? "missing"),
        maskedShaba: maskedIban(row.destinationIban || creatorMetadata.settlementIban),
        destinationAccountHolder: row.destinationAccountHolder,
        payoutReference: row.payoutReference,
        paidByAdminId: row.paidByAdminId,
        grossAmount: row.grossAmount,
        feeAmount: row.feeAmount,
        netAmount: row.netAmount,
        shippingAmount: row.shippingAmount,
        payoutAmount: row.payoutAmount,
        paidAmount: row.paidAmount,
        recoveryAmount: row.recoveryAmount,
        refundedAmount: row.refundedAmount,
        refundedShippingAmount: row.refundedShippingAmount,
        referenceCode: row.payoutReference ?? settlementMetadata.reference ?? null,
        financialDocumentNumber: row.payoutReference ?? settlementMetadata.reference ?? null,
        eligibleAt: iso(row.eligibleAt),
        processedAt: iso(row.processedAt),
        settledAt: iso(row.settledAt),
        metadata: row.metadata,
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.updatedAt),
      };
    }),
  };
}

async function auditPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const where: Prisma.AdminAuditLogWhereInput = q
    ? {
        OR: [
          { id: { contains: q, mode: "insensitive" } },
          { actorEmail: { contains: q, mode: "insensitive" } },
          { actionType: { contains: q, mode: "insensitive" } },
          { targetEntity: { contains: q, mode: "insensitive" } },
          { targetId: { contains: q, mode: "insensitive" } },
          { reason: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};
  const [rows, total] = await Promise.all([
    prisma.adminAuditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip, take: options.pageSize }),
    prisma.adminAuditLog.count({ where }),
  ]);
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => ({
      id: row.id,
      title: auditActionLabel(row.actionType),
      actorAdminId: row.actorAdminId,
      actorEmail: row.actorEmail,
      actionType: row.actionType,
      actionLabel: auditActionLabel(row.actionType),
      targetEntity: row.targetEntity,
      targetLabel: auditTargetLabel(row.targetEntity),
      targetId: row.targetId,
      subjectTitle: auditSubjectTitle(row.targetId, row.beforeValue, row.afterValue),
      summary: auditSummary({ actionType: row.actionType, targetEntity: row.targetEntity, targetId: row.targetId, before: row.beforeValue, after: row.afterValue, actorEmail: row.actorEmail }),
      changes: summarizeAuditChanges(row.beforeValue, row.afterValue),
      beforeValue: row.beforeValue,
      afterValue: row.afterValue,
      reason: row.reason,
      ipAddress: row.ipAddress,
      userAgent: row.userAgent,
      hash: row.hash,
      previousHash: row.previousHash,
      createdAt: iso(row.createdAt),
    })),
  };
}

async function discussionPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const entityType = normalizedCommentType(options.entityType);
  const where: Prisma.DiscussionWhereInput = {
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { question: { contains: q, mode: "insensitive" } },
            { userName: { contains: q, mode: "insensitive" } },
            { tag: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(options.status && options.status !== "all" ? { moderationStatus: options.status } : {}),
    ...(entityType === "product" ? { productId: options.entityId || { not: null } } : {}),
    ...(entityType === "campaign" ? { campaignId: options.entityId || { not: null } } : {}),
    ...(entityType === "need" ? { needId: options.entityId || { not: null } } : {}),
    ...(!entityType && options.entityId
      ? { OR: [{ productId: options.entityId }, { campaignId: options.entityId }, { needId: options.entityId }] }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.discussion.findMany({
      where,
      include: {
        user: { select: { name: true, phone: true } },
        product: { select: { title: true, slug: true } },
        campaign: { select: { title: true, slug: true } },
        need: { select: { title: true, slug: true } },
        _count: { select: { replies: true, reports: true } },
      },
      orderBy: { createdAt: "desc" },
      skip,
      take: options.pageSize,
    }),
    prisma.discussion.count({ where }),
  ]);
  const ids = rows.map((row) => row.id);
  const overlays = ids.length
    ? await prisma.adminRecord.findMany({ where: { entity: "comments", recordId: { in: ids } } })
    : [];
  const overlay = new Map(overlays.map((row) => [row.recordId, jsonObject(row.data)]));
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => {
      const relation = discussionEntity(row);
      const entity = row.campaign ?? row.product ?? row.need;
      return {
        id: row.id,
        title: `${row.tag || "گفت‌وگو"} · ${entity?.title || relation.entityId || "بدون مقصد"}`,
        status: row.moderationStatus,
        moderationStatus: row.moderationStatus,
        ...relation,
        entitySlug: entity?.slug ?? "",
        entityTitle: entity?.title ?? "",
        authorUserId: row.userId,
        authorName: row.userName || row.user?.name || row.user?.phone || "کاربر رواج",
        body: row.question,
        originalBody: row.question,
        tag: row.tag,
        reportCount: row._count.reports,
        replyCount: row._count.replies,
        riskLevel: row._count.reports >= 3 ? "high" : row._count.reports ? "medium" : "low",
        deleted: Boolean(row.deletedAt),
        createdAt: iso(row.createdAt),
        updatedAt: iso(row.editedAt ?? row.createdAt),
        ...overlay.get(row.id),
      };
    }),
  };
}

async function ticketPage(options: QueryOptions): Promise<AdminCorePage> {
  const skip = (options.page - 1) * options.pageSize;
  const q = options.q?.trim();
  const where: Prisma.SupportTicketWhereInput = {
    ...(q
      ? {
          OR: [
            { id: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
            { message: { contains: q, mode: "insensitive" } },
            { user: { is: { name: { contains: q, mode: "insensitive" } } } },
            { user: { is: { phone: { contains: q } } } },
          ],
        }
      : {}),
    ...(options.status && options.status !== "all" ? { status: options.status } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.supportTicket.findMany({
      where,
      include: { user: { select: { name: true, phone: true, email: true } }, messages: { orderBy: { createdAt: "asc" } } },
      orderBy: { updatedAt: "desc" },
      skip,
      take: options.pageSize,
    }),
    prisma.supportTicket.count({ where }),
  ]);
  const ids = rows.map((row) => row.id);
  const overlays = ids.length
    ? await prisma.adminRecord.findMany({ where: { entity: "tickets", recordId: { in: ids } } })
    : [];
  const overlay = new Map(overlays.map((row) => [row.recordId, jsonObject(row.data)]));
  return {
    total,
    page: options.page,
    pageSize: options.pageSize,
    data: rows.map((row) => ({
      id: row.id,
      title: row.subject,
      subject: row.subject,
      body: row.message,
      message: row.message,
      category: row.category,
      status: row.status,
      reply: row.reply,
      userId: row.userId,
      audienceName: row.user?.name || row.user?.phone || row.user?.email || "کاربر",
      messages: row.messages.map((message) => ({ ...message, createdAt: iso(message.createdAt) })),
      createdAt: iso(row.createdAt),
      updatedAt: iso(row.updatedAt),
      realTicket: true,
      ...overlay.get(row.id),
    })),
  };
}

export async function listAdminCoreEntity(entity: EntityKind, options: QueryOptions): Promise<AdminCorePage | null> {
  if (entity === "users") return userPage(options);
  if (entity === "creators") return creatorPage(options);
  if (entity === "payments") return paymentPage(options);
  if (entity === "settlements") return settlementPage(options);
  if (entity === "auditLogs") return auditPage(options);
  if (entity === "comments") return discussionPage(options);
  if (entity === "tickets") return ticketPage(options);
  return null;
}

export async function getAdminCoreEntity(entity: EntityKind, id: string) {
  const page = await listAdminCoreEntity(entity, {
    q: id,
    page: 1,
    pageSize: 10,
  });
  if (!page) return null;
  return page.data.find((row) => String(row.id).toLowerCase() === id.toLowerCase()) ?? null;
}
