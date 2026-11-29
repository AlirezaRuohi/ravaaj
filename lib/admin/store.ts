import { enqueueMakerPublication } from "@/lib/notifications/maker-publication";
import { Prisma } from "@prisma/client";
import { createAdminProvisionalUser } from "@/lib/admin/provisional-owners";
import { revalidateTag } from "next/cache";
import { prisma } from "@/lib/db/prisma";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { createApprovalRequest } from "@/lib/admin/approval-service";
import { revokeUserSessions } from "@/lib/auth/session";
import { permissionRequirementForEntityAction } from "@/lib/auth/admin-rbac";
import { emitNotificationEvent } from "@/lib/notifications/events";
import { emitAdminDecisionNotice } from "@/lib/notifications/admin-decision-events";
import { validatePhone } from "@/lib/auth/phone";
import { validateUsernamePolicy } from "@/lib/auth/username-policy";
import { normalizeNationalCode, validateNationalCode } from "@/lib/auth/national-code";
import { type EntityKind } from "@/app/api/admin/_mock/ravaj-template-db";
import { getStatus, nextStatusFor, type AnyRecord } from "@/app/admin/_lib/admin-config";
import {
  COMPLETED_FULFILLMENT_STATUSES,
  canTransitionFulfillment,
  isFulfillmentStatus,
  type FulfillmentStatus,
} from "@/lib/campaign-finance";
import { dbApplyApprovedProductEdit } from "@/lib/data/products";
import { dbApplyApprovedNeedEdit } from "@/lib/data/needs";
import { dbApplyApprovedCampaignEdit } from "@/lib/data/campaigns";
import { markManagedMediaAttachedFromValue } from "@/lib/admin/media-management";
import { reconcileCampaignFinancials, refundPaymentAndReconcile } from "@/lib/payments/reconciliation";
import { canAdminTransitionPaymentStatus } from "@/lib/payments/payment-state";
import { isValidIranIban, normalizeIranIban } from "@/lib/campaign-taxonomy";
import { campaignJsonRecord, campaignPaymentsOnPublishEnabled, pauseCampaignLifecycle, publishCampaignLifecycle, resumeCampaignLifecycle } from "@/lib/campaign-publication";
import { isValidIntegerInput, isValidTextInput, normalizeInputDigits } from "@/lib/validation/input-validation";
import { validateDashboardTextFields } from "@/lib/validation/dashboard-input-validation";

// Entities backed by real, normalized tables. Everything else in the template
// DB is persisted generically in `admin_records`.
const CORE_ENTITIES: EntityKind[] = ["users", "organizations", "creators", "products", "needs", "campaigns", "payments", "settlements"];

const REVIEW_STATUS = new Set([
  "draft", "pending_review", "needs_edit", "approved", "published", "paused", "rejected", "removed",
]);
const PAYMENT_STATUS = new Set(["created", "pending_gateway", "success", "failed", "refunded"]);

function fa(date: Date) {
  return date.toLocaleString("fa-IR");
}
function maskPhone(phone: string | null | undefined) {
  return phone && phone.length >= 8 ? `${phone.slice(0, 4)}***${phone.slice(-4)}` : phone ?? "";
}

// فهرست‌های ادمین مستقیماً و صفحه‌بندی‌شده از جداول اصلی/عملیاتی خوانده می‌شوند.
// مسیر Hydrate سراسری حذف شده تا هیچ درخواست پنل کل دیتابیس را وارد حافظه نکند.

export type AdminRecordMutationContext = {
  actorEmail?: string;
  actorAdminId?: string;
  ipAddress?: string;
  userAgent?: string;
};
type MutationResult =
  | { ok: true; status?: number; message: string; data?: AnyRecord }
  | { ok: false; status: number; error: string };

function cleanStr(value: unknown): string {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value).trim();
}
function toSafeNumber(value: unknown, fallback = 0): number {
  const normalized = normalizeInputDigits(value).replace(/[^\d-]/g, "");
  const number = Number(normalized);
  return Number.isFinite(number) ? number : fallback;
}
function normalizeCommentStatus(value: unknown): string {
  const status = cleanStr(value) || "published";
  return ["published", "pending_review", "flagged", "hidden", "removed", "rejected"].includes(status) ? status : "pending_review";
}
function normalizeRiskLevel(value: unknown): string {
  const risk = cleanStr(value) || "low";
  return ["low", "medium", "high", "critical"].includes(risk) ? risk : "low";
}
function normalizeEntityType(value: unknown): string {
  const type = cleanStr(value) || "product";
  return ["product", "campaign", "need", "idea", "user", "creator", "article"].includes(type) ? type : "product";
}
function stripUndefined(record: AnyRecord): AnyRecord {
  return Object.fromEntries(Object.entries(record).filter(([, value]) => value !== undefined));
}

export async function writeAdminRecordAudit(
  ctx: AdminRecordMutationContext,
  audit: { actionType: string; targetEntity: string; targetId: string; before?: unknown; after?: unknown; reason?: string | null },
) {
  return writeAdminAudit(ctx, audit);
}


async function resolveCoreDiscussionTarget(entityTypeValue: unknown, entityIdValue: unknown) {
  const entityType = normalizeEntityType(entityTypeValue);
  const entityId = cleanStr(entityIdValue);
  if (!entityId || !["product", "campaign", "need", "article"].includes(entityType)) return null;
  if (entityType === "article") {
    const row = await prisma.article.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
    return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { articleId: row.id } } : null;
  }
  if (entityType === "product") {
    const row = await prisma.product.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
    return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { productId: row.id } } : null;
  }
  if (entityType === "campaign") {
    const row = await prisma.campaign.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
    return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { campaignId: row.id } } : null;
  }
  const row = await prisma.need.findFirst({ where: { OR: [{ id: entityId }, { slug: entityId }] }, select: { id: true, title: true, slug: true } });
  return row ? { entityType, entityId: row.id, entityTitle: row.title, entitySlug: row.slug, relation: { needId: row.id } } : null;
}

function coreDiscussionAdminRow(d: {
  id: string;
  userId: string | null;
  userName: string | null;
  userRole: string | null;
  question: string;
  tag: string | null;
  moderationStatus: string;
  reportCount: number;
  editedAt: Date | null;
  deletedAt: Date | null;
  createdAt: Date;
}, target?: { entityType: string; entityId: string; entityTitle: string; entitySlug: string } | null): AnyRecord {
  return {
    id: d.id,
    title: `${d.tag || "گفت‌وگو"} · ${target?.entityTitle || target?.entityId || "بدون مقصد"}`,
    status: d.moderationStatus,
    moderationStatus: d.moderationStatus,
    entityType: target?.entityType ?? "",
    entityId: target?.entityId ?? "",
    entityTitle: target?.entityTitle ?? "",
    entitySlug: target?.entitySlug ?? "",
    authorUserId: d.userId ?? "ADMIN",
    authorName: d.userName ?? "ادمین رواج",
    body: d.question,
    originalBody: d.question,
    tag: d.tag ?? "",
    reportCount: d.reportCount,
    coreDiscussion: true,
    deleted: Boolean(d.deletedAt),
    createdAt: fa(d.createdAt),
    updatedAt: fa(d.editedAt ?? d.createdAt),
  };
}

export async function createAdminComment(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    body: { label: "متن کامنت", min: 1, max: 5000, multiline: true },
    title: { label: "عنوان کامنت", max: 140 },
    entityType: { label: "نوع مقصد", max: 40 },
    entityId: { label: "شناسه مقصد", min: 1, max: 240 },
    authorUserId: { label: "شناسه نویسنده", max: 240 },
    userId: { label: "شناسه کاربر", max: 240 },
    authorName: { label: "نام نویسنده", max: 120 },
    tag: { label: "برچسب", max: 40 },
    adminNote: { label: "یادداشت داخلی", max: 1200, multiline: true },
    originalBody: { label: "متن اصلی کامنت", max: 5000, multiline: true },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  if (body.reportCount !== undefined && !isValidIntegerInput(body.reportCount, { min: 0, max: 1_000_000 })) {
    return { ok: false, status: 400, error: "تعداد گزارش باید عدد صحیح بین صفر تا یک میلیون باشد." };
  }
  const commentBody = cleanStr(body.body);
  if (!commentBody) return { ok: false, status: 400, error: "متن کامنت الزامی است." };

  const entityId = cleanStr(body.entityId);
  if (!entityId) return { ok: false, status: 400, error: "شناسه موجودیت مقصد الزامی است." };

  const coreTarget = await resolveCoreDiscussionTarget(body.entityType, entityId);
  if (["product", "campaign", "need", "article"].includes(normalizeEntityType(body.entityType)) && !coreTarget) {
    return { ok: false, status: 404, error: "موجودیت مقصد پیدا نشد." };
  }
  if (coreTarget) {
    const authorId = cleanStr(body.authorUserId ?? body.userId);
    const author = authorId && authorId !== "ADMIN" ? await prisma.user.findUnique({ where: { id: authorId }, select: { id: true, name: true } }) : null;
    const status = normalizeCommentStatus(body.status ?? body.moderationStatus);
    const created = await prisma.discussion.create({
      data: {
        ...coreTarget.relation,
        userId: author?.id ?? null,
        userName: author?.name ?? (cleanStr(body.authorName) || "ادمین رواج"),
        userRole: "ادمین",
        question: commentBody,
        tag: cleanStr(body.tag) || "اطلاع‌رسانی",
        moderationStatus: status,
        reportCount: Math.max(0, toSafeNumber(body.reportCount, 0)),
        deletedAt: status === "removed" ? new Date() : null,
      },
    });
    const data = coreDiscussionAdminRow(created, coreTarget);
    await writeAdminRecordAudit(ctx, { actionType: "comment_create", targetEntity: "comments", targetId: created.id, after: data, reason: cleanStr(body.adminNote) || "ثبت گفت‌وگو توسط ادمین" });
    return { ok: true, status: 201, message: "گفت‌وگو با موفقیت ثبت شد.", data };
  }

  const now = fa(new Date());
  const recordId = cleanStr(body.id) || `CMT-${Date.now().toString(36).toUpperCase()}`;
  const status = normalizeCommentStatus(body.status ?? body.moderationStatus);
  const riskLevel = normalizeRiskLevel(body.riskLevel);
  const data: AnyRecord = {
    id: recordId,
    title: cleanStr(body.title) || `کامنت ادمین برای ${entityId}`,
    status,
    entityType: normalizeEntityType(body.entityType),
    entityId,
    authorUserId: cleanStr(body.authorUserId) || cleanStr(body.userId) || "ADMIN",
    body: commentBody,
    originalBody: cleanStr(body.originalBody) || commentBody,
    reportCount: Math.max(0, toSafeNumber(body.reportCount, 0)),
    moderationStatus: status,
    riskLevel,
    adminCreated: true,
    adminNote: cleanStr(body.adminNote) || undefined,
    createdAt: now,
    updatedAt: now,
  };

  const existing = await prisma.adminRecord.findFirst({ where: { entity: "comments", recordId: { equals: recordId, mode: "insensitive" } } });
  if (existing) return { ok: false, status: 409, error: "کامنتی با این شناسه قبلاً وجود دارد." };

  const cleanData = stripUndefined(data);
  await prisma.adminRecord.create({ data: { entity: "comments", recordId, data: cleanData, status, riskLevel } });
  await writeAdminRecordAudit(ctx, {
    actionType: "comment_create",
    targetEntity: "comments",
    targetId: recordId,
    after: cleanData,
    reason: cleanStr(body.adminNote) || "ثبت کامنت توسط ادمین",
  });

  return { ok: true, status: 201, message: "کامنت با موفقیت ثبت شد.", data };
}

export async function updateAdminCampaignOrder(
  id: string,
  body: Record<string, unknown>,
  ctx: AdminRecordMutationContext,
): Promise<MutationResult> {
  const orderId = cleanStr(id);
  if (!orderId) return { ok: false, status: 400, error: "شناسه سفارش معتبر نیست." };

  const requestedStatusValue = body.fulfillmentStatus ?? body.deliveryStatus ?? body.status;
  const requestedStatus = requestedStatusValue === undefined ? null : cleanStr(requestedStatusValue);
  if (requestedStatus !== null && !isFulfillmentStatus(requestedStatus)) {
    return { ok: false, status: 400, error: "وضعیت تحویل معتبر نیست." };
  }

  const outcome = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-order:${orderId}`}))`;
    const order = await tx.campaignOrder.findUnique({
      where: { id: orderId },
      include: {
        campaign: { select: { id: true, title: true, slug: true } },
        reward: { select: { id: true, title: true, kind: true, requiresShipping: true } },
        payment: { select: { id: true, orderCode: true, status: true } },
        user: { select: { id: true, name: true, phone: true } },
      },
    });
    if (!order) return { ok: false as const, status: 404, error: "سفارش همراهی پیدا نشد." };
    if (!isFulfillmentStatus(order.fulfillmentStatus)) {
      return { ok: false as const, status: 409, error: "وضعیت فعلی سفارش قدیمی یا نامعتبر است و باید ابتدا توسط عملیات اصلاح داده بررسی شود." };
    }

    const fulfillmentStatus = (requestedStatus ?? order.fulfillmentStatus) as FulfillmentStatus;
    const statusChanged = fulfillmentStatus !== order.fulfillmentStatus;
    if (statusChanged) {
      const transition = canTransitionFulfillment({
        from: order.fulfillmentStatus,
        to: fulfillmentStatus,
        rewardKind: order.rewardKind ?? order.reward?.kind ?? "donation",
        requiresShipping: order.rewardKind != null ? order.rewardRequiresShipping : Boolean(order.reward?.requiresShipping),
        paymentStatus: order.payment.status,
      });
      if (!transition.ok) return { ok: false as const, status: 409, error: transition.reason };
    }

    const trackingCode = body.trackingCode !== undefined ? cleanStr(body.trackingCode) : (order.trackingCode ?? "");
    const requiresShipping = order.rewardKind != null ? order.rewardRequiresShipping : Boolean(order.reward?.requiresShipping);
    if (fulfillmentStatus === "shipped" && requiresShipping && !trackingCode) {
      return { ok: false as const, status: 400, error: "برای هدیه فیزیکی کد رهگیری لازم است." };
    }

    const before: AnyRecord = {
      id: order.id,
      campaignId: order.campaignId,
      fulfillmentStatus: order.fulfillmentStatus,
      trackingCode: order.trackingCode ?? "",
      carrier: order.carrier ?? "",
      fulfillmentNote: order.fulfillmentNote ?? "",
      fulfilledAt: order.fulfilledAt?.toISOString() ?? null,
    };
    const changed = await tx.campaignOrder.updateMany({
      where: { id: order.id, fulfillmentStatus: order.fulfillmentStatus },
      data: {
        fulfillmentStatus,
        trackingCode: trackingCode || null,
        carrier: body.carrier !== undefined ? cleanStr(body.carrier) || null : order.carrier,
        fulfillmentNote: body.fulfillmentNote !== undefined || body.note !== undefined
          ? cleanStr(body.fulfillmentNote ?? body.note) || null
          : order.fulfillmentNote,
        fulfilledAt: COMPLETED_FULFILLMENT_STATUSES.includes(fulfillmentStatus)
          ? (order.fulfilledAt ?? new Date())
          : null,
      },
    });
    if (changed.count !== 1) {
      return { ok: false as const, status: 409, error: "وضعیت سفارش هم‌زمان تغییر کرد؛ صفحه را تازه کن." };
    }

    // Reservations are derived from successful, non-released orders. Admin
    // updates therefore cannot blindly re-open a canceled reward beyond its
    // capacity or desynchronize the campaign counters.
    await reconcileCampaignFinancials(tx, order.campaignId);
    const updated = await tx.campaignOrder.findUniqueOrThrow({
      where: { id: order.id },
      include: {
        campaign: { select: { id: true, title: true, slug: true } },
        reward: { select: { id: true, title: true, kind: true, requiresShipping: true } },
        payment: { select: { id: true, orderCode: true, status: true } },
        user: { select: { id: true, name: true, phone: true } },
      },
    });
    return { ok: true as const, order, updated, before, statusChanged };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

  if (!outcome.ok) return outcome;
  const { updated, before, statusChanged } = outcome;
  const data: AnyRecord = {
    id: updated.id,
    campaignId: updated.campaignId,
    campaignTitle: updated.campaign.title,
    campaignSlug: updated.campaign.slug,
    userId: updated.userId ?? "مهمان",
    userName: updated.user?.name ?? updated.user?.phone ?? updated.recipientName ?? "همراه ناشناس",
    rewardId: updated.rewardId ?? "",
    rewardTitle: updated.rewardTitle ?? updated.reward?.title ?? "همراهی بدون هدیه",
    paymentId: updated.paymentId,
    orderCode: updated.payment.orderCode,
    paymentStatus: updated.payment.status,
    amount: updated.amount,
    deliveryStatus: updated.fulfillmentStatus,
    fulfillmentStatus: updated.fulfillmentStatus,
    recipientName: updated.recipientName ?? "",
    recipientPhone: updated.recipientPhone ?? "",
    shippingProvince: updated.shippingProvince ?? "",
    shippingCity: updated.shippingCity ?? "",
    shippingAddress: updated.shippingAddress ?? "",
    postalCode: updated.postalCode ?? "",
    trackingCode: updated.trackingCode ?? "",
    carrier: updated.carrier ?? "",
    fulfillmentNote: updated.fulfillmentNote ?? "",
    fulfilledAt: updated.fulfilledAt ? fa(updated.fulfilledAt) : "",
    realCampaignOrder: true,
    createdAt: fa(updated.createdAt),
    updatedAt: fa(updated.updatedAt),
  };

  await writeAdminRecordAudit(ctx, {
    actionType: "campaign_order_fulfillment_update",
    targetEntity: "campaign_orders",
    targetId: updated.id,
    before,
    after: data,
    reason: cleanStr(body.reason) || cleanStr(body.adminNote) || "به‌روزرسانی وضعیت تحویل سفارش همراهی",
  });

  if (updated.userId && statusChanged) {
    const readyStatuses = new Set(["ready_to_ship", "digital_ready", "service_scheduled", "ready_for_pickup"]);
    const sentStatuses = new Set(["shipped", "digital_delivered", "service_completed", "picked_up"]);
    const eventType = readyStatuses.has(updated.fulfillmentStatus)
      ? "reward.ready"
      : sentStatuses.has(updated.fulfillmentStatus)
        ? "reward.shipped"
        : null;
    if (eventType) {
      await emitNotificationEvent({
        eventKey: `campaign-order:${updated.id}:${updated.fulfillmentStatus}`,
        type: eventType,
        entityType: "campaign",
        entityId: updated.id,
        entitySlug: updated.campaign.slug,
        ownerUserId: updated.userId,
        payload: {
          title: updated.rewardTitle ?? updated.reward?.title ?? "پاداش همراهی",
          campaignTitle: updated.campaign.title,
          fulfillmentStatus: updated.fulfillmentStatus,
          trackingCode: updated.trackingCode ?? null,
          targetHref: `/hamrahi/${encodeURIComponent(updated.campaign.slug)}`,
        },
        recipients: [{ type: "USER", id: updated.userId }],
      });
    }
  }

  return { ok: true, message: "وضعیت سفارش همراهی ذخیره شد.", data };
}

export async function updateAdminComment(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    body: { label: "متن کامنت", min: 1, max: 5000, multiline: true },
    title: { label: "عنوان کامنت", max: 140 },
    entityType: { label: "نوع مقصد", max: 40 },
    entityId: { label: "شناسه مقصد", min: 1, max: 240 },
    authorUserId: { label: "شناسه نویسنده", max: 240 },
    userId: { label: "شناسه کاربر", max: 240 },
    tag: { label: "برچسب", max: 40 },
    adminNote: { label: "یادداشت داخلی", max: 1200, multiline: true },
    reason: { label: "دلیل ویرایش", max: 1200, multiline: true },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  if (body.reportCount !== undefined && !isValidIntegerInput(body.reportCount, { min: 0, max: 1_000_000 })) {
    return { ok: false, status: 400, error: "تعداد گزارش باید عدد صحیح بین صفر تا یک میلیون باشد." };
  }
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کامنت معتبر نیست." };

  const core = await prisma.discussion.findUnique({
    where: { id: recordId },
    include: {
      product: { select: { id: true, title: true, slug: true } },
      campaign: { select: { id: true, title: true, slug: true } },
      need: { select: { id: true, title: true, slug: true } },
      article: { select: { id: true, title: true, slug: true } },
    },
  });
  if (core) {
    const status = body.status !== undefined || body.moderationStatus !== undefined ? normalizeCommentStatus(body.status ?? body.moderationStatus) : core.moderationStatus;
    const question = body.body !== undefined ? cleanStr(body.body) : core.question;
    if (!question) return { ok: false, status: 400, error: "متن کامنت نمی‌تواند خالی باشد." };
    const beforeTarget = core.article ? { entityType: "article", entityId: core.article.id, entityTitle: core.article.title, entitySlug: core.article.slug } : core.campaign ? { entityType: "campaign", entityId: core.campaign.id, entityTitle: core.campaign.title, entitySlug: core.campaign.slug } : core.product ? { entityType: "product", entityId: core.product.id, entityTitle: core.product.title, entitySlug: core.product.slug } : core.need ? { entityType: "need", entityId: core.need.id, entityTitle: core.need.title, entitySlug: core.need.slug } : null;
    const before = coreDiscussionAdminRow(core, beforeTarget);
    const updated = await prisma.discussion.update({
      where: { id: core.id },
      data: {
        question,
        tag: body.tag !== undefined ? cleanStr(body.tag) || null : core.tag,
        moderationStatus: status,
        reportCount: body.reportCount !== undefined ? Math.max(0, toSafeNumber(body.reportCount, core.reportCount)) : core.reportCount,
        editedAt: question !== core.question ? new Date() : core.editedAt,
        deletedAt: status === "removed" ? (core.deletedAt ?? new Date()) : null,
      },
    });
    const data = coreDiscussionAdminRow(updated, beforeTarget);
    await writeAdminRecordAudit(ctx, { actionType: "comment_update", targetEntity: "comments", targetId: recordId, before, after: data, reason: cleanStr(body.adminNote) || cleanStr(body.reason) || "مدیریت گفت‌وگو توسط ادمین" });
    return { ok: true, message: "گفت‌وگو با موفقیت ویرایش شد.", data };
  }

  const rec = await prisma.adminRecord.findFirst({ where: { entity: "comments", recordId: { equals: recordId, mode: "insensitive" } } });
  if (!rec) return { ok: false, status: 404, error: "کامنت پیدا نشد." };

  const before = rec.data as AnyRecord;
  const next: AnyRecord = { ...before };

  if (body.title !== undefined) next.title = cleanStr(body.title) || next.title;
  if (body.entityType !== undefined) next.entityType = normalizeEntityType(body.entityType);
  if (body.entityId !== undefined) {
    const entityId = cleanStr(body.entityId);
    if (!entityId) return { ok: false, status: 400, error: "شناسه موجودیت مقصد الزامی است." };
    next.entityId = entityId;
  }
  if (body.authorUserId !== undefined || body.userId !== undefined) next.authorUserId = cleanStr(body.authorUserId ?? body.userId) || "ADMIN";
  if (body.body !== undefined) {
    const commentBody = cleanStr(body.body);
    if (!commentBody) return { ok: false, status: 400, error: "متن کامنت نمی‌تواند خالی باشد." };
    if (!next.originalBody) next.originalBody = before.body ?? commentBody;
    next.body = commentBody;
    next.adminEdited = true;
    next.adminEditedAt = fa(new Date());
    next.adminEditReason = cleanStr(body.adminNote) || cleanStr(body.reason) || undefined;
  }
  if (body.status !== undefined || body.moderationStatus !== undefined) {
    const status = normalizeCommentStatus(body.status ?? body.moderationStatus);
    next.status = status;
    next.moderationStatus = status;
  }
  if (body.riskLevel !== undefined) next.riskLevel = normalizeRiskLevel(body.riskLevel);
  if (body.reportCount !== undefined) next.reportCount = Math.max(0, toSafeNumber(body.reportCount, 0));
  if (body.adminNote !== undefined) next.adminNote = cleanStr(body.adminNote) || undefined;
  next.updatedAt = fa(new Date());

  const status = String(next.status ?? "published");
  const riskLevel = normalizeRiskLevel(next.riskLevel);
  const cleanNext = stripUndefined(next);
  await prisma.adminRecord.update({ where: { id: rec.id }, data: { data: cleanNext, status, riskLevel } });
  await writeAdminRecordAudit(ctx, {
    actionType: "comment_update",
    targetEntity: "comments",
    targetId: recordId,
    before,
    after: cleanNext,
    reason: cleanStr(body.adminNote) || cleanStr(body.reason) || "ویرایش کامنت توسط ادمین",
  });

  return { ok: true, message: "کامنت با موفقیت ویرایش شد.", data: cleanNext };
}

export async function deleteAdminComment(id: string, ctx: AdminRecordMutationContext, reason?: string): Promise<MutationResult> {
  if (reason !== undefined && !isValidTextInput(reason, { max: 1200, multiline: true })) {
    return { ok: false, status: 400, error: "دلیل حذف حداکثر می‌تواند ۱۲۰۰ نویسه باشد." };
  }
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کامنت معتبر نیست." };
  const core = await prisma.discussion.findUnique({
    where: { id: recordId },
    include: {
      product: { select: { id: true, title: true, slug: true } },
      campaign: { select: { id: true, title: true, slug: true } },
      need: { select: { id: true, title: true, slug: true } },
      article: { select: { id: true, title: true, slug: true } },
    },
  });
  if (core) {
    const target = core.article ? { entityType: "article", entityId: core.article.id, entityTitle: core.article.title, entitySlug: core.article.slug } : core.campaign ? { entityType: "campaign", entityId: core.campaign.id, entityTitle: core.campaign.title, entitySlug: core.campaign.slug } : core.product ? { entityType: "product", entityId: core.product.id, entityTitle: core.product.title, entitySlug: core.product.slug } : core.need ? { entityType: "need", entityId: core.need.id, entityTitle: core.need.title, entitySlug: core.need.slug } : null;
    const before = coreDiscussionAdminRow(core, target);
    await prisma.discussion.update({ where: { id: core.id }, data: { moderationStatus: "removed", deletedAt: new Date(), editedAt: new Date() } });
    await writeAdminRecordAudit(ctx, { actionType: "comment_remove", targetEntity: "comments", targetId: recordId, before, after: { ...before, status: "removed", moderationStatus: "removed", deleted: true }, reason: cleanStr(reason) || "حذف گفت‌وگو توسط ادمین" });
    return { ok: true, message: "گفت‌وگو از نمایش عمومی حذف شد.", data: { id: recordId, deleted: true } };
  }

  const rec = await prisma.adminRecord.findFirst({ where: { entity: "comments", recordId: { equals: recordId, mode: "insensitive" } } });
  if (!rec) return { ok: false, status: 404, error: "کامنت پیدا نشد." };

  const before = rec.data as AnyRecord;
  const after = { ...before, status: "removed", moderationStatus: "removed", deletedAt: new Date().toISOString() };
  await prisma.adminRecord.update({ where: { id: rec.id }, data: { status: "removed", data: after } });
  await writeAdminRecordAudit(ctx, {
    actionType: "comment_delete",
    targetEntity: "comments",
    targetId: recordId,
    before,
    after,
    reason: cleanStr(reason) || "حذف کامنت توسط ادمین",
  });

  return { ok: true, message: "کامنت از نمایش عمومی حذف شد.", data: { id: recordId, deleted: true } };
}

function normalizeUserStatus(value: unknown): string {
  const status = cleanStr(value) || "active";
  return ["active", "needs_review", "limited", "suspended", "banned", "removed"].includes(status) ? status : "needs_review";
}

function normalizeRestrictions(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean);
  return cleanStr(value).split(",").map(cleanStr).filter(Boolean);
}
function normalizeBoolean(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  return ["true", "1", "yes", "on", "بله", "تایید", "تأیید"].includes(cleanStr(value).toLowerCase());
}
function normalizeListValue(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean);
  return cleanStr(value).split(/[،,\n]/).map(cleanStr).filter(Boolean);
}
function normalizeOptionalString(value: unknown): string | undefined {
  const next = cleanStr(value);
  return next ? next : undefined;
}
class AdminUserInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminUserInputError";
  }
}

class AdminUserConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AdminUserConflictError";
  }
}

function normalizeEmail(value: unknown): string | null {
  const email = cleanStr(value).toLowerCase();
  if (!email) return null;
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new AdminUserInputError("ایمیل معتبر نیست.");
  }
  return email;
}
function normalizeAdminPhone(value: unknown): string {
  const result = validatePhone(cleanStr(value));
  if (!result.ok) throw new AdminUserInputError(result.message);
  return result.phone;
}
function normalizeOptionalAdminPhone(value: unknown): string | null {
  const phone = cleanStr(value);
  return phone ? normalizeAdminPhone(phone) : null;
}
function adminUsernameValidationError(value: unknown): string | null {
  const result = validateUsernamePolicy(value, { optional: true });
  return result.ok ? null : result.message;
}

const USER_AUTHORIZATION_FIELDS = new Set([
  "accessLevel",
  "role",
  "userRole",
  "userRoleLabel",
]);

function adminUserAuthorizationFieldError(body: Record<string, unknown>) {
  const field = Object.keys(body).find((key) => USER_AUTHORIZATION_FIELDS.has(key));
  return field
    ? "دسترسی مدیریتی از پرونده کاربر قابل تغییر نیست. برای اعطای دسترسی از بخش «ادمین‌ها» و حساب مدیریتی مستقل استفاده کنید."
    : null;
}
function prismaKnownError(error: unknown): Prisma.PrismaClientKnownRequestError | null {
  return error instanceof Prisma.PrismaClientKnownRequestError ? error : null;
}
function isUniqueConflict(error: unknown) {
  return prismaKnownError(error)?.code === "P2002";
}
function uniqueConflictMessage(error: unknown) {
  const known = prismaKnownError(error);
  if (known?.code !== "P2002") return "عملیات کاربر ناموفق بود.";
  const fields = Array.isArray(known.meta?.target) ? known.meta?.target.map(String).join("، ") : String(known.meta?.target ?? "فیلد یکتا");
  if (fields.includes("phone")) return "این موبایل قبلاً برای کاربر دیگری ثبت شده است.";
  if (fields.includes("email")) return "این ایمیل قبلاً برای کاربر دیگری ثبت شده است.";
  if (fields.includes("username")) return "این نام کاربری قبلاً گرفته شده است.";
  if (fields.includes("referralCode")) return "این کد معرفی قبلاً استفاده شده است.";
  return "یکی از فیلدهای یکتا قبلاً ثبت شده است.";
}

function adminUserMutationFailure(
  operation: string,
  ctx: AdminRecordMutationContext,
  error: unknown,
  fallback: string,
): MutationResult {
  if (error instanceof AdminUserInputError) {
    return { ok: false, status: 400, error: error.message };
  }
  if (error instanceof AdminUserConflictError) {
    return { ok: false, status: 409, error: error.message };
  }
  if (isUniqueConflict(error)) {
    return { ok: false, status: 409, error: uniqueConflictMessage(error) };
  }

  const known = prismaKnownError(error);
  console.error(`[admin:user-${operation}] failed`, {
    actorAdminId: ctx.actorAdminId,
    prismaCode: known?.code,
    message: error instanceof Error ? error.message : String(error),
  });
  return { ok: false, status: 500, error: fallback };
}

function buildUserProfileRecord(id: string, body: Record<string, unknown>, before?: AnyRecord): AnyRecord {
  const now = fa(new Date());
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const take = (key: string, fallback = "") => (has(key) ? cleanStr(body[key]) : cleanStr(before?.[key]) || fallback);
  const takeAny = (keys: string[], fallback = "") => {
    for (const key of keys) if (has(key)) return cleanStr(body[key]);
    for (const key of keys) {
      const value = cleanStr(before?.[key]);
      if (value) return value;
    }
    return fallback;
  };

  const phone = take("phone");
  const status = normalizeUserStatus(body.status ?? before?.status);
  const name = take("name", take("displayName", id)) || id;
  const verified = normalizeBoolean(body.verified ?? body.profileCompleted ?? before?.verified ?? before?.profileCompleted);
  // موجودی از فرم عمومی کاربر قابل ویرایش نیست. عدد قدیمی فقط برای نمایش
  // سازگاری نگه داشته می‌شود و تغییر واقعی باید از عملیات ledger انجام شود.
  const canonicalCredit = toSafeNumber(before?.credit ?? before?.walletBalance, 0);
  const data: AnyRecord = {
    ...(before ?? {}),
    id,
    title: name,
    name,
    username: take("username") || undefined,
    displayName: take("displayName", name),
    phone,
    maskedPhone: maskPhone(phone),
    email: take("email") || undefined,
    nationalCode: takeAny(["nationalCode", "idNumber"]) || undefined,
    birthDate: take("birthDate") || undefined,
    gender: take("gender") || undefined,
    province: take("province") || undefined,
    city: take("city") || undefined,
    address: take("address") || undefined,
    postalCode: take("postalCode") || undefined,
    avatarUrl: takeAny(["avatarUrl", "avatar"]) || undefined,
    bio: take("bio") || undefined,
    accessLevel: take("accessLevel", "standard"),
    status,
    credit: canonicalCredit,
    // walletBalance فقط alias نمایشی اعتبار هدیه است؛ منبع قطعی WalletAccount و ledger است.
    walletBalance: canonicalCredit,
    trustScore: toSafeNumber(has("trustScore") ? body.trustScore : before?.trustScore, 0),
    riskLevel: normalizeRiskLevel(body.riskLevel ?? before?.riskLevel),
    kycStatus: take("kycStatus", "not_started"),
    verified,
    profileCompleted: verified,
    phoneVerified: normalizeBoolean(body.phoneVerified ?? before?.phoneVerified),
    emailVerified: normalizeBoolean(body.emailVerified ?? before?.emailVerified),
    restrictions: normalizeRestrictions(has("restrictions") ? body.restrictions : before?.restrictions),
    restrictionReason: takeAny(["restrictionReason", "reason"]) || undefined,
    loginBlockedUntil: take("loginBlockedUntil") || undefined,
    segment: take("segment") || undefined,
    source: take("source") || undefined,
    referralCode: take("referralCode") || undefined,
    tags: normalizeListValue(has("tags") ? body.tags : has("tagsText") ? body.tagsText : before?.tags ?? before?.tagsText),
    badges: normalizeListValue(has("badges") ? body.badges : has("badgesText") ? body.badgesText : before?.badges ?? before?.badgesText),
    internalNote: take("internalNote") || undefined,
    adminManaged: true,
    adminOnly: false,
    realUser: true,
    joinedAt: cleanStr(before?.joinedAt) || cleanStr(before?.createdAt) || now,
    createdAt: cleanStr(before?.createdAt) || now,
    updatedAt: now,
    stats: before?.stats ?? { payments: 0, refunds: 0, comments: 0, signals: 0 },
  };
  delete data.accessLevel;
  delete data.role;
  delete data.userRole;
  delete data.userRoleLabel;
  return stripUndefined(data);
}

function coreUserDataFromProfile(profile: AnyRecord) {
  const email = normalizeEmail(profile.email);
  return stripUndefined({
    phone: normalizeOptionalAdminPhone(profile.phone),
    email,
    name: cleanStr(profile.name) || null,
    username: normalizeOptionalString(profile.username) ?? null,
    status: normalizeUserStatus(profile.status),
    riskLevel: normalizeRiskLevel(profile.riskLevel) as never,
    profileCompleted: Boolean(profile.verified ?? profile.profileCompleted),
    city: normalizeOptionalString(profile.city) ?? null,
    bio: normalizeOptionalString(profile.bio) ?? null,
    avatar: normalizeOptionalString(profile.avatarUrl ?? profile.avatar) ?? null,
    referralCode: normalizeOptionalString(profile.referralCode) ?? null,
  });
}

async function upsertUserProfile(id: string, profile: AnyRecord) {
  const rec = await prisma.adminRecord.findFirst({ where: { entity: "userAdminProfiles", recordId: { equals: id, mode: "insensitive" } } });
  if (rec) {
    await prisma.adminRecord.update({ where: { id: rec.id }, data: { data: profile, status: String(profile.status ?? "active"), riskLevel: String(profile.riskLevel ?? "low") } });
  } else {
    await prisma.adminRecord.create({ data: { entity: "userAdminProfiles", recordId: id, data: profile, status: String(profile.status ?? "active"), riskLevel: String(profile.riskLevel ?? "low") } });
  }
}

async function upsertUserProfileInTransaction(
  tx: Prisma.TransactionClient,
  id: string,
  profile: AnyRecord,
) {
  const rec = await tx.adminRecord.findFirst({
    where: { entity: "userAdminProfiles", recordId: { equals: id, mode: "insensitive" } },
  });
  if (rec) {
    await tx.adminRecord.update({
      where: { id: rec.id },
      data: {
        data: profile,
        status: String(profile.status ?? "active"),
        riskLevel: String(profile.riskLevel ?? "low"),
      },
    });
  } else {
    await tx.adminRecord.create({
      data: {
        entity: "userAdminProfiles",
        recordId: id,
        data: profile,
        status: String(profile.status ?? "active"),
        riskLevel: String(profile.riskLevel ?? "low"),
      },
    });
  }
}

const NATIONAL_CODE_CLAIM_ENTITY = "userNationalCodeClaims";

async function legacyNationalCodeOwner(
  tx: Prisma.TransactionClient,
  nationalCode: string,
  excludeUserId: string | null,
) {
  const rows = await tx.$queryRaw<Array<{ recordId: string }>>`
    SELECT "recordId"
    FROM "admin_records"
    WHERE "entity" = 'userAdminProfiles'
      AND (${excludeUserId}::text IS NULL OR lower("recordId") <> lower(${excludeUserId}))
      AND regexp_replace(
        translate(
          COALESCE(NULLIF("data"->>'nationalCode', ''), "data"->>'idNumber', ''),
          '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',
          '01234567890123456789'
        ),
        '[^0-9]',
        '',
        'g'
      ) = ${nationalCode}
    LIMIT 1
  `;
  return rows[0]?.recordId ?? null;
}

async function replaceNationalCodeClaim(
  tx: Prisma.TransactionClient,
  userId: string,
  previousNationalCode: string | null,
  nextNationalCode: string | null,
) {
  if (nextNationalCode) {
    const legacyOwner = await legacyNationalCodeOwner(tx, nextNationalCode, userId);
    if (legacyOwner) {
      throw new AdminUserConflictError("این کد ملی قبلاً برای کاربر دیگری ثبت شده است.");
    }

    const existingClaim = await tx.adminRecord.findUnique({
      where: {
        entity_recordId: {
          entity: NATIONAL_CODE_CLAIM_ENTITY,
          recordId: nextNationalCode,
        },
      },
      select: { id: true, data: true },
    });
    const existingUserId =
      existingClaim?.data &&
      typeof existingClaim.data === "object" &&
      !Array.isArray(existingClaim.data)
        ? String((existingClaim.data as Record<string, unknown>).userId ?? "")
        : "";

    if (existingClaim && existingUserId !== userId) {
      throw new AdminUserConflictError("این کد ملی قبلاً برای کاربر دیگری ثبت شده است.");
    }

    if (!existingClaim) {
      try {
        await tx.adminRecord.create({
          data: {
            entity: NATIONAL_CODE_CLAIM_ENTITY,
            recordId: nextNationalCode,
            data: {
              userId,
              nationalCode: nextNationalCode,
              claimedAt: new Date().toISOString(),
            },
            status: "active",
          },
          select: { id: true },
        });
      } catch (error) {
        if (isUniqueConflict(error)) {
          throw new AdminUserConflictError("این کد ملی قبلاً برای کاربر دیگری ثبت شده است.");
        }
        throw error;
      }
    }
  }

  if (previousNationalCode && previousNationalCode !== nextNationalCode) {
    const previousClaim = await tx.adminRecord.findUnique({
      where: {
        entity_recordId: {
          entity: NATIONAL_CODE_CLAIM_ENTITY,
          recordId: previousNationalCode,
        },
      },
      select: { id: true, data: true },
    });
    const previousUserId =
      previousClaim?.data &&
      typeof previousClaim.data === "object" &&
      !Array.isArray(previousClaim.data)
        ? String((previousClaim.data as Record<string, unknown>).userId ?? "")
        : "";
    if (previousClaim && previousUserId === userId) {
      await tx.adminRecord.delete({ where: { id: previousClaim.id } });
    }
  }
}
async function findUserProfile(id: string): Promise<AnyRecord | undefined> {
  const rec = await prisma.adminRecord.findFirst({ where: { entity: "userAdminProfiles", recordId: { equals: id, mode: "insensitive" } } });
  return rec?.data as AnyRecord | undefined;
}
async function getMergedUser(id: string): Promise<AnyRecord | undefined> {
  const [user, profile] = await Promise.all([
    prisma.user.findFirst({ where: { id: { equals: id, mode: "insensitive" } }, include: { walletAccount: true } }),
    findUserProfile(id),
  ]);
  if (!user && !profile) return undefined;
  const core: AnyRecord = user
    ? {
        id: user.id,
        name: user.name ?? "بدون نام",
        title: user.name ?? user.phone ?? user.email ?? "بدون نام",
        username: user.username ?? "",
        displayName: user.name ?? user.username ?? user.phone ?? user.email ?? "کاربر رواج",
        status: user.status,
        phone: user.phone ?? "",
        maskedPhone: maskPhone(user.phone),
        email: user.email ?? "",
        phoneVerified: Boolean(user.phoneVerifiedAt),
        emailVerified: Boolean(user.emailVerifiedAt),
        city: user.city ?? "",
        bio: user.bio ?? "",
        avatarUrl: user.avatar ?? "",
        avatar: user.avatar ?? "",
        credit: user.walletAccount?.bonusBalance ?? 0,
        walletCashBalance: user.walletAccount?.cashBalance ?? 0,
        walletBonusBalance: user.walletAccount?.bonusBalance ?? 0,
        walletReservedBalance: (user.walletAccount?.reservedCash ?? 0) + (user.walletAccount?.reservedBonus ?? 0),
        walletBalance: (user.walletAccount?.cashBalance ?? 0) + (user.walletAccount?.bonusBalance ?? 0),
        profileCompleted: user.profileCompleted,
        verified: user.profileCompleted,
        riskLevel: user.riskLevel,
        referralCode: user.referralCode ?? "",
        referredById: user.referredById ?? "",
        lastLoginAt: user.lastLoginAt ? fa(user.lastLoginAt) : "—",
        createdAt: fa(user.createdAt),
        updatedAt: fa(user.updatedAt),
      }
    : { id };
  // دادهٔ جدول users منبع قطعی هویت و وضعیت است. credit در خروجی پنل فقط
  // alias سازگاری برای WalletAccount.bonusBalance است، نه یک ستون قابل‌نوشتن.
  const sanitizedProfile = { ...(profile ?? {}) };
  delete sanitizedProfile.role;
  delete sanitizedProfile.userRole;
  delete sanitizedProfile.userRoleLabel;
  return user
    ? { ...sanitizedProfile, ...core, id: user.id }
    : { ...sanitizedProfile, id };
}

export async function createAdminUser(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  if (body.provisionedByAdmin === true || (!cleanStr(body.phone) && !cleanStr(body.email))) return createAdminProvisionalUser(body, ctx);
  const authorizationFieldError = adminUserAuthorizationFieldError(body);
  if (authorizationFieldError) return { ok: false, status: 400, error: authorizationFieldError };
  const name = cleanStr(body.name);
  if (!name) return { ok: false, status: 400, error: "نام کاربر الزامی است." };
  const usernameError = adminUsernameValidationError(body.username);
  if (usernameError) return { ok: false, status: 400, error: usernameError };

  const nationalCodeValidation = validateNationalCode(
    body.nationalCode ?? body.idNumber,
    { optional: true },
  );
  if (!nationalCodeValidation.ok) {
    return { ok: false, status: 400, error: nationalCodeValidation.message };
  }
  const normalizedBody: Record<string, unknown> = {
    ...body,
    nationalCode: nationalCodeValidation.nationalCode ?? "",
  };

  try {
    const phone = normalizeOptionalAdminPhone(body.phone);
    const requestedId = cleanStr(body.id);
    const email = normalizeEmail(body.email);
    if (!phone && !email) {
      return { ok: false, status: 400, error: "برای ساخت کاربر حداقل یک موبایل یا ایمیل معتبر وارد کنید." };
    }

    const result = await prisma.$transaction(async (tx) => {
      const uniqueChecks = [
        requestedId ? { id: requestedId } : null,
        phone ? { phone } : null,
        email ? { email } : null,
        normalizeOptionalString(body.username) ? { username: normalizeOptionalString(body.username) } : null,
        normalizeOptionalString(body.referralCode) ? { referralCode: normalizeOptionalString(body.referralCode) } : null,
      ].filter(Boolean);

      const duplicate = await tx.user.findFirst({
        where: { OR: uniqueChecks as never },
        select: { id: true },
      });
      if (duplicate) {
        throw new AdminUserConflictError("کاربری با این شناسه، موبایل، ایمیل یا نام کاربری قبلاً وجود دارد.");
      }

      let profile = buildUserProfileRecord(
        requestedId || "new-user",
        { ...normalizedBody, phone: phone ?? "", name },
      );
      const coreData = coreUserDataFromProfile(profile);
      const user = await tx.user.create({
        data: { ...(requestedId ? { id: requestedId } : {}), ...coreData, role: "explorer" } as never,
      });
      profile = buildUserProfileRecord(
        user.id,
        { ...normalizedBody, phone: phone ?? "", name },
        { ...profile, id: user.id, createdAt: fa(user.createdAt), joinedAt: fa(user.createdAt) },
      );

      await replaceNationalCodeClaim(
        tx,
        user.id,
        null,
        nationalCodeValidation.nationalCode,
      );
      await upsertUserProfileInTransaction(tx, user.id, profile);
      return { user, profile };
    });

    await markManagedMediaAttachedFromValue(result.profile.avatarUrl).catch((error) => console.error("[admin:avatar-attachment]", error));
    await writeAdminRecordAudit(ctx, {
      actionType: "user_create_real",
      targetEntity: "users",
      targetId: result.user.id,
      after: result.profile,
      reason: cleanStr(body.internalNote) || "ساخت کاربر واقعی توسط ادمین",
    });

    return { ok: true, status: 201, message: "کاربر واقعی با موفقیت ساخته شد.", data: result.profile };
  } catch (error) {
    return adminUserMutationFailure(
      "create",
      ctx,
      error,
      "ساخت کاربر انجام نشد. دوباره تلاش کنید؛ اگر مشکل ادامه داشت شناسه درخواست را از لاگ سرور بررسی کنید.",
    );
  }
}

// کاربری که به ادمین ارتقا یافته از فهرست کاربران حذف می‌شود؛ همین قاعده باید
// روی ویرایش و حذف مستقیم هم برقرار باشد، وگرنه با دانستن شناسه می‌توان
// حساب یک ادمین دیگر را از بخش کاربران تغییر داد یا حذف کرد.
const ADMIN_LINKED_USER_ERROR = "این حساب به یک ادمین متصل است و از فهرست کاربران قابل تغییر نیست. از بخش ادمین‌ها تغییرش بده.";

async function isAdminLinkedUser(id: string) {
  try {
    const row = await prisma.user.findFirst({
      where: { id: { equals: id, mode: "insensitive" } },
      select: { adminAccount: { select: { id: true } } },
    });
    return Boolean(row?.adminAccount);
  } catch (error) {
    // پایگاه‌داده‌ای که هنوز ستون پیوند کاربر↔ادمین را ندارد این محافظ را هم ندارد؛
    // مانند فهرست کاربران، تا زمان migration رفتار قبلی حفظ می‌شود.
    const code = (error as { code?: string } | null)?.code;
    const message = error instanceof Error ? error.message : String(error ?? "");
    if (code === "P2022" && /admin_users|userId|adminAccount/i.test(message)) return false;
    throw error;
  }
}

export async function updateAdminUser(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کاربر معتبر نیست." };
  const authorizationFieldError = adminUserAuthorizationFieldError(body);
  if (authorizationFieldError) return { ok: false, status: 400, error: authorizationFieldError };
  if (Object.prototype.hasOwnProperty.call(body, "username")) {
    const usernameError = adminUsernameValidationError(body.username);
    if (usernameError) return { ok: false, status: 400, error: usernameError };
  }

  const hasNationalCode =
    Object.prototype.hasOwnProperty.call(body, "nationalCode") ||
    Object.prototype.hasOwnProperty.call(body, "idNumber");
  const nationalCodeValidation = hasNationalCode
    ? validateNationalCode(body.nationalCode ?? body.idNumber, { optional: true })
    : null;
  if (nationalCodeValidation && !nationalCodeValidation.ok) {
    return { ok: false, status: 400, error: nationalCodeValidation.message };
  }

  const before = await getMergedUser(recordId) ?? await findUserProfile(recordId);
  if (!before) return { ok: false, status: 404, error: "کاربر پیدا نشد." };
  if (await isAdminLinkedUser(recordId)) return { ok: false, status: 409, error: ADMIN_LINKED_USER_ERROR };

  const previousNationalCode = normalizeNationalCode(before.nationalCode ?? before.idNumber) || null;
  const nextNationalCode =
    hasNationalCode && nationalCodeValidation?.ok
      ? nationalCodeValidation.nationalCode
      : previousNationalCode;
  const nationalCodeChanged = hasNationalCode && previousNationalCode !== nextNationalCode;
  const normalizedBody: Record<string, unknown> =
    hasNationalCode && nationalCodeValidation?.ok
      ? { ...body, nationalCode: nationalCodeValidation.nationalCode ?? "" }
      : body;

  try {
    const transactionResult = await prisma.$transaction(async (tx) => {
      const safeBody = before.provisionedByAdmin === true && before.claimStatus !== "handed_over"
        ? { ...normalizedBody, verified: false, profileCompleted: false, phoneVerified: false, emailVerified: false }
        : normalizedBody;
      const next = buildUserProfileRecord(recordId, safeBody, before);
      const coreData = coreUserDataFromProfile(next);
      const existing = await tx.user.findUnique({ where: { id: recordId } });
      let authenticationContextChanged = false;

      if (existing) {
        const identityResets = {
          ...(Object.prototype.hasOwnProperty.call(body, "email") && normalizeEmail(body.email) !== normalizeEmail(existing.email)
            ? { emailVerifiedAt: null }
            : {}),
          ...(Object.prototype.hasOwnProperty.call(body, "phone") && cleanStr(body.phone) !== cleanStr(existing.phone)
            ? { phoneVerifiedAt: null }
            : {}),
        };
        await tx.user.update({ where: { id: recordId }, data: { ...coreData, ...identityResets } as never });
        if ("emailVerifiedAt" in identityResets) next.emailVerified = false;
        if ("phoneVerifiedAt" in identityResets) next.phoneVerified = false;
        authenticationContextChanged =
          Object.keys(identityResets).length > 0 ||
          cleanStr(next.status) !== cleanStr(before.status);
      } else {
        await tx.user.create({ data: { id: recordId, ...coreData, role: "explorer" } as never });
        next.convertedFromAdminOnly = true;
      }

      if (nationalCodeChanged) {
        await replaceNationalCodeClaim(
          tx,
          recordId,
          previousNationalCode,
          nextNationalCode,
        );
      }
      await upsertUserProfileInTransaction(tx, recordId, next);
      if (before.provisionedByAdmin === true && before.claimStatus !== "handed_over") {
        await tx.userPublicProfile.updateMany({
          where: { userId: recordId },
          data: {
            displayName: cleanStr(next.displayName) || cleanStr(next.name),
            avatarRef: normalizeOptionalString(next.avatarUrl ?? next.avatar) ?? null,
            bio: normalizeOptionalString(next.bio) ?? null,
          },
        });
      }
      return { next, authenticationContextChanged };
    });

    await markManagedMediaAttachedFromValue(transactionResult.next.avatarUrl ?? transactionResult.next.avatar).catch((error) => console.error("[admin:avatar-attachment]", error));
    if (transactionResult.authenticationContextChanged) {
      await revokeUserSessions(recordId).catch(() => undefined);
    }
    await writeAdminRecordAudit(ctx, {
      actionType: "user_update_real",
      targetEntity: "users",
      targetId: recordId,
      before,
      after: transactionResult.next,
      reason: cleanStr(body.restrictionReason) || cleanStr(body.internalNote) || "ویرایش واقعی کاربر توسط ادمین",
    });

    return { ok: true, message: "اطلاعات واقعی کاربر با موفقیت ذخیره شد.", data: transactionResult.next };
  } catch (error) {
    return adminUserMutationFailure(
      "update",
      ctx,
      error,
      "ویرایش کاربر انجام نشد. دوباره تلاش کنید؛ جزئیات فنی فقط در لاگ سرور ثبت شده است.",
    );
  }
}

export async function deleteAdminUser(id: string, ctx: AdminRecordMutationContext, reason?: string, mode: "soft" | "hard" = "soft"): Promise<MutationResult> {
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه کاربر معتبر نیست." };
  const before = await getMergedUser(recordId) ?? await findUserProfile(recordId);
  if (!before) return { ok: false, status: 404, error: "کاربر پیدا نشد." };
  if (await isAdminLinkedUser(recordId)) return { ok: false, status: 409, error: ADMIN_LINKED_USER_ERROR };
  if (mode === "hard") {
    return {
      ok: false,
      status: 409,
      error: "حذف دائمی کاربر مجاز نیست؛ حساب باید به‌صورت نمایشی حذف شود تا ارتباطات و سوابق Audit حفظ شوند.",
    };
  }
  const deleteReason = cleanStr(reason) || "حذف نمایشی کاربر توسط ادمین";

  const next = buildUserProfileRecord(recordId, { ...before, status: "removed", restrictionReason: deleteReason }, before);
  const coreUser = await prisma.user.findUnique({ where: { id: recordId }, select: { id: true } });
  if (coreUser) {
    try {
      await prisma.user.update({ where: { id: recordId }, data: { status: "removed" } });
    } catch (error) {
      return adminUserMutationFailure(
        "soft-delete",
        ctx,
        error,
        "حذف نمایشی کاربر انجام نشد. دوباره تلاش کنید؛ جزئیات فنی فقط در لاگ سرور ثبت شده است.",
      );
    }
  }
  await revokeUserSessions(recordId).catch(() => undefined);
  await upsertUserProfile(recordId, next);
  await writeAdminRecordAudit(ctx, {
    actionType: "user_soft_delete",
    targetEntity: "users",
    targetId: recordId,
    before,
    after: next,
    reason: deleteReason,
  });
  return { ok: true, message: "کاربر به حذف نمایشی منتقل شد.", data: next };
}


// ─── تیکت‌ها و شکایت‌ها: عملیات واقعی پشتیبانی ───────────────────────────────
const SUPPORT_STATUSES = new Set(["open", "in_review", "waiting_user", "waiting_creator", "answered", "escalated", "resolved", "closed", "rejected", "removed"]);
const COMPLAINT_STATUSES = new Set(["open", "in_review", "waiting_evidence", "waiting_response", "escalated", "resolved", "rejected", "closed", "removed"]);
const PRIORITIES = new Set(["normal", "important", "urgent", "critical"]);
const RISKS = new Set(["low", "medium", "high", "critical"]);

function normalizePriority(value: unknown, fallback = "normal"): string {
  const priority = cleanStr(value) || fallback;
  return PRIORITIES.has(priority) ? priority : fallback;
}
function normalizeSupportStatus(value: unknown, fallback = "open"): string {
  const status = cleanStr(value) || fallback;
  return SUPPORT_STATUSES.has(status) ? status : fallback;
}
function normalizeComplaintStatus(value: unknown, fallback = "open"): string {
  const status = cleanStr(value) || fallback;
  return COMPLAINT_STATUSES.has(status) ? status : fallback;
}
function normalizeSupportRisk(value: unknown, fallback = "low"): string {
  const risk = cleanStr(value) || fallback;
  return RISKS.has(risk) ? risk : fallback;
}
function normalizeChannelList(value: unknown): string[] {
  const list = Array.isArray(value) ? value.map(cleanStr) : cleanStr(value).split(/[،,\n]/).map(cleanStr);
  return list.filter(Boolean).length ? list.filter(Boolean) : ["dashboard"];
}
function normalizeEvidenceIds(value: unknown): string[] {
  if (Array.isArray(value)) return value.map(cleanStr).filter(Boolean);
  return cleanStr(value).split(/[،,\n]/).map(cleanStr).filter(Boolean);
}
function parseOperationalTimeline(value: unknown): AnyRecord[] {
  return Array.isArray(value) ? value.filter((item) => item && typeof item === "object") as AnyRecord[] : [];
}
async function findOperationalRecord(entity: "tickets" | "complaints", recordId: string): Promise<AnyRecord | undefined> {
  const rec = await prisma.adminRecord.findFirst({ where: { entity, recordId: { equals: recordId, mode: "insensitive" } } });
  return rec?.data as AnyRecord | undefined;
}
async function upsertOperationalRecord(entity: "tickets" | "complaints", recordId: string, data: AnyRecord) {
  const status = String(data.status ?? "open");
  const riskLevel = String(data.riskLevel ?? "low");
  const rec = await prisma.adminRecord.findFirst({ where: { entity, recordId: { equals: recordId, mode: "insensitive" } } });
  if (rec) return prisma.adminRecord.update({ where: { id: rec.id }, data: { data, status, riskLevel } });
  return prisma.adminRecord.create({ data: { entity, recordId, data, status, riskLevel } });
}
function buildTimelineItem(kind: string, body: string, actor: AdminRecordMutationContext, extra?: AnyRecord): AnyRecord {
  return stripUndefined({
    id: `EVT-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    body,
    actorAdminId: actor.actorAdminId,
    actorEmail: actor.actorEmail,
    createdAt: fa(new Date()),
    ...(extra ?? {}),
  });
}
function normalizeTicketMessages(ticketId: string, messages: AnyRecord[] | undefined, fallbackReply?: string, updatedAt?: Date | string): AnyRecord[] {
  const out: AnyRecord[] = [];
  const seen = new Set<string>();
  const push = (message: AnyRecord | undefined) => {
    if (!message) return;
    const id = cleanStr(message.id) || `MSG-${out.length + 1}`;
    const sender = cleanStr(message.sender) || "user";
    const body = cleanStr(message.body);
    if (!body) return;
    const signature = `${sender}:${body}`;
    if (seen.has(id) || seen.has(signature)) return;
    seen.add(id);
    seen.add(signature);
    out.push({ ...message, id, sender, body });
  };
  for (const message of messages ?? []) push(message);
  const reply = cleanStr(fallbackReply);
  if (reply) {
    push({
      id: `${ticketId}-legacy-reply`,
      sender: "support",
      body: reply,
      createdAt: updatedAt instanceof Date ? fa(updatedAt) : cleanStr(updatedAt) || fa(new Date()),
      legacy: true,
    });
  }
  return out;
}

async function notifyTicketAnswered(
  ticket: { id: string; userId: string | null; subject?: string | null },
  messageId: string,
) {
  if (!ticket.userId) return;
  await emitNotificationEvent({
    eventKey: `support:${ticket.id}:reply:${messageId}`,
    type: "support.reply",
    entityType: "support_ticket",
    entityId: ticket.id,
    ownerUserId: ticket.userId,
    payload: {
      title: ticket.subject || "پشتیبانی رواج",
      targetHref: `/me?view=support&ticket=${encodeURIComponent(ticket.id)}`,
    },
    recipients: [{ type: "USER", id: ticket.userId }],
  });
}
async function getMergedTicket(recordId: string): Promise<AnyRecord | undefined> {
  const [ticket, overlay] = await Promise.all([
    prisma.supportTicket.findFirst({
      where: { id: { equals: recordId, mode: "insensitive" } },
      include: { user: true, messages: { orderBy: { createdAt: "asc" } } },
    }),
    findOperationalRecord("tickets", recordId),
  ]);
  if (!ticket && !overlay) return undefined;
  const core: AnyRecord = ticket
    ? {
        id: ticket.id,
        title: ticket.subject,
        subject: ticket.subject,
        body: ticket.message,
        message: ticket.message,
        status: ticket.status,
        category: ticket.category ?? "support",
        userId: ticket.userId ?? "",
        audienceId: ticket.userId ?? "",
        audienceName: ticket.user?.name ?? ticket.user?.phone ?? ticket.user?.email ?? "کاربر رواج",
        reply: ticket.reply ?? "",
        messages: ticket.messages.map((message) => ({ ...message, createdAt: fa(message.createdAt) })),
        createdAt: fa(ticket.createdAt),
        updatedAt: fa(ticket.updatedAt),
        realTicket: true,
      }
    : { id: recordId };
  const merged: AnyRecord = { ...(overlay ?? {}), ...core, id: ticket?.id ?? recordId };
  merged.messages = normalizeTicketMessages(
    merged.id,
    [
      ...((Array.isArray(core.messages) ? core.messages : []) as AnyRecord[]),
      ...((Array.isArray(overlay?.messages) ? overlay.messages : []) as AnyRecord[]),
    ],
    cleanStr(merged.reply),
    merged.updatedAt,
  );
  return merged;
}
async function getMergedComplaint(recordId: string): Promise<AnyRecord | undefined> {
  return findOperationalRecord("complaints", recordId);
}
function ticketOverlayFromBody(id: string, body: Record<string, unknown>, before?: AnyRecord): AnyRecord {
  const now = fa(new Date());
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const pick = (key: string, fallback = "") => has(key) ? cleanStr(body[key]) : cleanStr(before?.[key]) || fallback;
  const status = normalizeSupportStatus(body.status ?? before?.status, before?.status ?? "open");
  const title = pick("title", pick("subject", before?.title ?? before?.subject ?? id));
  return stripUndefined({
    ...(before ?? {}),
    id,
    title,
    subject: pick("subject", title),
    body: pick("body", pick("message", before?.body ?? before?.message ?? "")),
    message: pick("message", pick("body", before?.message ?? before?.body ?? "")),
    status,
    audienceType: pick("audienceType", before?.audienceType ?? "user"),
    audienceId: pick("audienceId", pick("userId", before?.audienceId ?? before?.userId ?? "")),
    audienceName: pick("audienceName", before?.audienceName ?? ""),
    ticketType: pick("ticketType", pick("category", before?.ticketType ?? before?.category ?? "support")),
    category: pick("category", pick("ticketType", before?.category ?? before?.ticketType ?? "support")),
    relatedEntityType: pick("relatedEntityType", before?.relatedEntityType ?? ""),
    relatedEntityId: pick("relatedEntityId", before?.relatedEntityId ?? ""),
    assignedAdminId: pick("assignedAdminId", before?.assignedAdminId ?? ""),
    assignedTeam: pick("assignedTeam", before?.assignedTeam ?? "Support"),
    priority: normalizePriority(body.priority ?? before?.priority, before?.priority ?? "normal"),
    riskLevel: normalizeSupportRisk(body.riskLevel ?? before?.riskLevel, before?.riskLevel ?? "low"),
    dueAt: pick("dueAt", before?.dueAt ?? ""),
    channels: has("channels") ? normalizeChannelList(body.channels) : normalizeChannelList(before?.channels),
    needsResponse: ["open", "in_review", "waiting_user", "waiting_creator", "escalated"].includes(status),
    reply: pick("reply", before?.reply ?? ""),
    internalNote: pick("internalNote", before?.internalNote ?? ""),
    closeReason: pick("closeReason", before?.closeReason ?? ""),
    publicMessage: pick("publicMessage", before?.publicMessage ?? ""),
    messages: Array.isArray(before?.messages) ? before?.messages : [],
    timeline: parseOperationalTimeline(before?.timeline),
    createdAt: cleanStr(before?.createdAt) || now,
    updatedAt: now,
    realTicket: Boolean(before?.realTicket),
    adminManaged: true,
  });
}
function complaintFromBody(id: string, body: Record<string, unknown>, before?: AnyRecord): AnyRecord {
  const now = fa(new Date());
  const has = (key: string) => Object.prototype.hasOwnProperty.call(body, key);
  const pick = (key: string, fallback = "") => has(key) ? cleanStr(body[key]) : cleanStr(before?.[key]) || fallback;
  const status = normalizeComplaintStatus(body.status ?? before?.status, before?.status ?? "open");
  const title = pick("title", before?.title ?? id);
  return stripUndefined({
    ...(before ?? {}),
    id,
    title,
    status,
    body: pick("body", before?.body ?? ""),
    complainantUserId: pick("complainantUserId", pick("userId", before?.complainantUserId ?? before?.userId ?? "")),
    complainantName: pick("complainantName", before?.complainantName ?? ""),
    againstType: pick("againstType", before?.againstType ?? "product"),
    againstId: pick("againstId", before?.againstId ?? ""),
    complaintType: pick("complaintType", before?.complaintType ?? "general"),
    relatedEntityType: pick("relatedEntityType", before?.relatedEntityType ?? before?.againstType ?? ""),
    relatedEntityId: pick("relatedEntityId", before?.relatedEntityId ?? before?.againstId ?? ""),
    assignedAdminId: pick("assignedAdminId", before?.assignedAdminId ?? ""),
    assignedTeam: pick("assignedTeam", before?.assignedTeam ?? "Trust & Safety"),
    priority: normalizePriority(body.priority ?? before?.priority, before?.priority ?? "important"),
    riskLevel: normalizeSupportRisk(body.riskLevel ?? before?.riskLevel, before?.riskLevel ?? "medium"),
    dueAt: pick("dueAt", before?.dueAt ?? ""),
    evidenceIds: has("evidenceIds") ? normalizeEvidenceIds(body.evidenceIds) : normalizeEvidenceIds(before?.evidenceIds),
    decision: pick("decision", before?.decision ?? ""),
    enforcementAction: pick("enforcementAction", before?.enforcementAction ?? ""),
    enforcementIds: has("enforcementIds") ? normalizeEvidenceIds(body.enforcementIds) : normalizeEvidenceIds(before?.enforcementIds),
    internalNote: pick("internalNote", before?.internalNote ?? ""),
    closeReason: pick("closeReason", before?.closeReason ?? ""),
    publicMessage: pick("publicMessage", before?.publicMessage ?? ""),
    timeline: parseOperationalTimeline(before?.timeline),
    createdAt: cleanStr(before?.createdAt) || now,
    updatedAt: now,
    adminManaged: true,
  });
}

export async function createAdminTicket(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    subject: { label: "موضوع تیکت", min: 3, max: 120 },
    title: { label: "عنوان تیکت", min: 3, max: 120 },
    body: { label: "متن تیکت", min: 5, max: 5000, multiline: true },
    message: { label: "متن تیکت", min: 5, max: 5000, multiline: true },
    audienceId: { label: "شناسه مخاطب", max: 240 },
    userId: { label: "شناسه کاربر", max: 240 },
    audienceName: { label: "نام مخاطب", max: 120 },
    category: { label: "دسته‌بندی", max: 80 },
    ticketType: { label: "نوع تیکت", max: 80 },
    relatedEntityId: { label: "شناسه موجودیت مرتبط", max: 240 },
    assignedAdminId: { label: "شناسه ادمین مسئول", max: 120 },
    assignedTeam: { label: "تیم مسئول", max: 80 },
    dueAt: { label: "مهلت پرونده", max: 80 },
    channels: { label: "کانال‌ها", max: 240 },
    internalNote: { label: "یادداشت داخلی", max: 1200, multiline: true },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  const subject = cleanStr(body.subject) || cleanStr(body.title);
  const message = cleanStr(body.body) || cleanStr(body.message);
  if (!subject) return { ok: false, status: 400, error: "موضوع تیکت الزامی است." };
  if (!message) return { ok: false, status: 400, error: "متن تیکت الزامی است." };

  const requestedId = cleanStr(body.id);
  const audienceId = cleanStr(body.audienceId ?? body.userId);
  const user = audienceId ? await prisma.user.findUnique({ where: { id: audienceId }, select: { id: true, name: true, phone: true } }).catch(() => null) : null;
  let recordId = requestedId || `TCK-${Date.now().toString(36).toUpperCase()}`;
  let realTicket = false;

  if (user) {
    const created = await prisma.supportTicket.create({
      data: {
        ...(requestedId ? { id: requestedId } : {}),
        userId: user.id,
        subject,
        message,
        category: cleanStr(body.category ?? body.ticketType) || null,
        status: normalizeSupportStatus(body.status, "open"),
        reply: cleanStr(body.reply) || null,
      },
    }).catch(() => null);
    if (created) {
      recordId = created.id;
      realTicket = true;
    }
  }

  const base = ticketOverlayFromBody(recordId, { ...body, subject, body: message, message, audienceId: audienceId || user?.id || "" }, { realTicket, audienceName: user?.name ?? user?.phone ?? "" });
  const timeline = [buildTimelineItem("create", "پرونده تیکت توسط ادمین ساخته شد.", ctx, { status: base.status })];
  const data = { ...base, timeline, adminOnly: !realTicket };
  await upsertOperationalRecord("tickets", recordId, data);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_create", targetEntity: "tickets", targetId: recordId, after: data, reason: cleanStr(body.internalNote) || "ساخت تیکت توسط ادمین" });
  return { ok: true, status: 201, message: realTicket ? "تیکت واقعی کاربر ساخته شد." : "تیکت مدیریتی ساخته شد.", data };
}

export async function updateAdminTicket(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    subject: { label: "موضوع تیکت", min: 3, max: 120 },
    title: { label: "عنوان تیکت", min: 3, max: 120 },
    body: { label: "متن تیکت", min: 5, max: 5000, multiline: true },
    message: { label: "متن تیکت", min: 5, max: 5000, multiline: true },
    replyText: { label: "پاسخ تیکت", min: 1, max: 5000, multiline: true },
    replyMessage: { label: "پاسخ تیکت", min: 1, max: 5000, multiline: true },
    adminReply: { label: "پاسخ تیکت", min: 1, max: 5000, multiline: true },
    noteText: { label: "یادداشت داخلی", min: 1, max: 1200, multiline: true },
    caseNote: { label: "یادداشت داخلی", min: 1, max: 1200, multiline: true },
    closeReason: { label: "دلیل بستن پرونده", min: 1, max: 1200, multiline: true },
    internalNote: { label: "یادداشت داخلی", max: 1200, multiline: true },
    audienceName: { label: "نام مخاطب", max: 120 },
    audienceId: { label: "شناسه مخاطب", max: 240 },
    assignedAdminId: { label: "شناسه ادمین مسئول", max: 120 },
    assignedTeam: { label: "تیم مسئول", max: 80 },
    relatedEntityId: { label: "شناسه موجودیت مرتبط", max: 240 },
    channels: { label: "کانال‌ها", max: 240 },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه تیکت معتبر نیست." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  if (!before && !core) return { ok: false, status: 404, error: "تیکت پیدا نشد." };

  const replyText = cleanStr(body.replyText ?? body.replyMessage ?? body.adminReply);
  const noteText = cleanStr(body.noteText ?? body.caseNote);
  const closeReason = cleanStr(body.closeReason);
  const statusFromBody = body.status !== undefined ? normalizeSupportStatus(body.status, before?.status ?? core?.status ?? "open") : undefined;
  const next = ticketOverlayFromBody(recordId, body, before ?? { id: recordId, status: core?.status ?? "open", subject: core?.subject, body: core?.message, message: core?.message, reply: core?.reply ?? "", realTicket: Boolean(core) });
  const timeline = parseOperationalTimeline(before?.timeline);
  let createdSupportMessage: AnyRecord | null = null;

  if (replyText) {
    timeline.unshift(buildTimelineItem("reply", replyText, ctx, { public: true }));
    next.reply = replyText;
    next.status = statusFromBody ?? "answered";
    next.needsResponse = false;
    if (core) {
      const duplicateSince = new Date(Date.now() - 10_000);
      const duplicate = await prisma.supportMessage.findFirst({
        where: {
          ticketId: core.id,
          sender: "support",
          body: replyText,
          createdAt: { gte: duplicateSince },
        },
        orderBy: { createdAt: "desc" },
      }).catch(() => null);
      createdSupportMessage = duplicate
        ? { id: duplicate.id, sender: duplicate.sender, body: duplicate.body, createdAt: fa(duplicate.createdAt) }
        : await prisma.supportMessage.create({ data: { ticketId: core.id, sender: "support", body: replyText } })
            .then((m) => ({ id: m.id, sender: m.sender, body: m.body, createdAt: fa(m.createdAt) }))
            .catch(() => null);
      if (createdSupportMessage?.id) await notifyTicketAnswered(core, String(createdSupportMessage.id));
    } else {
      createdSupportMessage = {
        id: `MSG-${Date.now().toString(36).toUpperCase()}`,
        sender: "support",
        body: replyText,
        createdAt: fa(new Date()),
      };
    }
  }
  if (noteText) timeline.unshift(buildTimelineItem("note", noteText, ctx, { internal: true }));
  if (closeReason) {
    timeline.unshift(buildTimelineItem("close", closeReason, ctx, { internal: true }));
    next.status = statusFromBody ?? "closed";
    next.closeReason = closeReason;
    next.needsResponse = false;
  }
  if (body.status !== undefined && !replyText && !closeReason) timeline.unshift(buildTimelineItem("status", `تغییر وضعیت به ${next.status}`, ctx, { status: next.status }));
  if (body.assignedAdminId !== undefined || body.assignedTeam !== undefined) timeline.unshift(buildTimelineItem("assign", `ارجاع به ${next.assignedAdminId || next.assignedTeam || "تیم پشتیبانی"}`, ctx));
  next.timeline = timeline;
  if (createdSupportMessage) next.messages = normalizeTicketMessages(recordId, [...(Array.isArray(next.messages) ? next.messages : []), createdSupportMessage], next.reply, next.updatedAt);
  else next.messages = normalizeTicketMessages(recordId, Array.isArray(next.messages) ? next.messages : [], next.reply, next.updatedAt);
  next.updatedAt = fa(new Date());

  if (core) {
    await prisma.supportTicket.update({
      where: { id: core.id },
      data: stripUndefined({
        subject: next.subject,
        message: next.body || next.message,
        category: next.category || next.ticketType || null,
        status: next.status,
        reply: next.reply || null,
      }) as never,
    }).catch(() => undefined);
  }

  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_update", targetEntity: "tickets", targetId: recordId, before, after: next, reason: noteText || closeReason || cleanStr(body.internalNote) || "ویرایش تیکت توسط ادمین" });
  return { ok: true, message: "تیکت با موفقیت به‌روزرسانی شد.", data: next };
}

export async function updateAdminTicketMessage(ticketId: string, messageId: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    body: { label: "متن پیام", min: 1, max: 5000, multiline: true },
    message: { label: "متن پیام", min: 1, max: 5000, multiline: true },
    text: { label: "متن پیام", min: 1, max: 5000, multiline: true },
    reason: { label: "دلیل ویرایش", max: 1200, multiline: true },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  const recordId = cleanStr(ticketId);
  const msgId = cleanStr(messageId);
  const nextBody = cleanStr(body.body ?? body.message ?? body.text);
  if (!recordId || !msgId) return { ok: false, status: 400, error: "شناسه تیکت یا پیام معتبر نیست." };
  if (!nextBody) return { ok: false, status: 400, error: "متن پیام نمی‌تواند خالی باشد." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  if (!before && !core) return { ok: false, status: 404, error: "تیکت پیدا نشد." };

  const next = ticketOverlayFromBody(recordId, {}, before ?? { id: recordId, status: core?.status ?? "open", subject: core?.subject, body: core?.message, message: core?.message, reply: core?.reply ?? "", realTicket: Boolean(core) });
  let updated = false;

  if (msgId === `${recordId}-init`) {
    next.body = nextBody;
    next.message = nextBody;
    if (core) await prisma.supportTicket.update({ where: { id: core.id }, data: { message: nextBody } }).catch(() => undefined);
    updated = true;
  } else if (msgId === `${recordId}-legacy-reply`) {
    next.reply = nextBody;
    if (core) await prisma.supportTicket.update({ where: { id: core.id }, data: { reply: nextBody } }).catch(() => undefined);
    updated = true;
  } else if (core) {
    const message = await prisma.supportMessage.findFirst({ where: { id: msgId, ticketId: core.id } }).catch(() => null);
    if (message) {
      await prisma.supportMessage.update({ where: { id: message.id }, data: { body: nextBody } }).catch(() => undefined);
      updated = true;
    }
  }

  if (!updated) return { ok: false, status: 404, error: "پیام پیدا نشد یا قابل ویرایش نیست." };
  next.messages = normalizeTicketMessages(
    recordId,
    (Array.isArray(next.messages) ? next.messages : []).map((m) => String(m.id) === msgId ? { ...m, body: nextBody, edited: true } : m),
    next.reply,
    next.updatedAt,
  );
  if (msgId === `${recordId}-init` && !next.messages.some((m: AnyRecord) => String(m.id) === msgId)) {
    next.messages = normalizeTicketMessages(recordId, [{ id: msgId, sender: "user", body: nextBody, createdAt: next.createdAt, systemInitial: true }, ...next.messages], next.reply, next.updatedAt);
  }
  next.timeline = [buildTimelineItem("message_edit", `ویرایش پیام ${msgId}`, ctx, { messageId: msgId }), ...parseOperationalTimeline(before?.timeline)];
  next.updatedAt = fa(new Date());
  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_message_update", targetEntity: "tickets", targetId: recordId, before, after: { messageId: msgId, body: nextBody }, reason: cleanStr(body.reason) || "ویرایش پیام تیکت توسط ادمین" });
  return { ok: true, message: "پیام تیکت ویرایش شد.", data: next };
}

export async function deleteAdminTicketMessage(ticketId: string, messageId: string, ctx: AdminRecordMutationContext, reason?: string): Promise<MutationResult> {
  const recordId = cleanStr(ticketId);
  const msgId = cleanStr(messageId);
  if (!recordId || !msgId) return { ok: false, status: 400, error: "شناسه تیکت یا پیام معتبر نیست." };
  const { stageDeletion } = await import("@/lib/admin/deletion-archive");
  const result = await stageDeletion("ticketMessages", `${recordId}:${msgId}`, {
    actorAdminId: ctx.actorAdminId ?? "",
    actorEmail: ctx.actorEmail ?? "",
    ipAddress: ctx.ipAddress,
    userAgent: ctx.userAgent,
  }, reason?.trim() || "حذف پیام تیکت توسط ادمین");
  if (!result.ok) return { ok: false, status: result.status, error: result.error };
  return { ok: true, message: result.message, data: result.data ?? {} };
}

export async function deleteAdminTicket(id: string, ctx: AdminRecordMutationContext, reason?: string, _mode: "soft" | "hard" = "soft"): Promise<MutationResult> {
  if (reason !== undefined && !isValidTextInput(reason, { max: 1200, multiline: true })) {
    return { ok: false, status: 400, error: "دلیل حذف تیکت حداکثر می‌تواند ۱۲۰۰ نویسه باشد." };
  }
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه تیکت معتبر نیست." };
  const before = await getMergedTicket(recordId) ?? await findOperationalRecord("tickets", recordId);
  if (!before) return { ok: false, status: 404, error: "تیکت پیدا نشد." };
  const deleteReason = cleanStr(reason) || "حذف تیکت توسط ادمین";
  const core = await prisma.supportTicket.findUnique({ where: { id: recordId } }).catch(() => null);
  const next = ticketOverlayFromBody(recordId, { ...before, status: "removed", closeReason: deleteReason }, before);
  next.timeline = [buildTimelineItem("remove", deleteReason, ctx, { internal: true }), ...parseOperationalTimeline(before.timeline)];
  if (core) await prisma.supportTicket.update({ where: { id: recordId }, data: { status: "removed" } }).catch(() => undefined);
  await upsertOperationalRecord("tickets", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "ticket_soft_delete", targetEntity: "tickets", targetId: recordId, before, after: next, reason: deleteReason });
  return { ok: true, message: "تیکت به حذف نمایشی منتقل شد.", data: next };
}

export async function createAdminComplaint(body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    title: { label: "عنوان شکایت", min: 3, max: 140 },
    subject: { label: "عنوان شکایت", min: 3, max: 140 },
    body: { label: "شرح شکایت", max: 5000, multiline: true },
    message: { label: "شرح شکایت", max: 5000, multiline: true },
    complainantUserId: { label: "شناسه شاکی", max: 240 },
    complainantName: { label: "نام شاکی", max: 120 },
    audienceName: { label: "نام شاکی", max: 120 },
    againstId: { label: "شناسه طرف شکایت", max: 240 },
    relatedEntityId: { label: "شناسه موجودیت مرتبط", max: 240 },
    evidenceIds: { label: "شناسه مدارک", max: 1200 },
    internalNote: { label: "یادداشت داخلی", max: 1200, multiline: true },
    assignedAdminId: { label: "شناسه ادمین مسئول", max: 120 },
    assignedTeam: { label: "تیم مسئول", max: 80 },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  const title = cleanStr(body.title) || cleanStr(body.subject);
  if (!title) return { ok: false, status: 400, error: "عنوان شکایت الزامی است." };
  const recordId = cleanStr(body.id) || `CMPA-${Date.now().toString(36).toUpperCase()}`;
  const existing = await findOperationalRecord("complaints", recordId);
  if (existing) return { ok: false, status: 409, error: "شکایتی با این شناسه قبلاً وجود دارد." };
  const data = complaintFromBody(recordId, { ...body, title }, undefined);
  data.timeline = [buildTimelineItem("create", "پرونده شکایت توسط ادمین ساخته شد.", ctx, { status: data.status })];
  await upsertOperationalRecord("complaints", recordId, data);
  await writeAdminRecordAudit(ctx, { actionType: "complaint_create", targetEntity: "complaints", targetId: recordId, after: data, reason: cleanStr(body.internalNote) || "ساخت شکایت توسط ادمین" });
  return { ok: true, status: 201, message: "شکایت با موفقیت ساخته شد.", data };
}

export async function updateAdminComplaint(id: string, body: Record<string, unknown>, ctx: AdminRecordMutationContext): Promise<MutationResult> {
  const inputError = validateDashboardTextFields(body, {
    title: { label: "عنوان شکایت", min: 3, max: 140 },
    subject: { label: "عنوان شکایت", min: 3, max: 140 },
    body: { label: "شرح شکایت", max: 5000, multiline: true },
    message: { label: "شرح شکایت", max: 5000, multiline: true },
    decisionText: { label: "متن تصمیم", min: 1, max: 2000, multiline: true },
    decision: { label: "متن تصمیم", min: 1, max: 2000, multiline: true },
    enforcementText: { label: "اقدام اجرایی", max: 2000, multiline: true },
    enforcementAction: { label: "اقدام اجرایی", max: 2000, multiline: true },
    noteText: { label: "یادداشت داخلی", min: 1, max: 1200, multiline: true },
    caseNote: { label: "یادداشت داخلی", min: 1, max: 1200, multiline: true },
    closeReason: { label: "دلیل بستن پرونده", min: 1, max: 1200, multiline: true },
    publicMessage: { label: "پیام قابل نمایش به کاربر", max: 2000, multiline: true },
    internalNote: { label: "یادداشت داخلی", max: 1200, multiline: true },
    assignedAdminId: { label: "شناسه ادمین مسئول", max: 120 },
    assignedTeam: { label: "تیم مسئول", max: 80 },
  });
  if (inputError) return { ok: false, status: 400, error: inputError };
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه شکایت معتبر نیست." };
  const before = await getMergedComplaint(recordId) ?? await findOperationalRecord("complaints", recordId);
  if (!before) return { ok: false, status: 404, error: "شکایت پیدا نشد." };
  const decisionText = cleanStr(body.decisionText ?? body.decision);
  const noteText = cleanStr(body.noteText ?? body.caseNote);
  const enforcementText = cleanStr(body.enforcementText ?? body.enforcementAction);
  const closeReason = cleanStr(body.closeReason);
  const next = complaintFromBody(recordId, body, before);
  const timeline = parseOperationalTimeline(before.timeline);
  if (decisionText) {
    timeline.unshift(buildTimelineItem("decision", decisionText, ctx, { publicMessage: cleanStr(body.publicMessage) }));
    next.decision = decisionText;
    next.status = normalizeComplaintStatus(body.status, "resolved");
  }
  if (enforcementText) {
    timeline.unshift(buildTimelineItem("enforcement", enforcementText, ctx, { internal: true }));
    next.enforcementAction = enforcementText;
  }
  if (noteText) timeline.unshift(buildTimelineItem("note", noteText, ctx, { internal: true }));
  if (closeReason) {
    timeline.unshift(buildTimelineItem("close", closeReason, ctx, { internal: true }));
    next.closeReason = closeReason;
    next.status = normalizeComplaintStatus(body.status, "closed");
  }
  if (body.status !== undefined && !decisionText && !closeReason) timeline.unshift(buildTimelineItem("status", `تغییر وضعیت به ${next.status}`, ctx, { status: next.status }));
  if (body.assignedAdminId !== undefined || body.assignedTeam !== undefined) timeline.unshift(buildTimelineItem("assign", `ارجاع به ${next.assignedAdminId || next.assignedTeam || "Trust & Safety"}`, ctx));
  next.timeline = timeline;
  next.updatedAt = fa(new Date());
  await upsertOperationalRecord("complaints", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "complaint_update", targetEntity: "complaints", targetId: recordId, before, after: next, reason: decisionText || noteText || closeReason || cleanStr(body.internalNote) || "ویرایش شکایت توسط ادمین" });
  return { ok: true, message: "پرونده شکایت با موفقیت به‌روزرسانی شد.", data: next };
}

export async function deleteAdminComplaint(id: string, ctx: AdminRecordMutationContext, reason?: string, _mode: "soft" | "hard" = "soft"): Promise<MutationResult> {
  if (reason !== undefined && !isValidTextInput(reason, { max: 1200, multiline: true })) {
    return { ok: false, status: 400, error: "دلیل حذف شکایت حداکثر می‌تواند ۱۲۰۰ نویسه باشد." };
  }
  const recordId = cleanStr(id);
  if (!recordId) return { ok: false, status: 400, error: "شناسه شکایت معتبر نیست." };
  const before = await getMergedComplaint(recordId) ?? await findOperationalRecord("complaints", recordId);
  if (!before) return { ok: false, status: 404, error: "شکایت پیدا نشد." };
  const deleteReason = cleanStr(reason) || "حذف شکایت توسط ادمین";
  const next = complaintFromBody(recordId, { ...before, status: "removed", closeReason: deleteReason }, before);
  next.timeline = [buildTimelineItem("remove", deleteReason, ctx, { internal: true }), ...parseOperationalTimeline(before.timeline)];
  await upsertOperationalRecord("complaints", recordId, next);
  await writeAdminRecordAudit(ctx, { actionType: "complaint_soft_delete", targetEntity: "complaints", targetId: recordId, before, after: next, reason: deleteReason });
  return { ok: true, message: "شکایت به حذف نمایشی منتقل شد.", data: next };
}

// ─── Write: persist an admin action ──────────────────────────────────────────

function validStatusFor(entity: EntityKind, status: string): boolean {
  if (["products", "needs", "campaigns"].includes(entity)) return REVIEW_STATUS.has(status);
  if (entity === "payments") return PAYMENT_STATUS.has(status);
  return true; // users / creators have free-form string status
}

// status is validated against the entity's enum (validStatusFor) before update,
// so the runtime value is always a legal enum member; cast to satisfy Prisma types.
async function updatePublishedReviewStatus(kind: "product" | "need" | "campaign", id: string, status: string) {
  return prisma.$transaction(async (tx) => {
    const select = { status: true, publishedAt: true } as const;
    const current = kind === "product" ? await tx.product.findUnique({ where: { id }, select })
      : kind === "need" ? await tx.need.findUnique({ where: { id }, select })
      : await tx.campaign.findUnique({ where: { id }, select });
    if (!current) throw new Error("content-not-found");
    if (kind === "product" && current.status === "draft" && ["pending_review", "approved", "published", "paused"].includes(status)) {
      throw new Error("پیش‌نویس محصول را پس از دریافت اجازهٔ مالک از صفحهٔ بررسی منتشر کن.");
    }
    const enteringPublic = ["approved", "published"].includes(status) && !["approved", "published"].includes(current.status);
    const data = { status: status as never, ...(enteringPublic ? { publishedAt: current.publishedAt ?? new Date() } : {}) };
    const row = kind === "product" ? await tx.product.update({ where: { id }, data })
      : kind === "need" ? await tx.need.update({ where: { id }, data }) : await tx.campaign.update({ where: { id }, data });
    if (enteringPublic) await enqueueMakerPublication(tx, kind, id);
    return row;
  });
}

const CORE_DELEGATE: Partial<Record<EntityKind, { update: (id: string, status: string) => Promise<unknown>; find: (id: string) => Promise<{ status: string } | null> }>> = {
  products: { find: (id) => prisma.product.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => updatePublishedReviewStatus("product", id, status) },
  needs: { find: (id) => prisma.need.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => updatePublishedReviewStatus("need", id, status) },
  campaigns: { find: (id) => prisma.campaign.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => updatePublishedReviewStatus("campaign", id, status) },
  payments: { find: (id) => prisma.payment.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.payment.update({ where: { id }, data: { status: status as never } }) },
  users: { find: (id) => prisma.user.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.user.update({ where: { id }, data: { status } }) },
  organizations: { find: (id) => prisma.workspace.findFirst({ where: { id, type: "organization" }, select: { status: true } }) as never, update: (id, status) => prisma.workspace.update({ where: { id }, data: { status: status as never }, select: { status: true } }) },
  creators: { find: (id) => prisma.creator.findUnique({ where: { id }, select: { status: true } }) as never, update: (id, status) => prisma.creator.update({ where: { id }, data: { status }, select: { status: true } }) },
};

type ActionParams = {
  entity: EntityKind;
  id: string;
  decisionType?: string;
  reasonCode?: string;
  internalNote?: string;
  publicMessage?: string;
  actorEmail?: string;
  actorAdminId?: string;
  nextStatus?: string;
  secondApprovalRequired?: boolean;
  bypassSecondApproval?: boolean;
  approvalId?: string;
  expectedStatus?: string;
  ipAddress?: string;
  userAgent?: string;
};

async function deleteRecord(entity: EntityKind, id: string, params: ActionParams): Promise<boolean> {
  const { isArchiveKind, stageDeletion } = await import("@/lib/admin/deletion-archive");
  if (!isArchiveKind(String(entity)) || String(entity) === "replies") {
    throw new Error("این نوع رکورد از سیستم بایگانی جدید پشتیبانی نمی‌کند؛ حذف مستقیم مسدود است.");
  }
  const result = await stageDeletion(String(entity) as Exclude<import("@/lib/admin/deletion-archive").ArchiveKind, "replies">, id, {
    actorAdminId: params.actorAdminId ?? "",
    actorEmail: params.actorEmail ?? "",
    ipAddress: params.ipAddress,
    userAgent: params.userAgent,
  }, (params.internalNote ?? params.reasonCode ?? "حذف از عملیات پنل مدیریت").trim());
  if (!result.ok) throw new Error(result.error);
  return true;
}

async function currentActionStatus(entity: EntityKind, id: string) {
  if (entity === "comments") {
    const comment = await prisma.discussion.findUnique({ where: { id }, select: { moderationStatus: true } });
    if (comment) return { status: comment.moderationStatus };
  }
  if (CORE_ENTITIES.includes(entity)) {
    const delegate = CORE_DELEGATE[entity];
    return delegate ? delegate.find(id) : null;
  }
  const rec = await prisma.adminRecord.findFirst({
    where: { entity: String(entity), recordId: { equals: id, mode: "insensitive" } },
  });
  return rec ? { status: getStatus(rec.data as AnyRecord) } : null;
}

export async function applyAction(params: ActionParams) {
  const { entity, id } = params;
  if (entity === "settlements") {
    throw new Error("تسویه فقط از مسیر اختصاصی و با مرجع مالی قابل تغییر است.");
  }
  if (["products", "needs", "campaigns", "productEditRequests"].includes(String(entity))) {
    const rejecting = ["reject", "request_edit", "request_changes"].includes(params.decisionType ?? "")
      || ["rejected", "needs_edit", "needs_changes"].includes(params.nextStatus ?? "");
    if (rejecting && (params.publicMessage?.trim().length ?? 0) < 8) {
      throw new Error("برای رد یا درخواست اصلاح، دلیل قابل نمایش برای کاربر را با حداقل ۸ کاراکتر ثبت کن.");
    }
  }
  if (params.decisionType === "reject" && !params.nextStatus) params.nextStatus = "rejected";
  if (params.decisionType === "request_edit" && !params.nextStatus) params.nextStatus = "needs_edit";
  let beforeStatus = "active";
  let afterStatus = params.nextStatus ?? "";

  if (params.bypassSecondApproval && params.expectedStatus) {
    const current = await currentActionStatus(entity, id);
    if (!current) return { notFound: true as const };
    if (current.status !== params.expectedStatus) {
      throw new Error("وضعیت هدف از زمان ثبت درخواست تغییر کرده است؛ درخواست تأیید باید دوباره ساخته شود.");
    }
  }

  if (params.secondApprovalRequired && !params.bypassSecondApproval) {
    const current = await currentActionStatus(entity, id);
    if (!current) return { notFound: true as const };
    beforeStatus = current.status;
    const actionPermission = permissionRequirementForEntityAction(entity, params.decisionType);
    const approval = await createApprovalRequest({
      actionKind: "admin.entity_action",
      targetEntity: String(entity),
      targetId: id,
      actionType: params.decisionType ?? "admin_decision",
      payload: {
        entity,
        id,
        decisionType: params.decisionType,
        reasonCode: params.reasonCode,
        internalNote: params.internalNote,
        publicMessage: params.publicMessage,
        nextStatus: params.nextStatus,
        expectedStatus: beforeStatus,
      },
      requiredPermissions: actionPermission.required,
      permissionMode: actionPermission.mode,
      requestedByAdminId: params.actorAdminId ?? "unknown",
      requestedByEmail: params.actorEmail ?? "unknown",
      requestIp: params.ipAddress,
      requestUserAgent: params.userAgent,
      title: `تأیید دوم ${params.decisionType ?? "عملیات"} روی ${String(entity)}`,
      riskLevel: "high",
    });
    const audit = await writeAdminRecordAudit(
      {
        actorAdminId: params.actorAdminId,
        actorEmail: params.actorEmail,
        ipAddress: params.ipAddress,
        userAgent: params.userAgent,
      },
      {
        actionType: "second_approval_requested",
        targetEntity: String(entity),
        targetId: id,
        before: { status: beforeStatus },
        after: { status: beforeStatus, approvalId: approval.id },
        reason: params.internalNote ?? params.reasonCode,
      },
    );
    return {
      notFound: false as const,
      pendingApproval: true as const,
      before: { id, status: beforeStatus },
      after: { id, status: beforeStatus },
      audit: { ...audit, beforeValue: JSON.stringify(audit.beforeValue), afterValue: JSON.stringify(audit.afterValue), createdAt: audit.createdAt.toISOString() },
      decision: null,
      approvalId: approval.id,
    };
  }

  if (params.nextStatus === "removed" && params.decisionType !== "delete") {
    throw new Error("برای حذف رکورد باید مسیر بایگانی و مجوز حذف استفاده شود.");
  }
  if (params.decisionType === "delete") {
    const ok = await deleteRecord(entity, id, params);
    if (!ok) return { notFound: true as const };
    afterStatus = "deleted";
  } else if (entity === "comments" && await prisma.discussion.findUnique({ where: { id }, select: { id: true } })) {
    const current = await prisma.discussion.findUnique({ where: { id }, select: { moderationStatus: true } });
    if (!current) return { notFound: true as const };
    beforeStatus = current.moderationStatus;
    afterStatus = normalizeCommentStatus(params.nextStatus || nextStatusFor(entity, beforeStatus));
    await prisma.discussion.update({ where: { id }, data: { moderationStatus: afterStatus, deletedAt: afterStatus === "removed" ? new Date() : null } });
  } else if (CORE_ENTITIES.includes(entity)) {
    if (entity === "campaigns" && params.decisionType === "publish") {
      const current = await prisma.campaign.findUnique({ where: { id }, select: { status: true, lifecycleStatus: true } });
      if (!current) return { notFound: true as const };
      beforeStatus = current.status;
      const result = current.lifecycleStatus === "paused"
        ? await prisma.$transaction(
            (tx) => resumeCampaignLifecycle(tx, id, {
              resumedAt: new Date(),
              actor: params.actorAdminId ?? params.actorEmail,
            }),
            { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
          )
        : await prisma.$transaction(
            (tx) => publishCampaignLifecycle(tx, id, {
              publishedAt: new Date(),
              expectedLifecycle: ["draft", "pending_review", "scheduled"],
            }),
            { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
          );
      if (!result) return { notFound: true as const };
      if ("expired" in result && result.expired) {
        throw new Error("مدت باقی‌مانده همراهی تمام شده است و قابل ادامه نیست.");
      }
      afterStatus = "published";
    } else if (entity === "campaigns" && params.decisionType === "pause") {
      const current = await prisma.campaign.findUnique({ where: { id }, select: { status: true, lifecycleStatus: true } });
      if (!current) return { notFound: true as const };
      if (!["active", "stop_requested"].includes(current.lifecycleStatus)) {
        throw new Error("فقط همراهی فعال یا دارای درخواست توقف را می‌توان متوقف کرد.");
      }
      beforeStatus = current.status;
      const result = await prisma.$transaction(
        (tx) => pauseCampaignLifecycle(tx, id, {
          reason: params.internalNote ?? params.reasonCode,
          actor: params.actorAdminId ?? params.actorEmail,
        }),
        { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
      );
      if (!result) return { notFound: true as const };
      afterStatus = "paused";
    } else if (entity === "organizations" && params.decisionType === "verify") {
      const current = await prisma.workspace.findFirst({
        where: { id, type: "organization" },
        select: { status: true, organization: { select: { verificationStatus: true } } },
      });
      if (!current) return { notFound: true as const };
      beforeStatus = current.organization?.verificationStatus ?? "unverified";
      await prisma.$transaction(async (tx) => {
        await tx.organizationProfile.updateMany({
          where: { workspaceId: id },
          data: { verificationStatus: "verified", verifiedAt: new Date() },
        });
        await tx.creator.updateMany({
          where: { workspaceId: id },
          data: { verification: "verified", status: "active" },
        });
      });
      afterStatus = "verified";
    } else if (entity === "organizations" && ["verify_settlement", "reject_settlement"].includes(params.decisionType ?? "")) {
      const workspace = await prisma.workspace.findFirst({ where: { id, type: "organization" }, select: { id: true, status: true } });
      if (!workspace) return { notFound: true as const };
      const payout = await prisma.payoutAccount.findFirst({
        where: { workspaceId: id },
        orderBy: [{ isDefault: "desc" }, { updatedAt: "desc" }],
        select: { id: true, iban: true, status: true, metadata: true },
      });
      if (!payout) throw new Error("برای این سازمان حساب تسویه‌ای ثبت نشده است.");
      beforeStatus = payout.status;
      const verifying = params.decisionType === "verify_settlement";
      if (verifying && !isValidIranIban(normalizeIranIban(payout.iban))) throw new Error("شماره شبای حساب تسویه معتبر نیست.");
      const rejectionReason = String(params.internalNote ?? params.reasonCode ?? "").trim();
      if (!verifying && rejectionReason.length < 3) throw new Error("برای رد حساب تسویه، علت را ثبت کن.");
      await prisma.payoutAccount.update({
        where: { id: payout.id },
        data: {
          status: verifying ? "verified" : "rejected",
          verifiedAt: verifying ? new Date() : null,
          metadata: {
            ...campaignJsonRecord(payout.metadata),
            reviewedAt: new Date().toISOString(),
            reviewedBy: params.actorAdminId ?? params.actorEmail ?? null,
            rejectionReason: verifying ? null : rejectionReason,
          } as Prisma.InputJsonValue,
        },
      });
      afterStatus = verifying ? "verified" : "rejected";
    } else if (entity === "organizations" && ["restrict", "activate"].includes(params.decisionType ?? "")) {
      const current = await prisma.workspace.findFirst({ where: { id, type: "organization" }, select: { status: true } });
      if (!current) return { notFound: true as const };
      beforeStatus = current.status;
      afterStatus = params.decisionType === "restrict" ? "suspended" : "active";
      await prisma.workspace.update({ where: { id }, data: { status: afterStatus as never } });

    } else if (entity === "creators" && ["verify_settlement", "reject_settlement"].includes(params.decisionType ?? "")) {
      const current = await prisma.creator.findUnique({
        where: { id },
        select: { userId: true, status: true, verification: true, metadata: true },
      });
      if (!current) return { notFound: true as const };
      const metadata = campaignJsonRecord(current.metadata);
      const settlementIban = normalizeIranIban(metadata.settlementIban);
      beforeStatus = String(metadata.settlementIbanStatus ?? (settlementIban ? "pending" : "missing"));
      const now = new Date();
      const verifying = params.decisionType === "verify_settlement";
      if (verifying && !isValidIranIban(settlementIban)) {
        throw new Error("شماره شبای معتبر برای این سازنده ثبت نشده است.");
      }
      const rejectionReason = String(params.internalNote ?? params.reasonCode ?? "").trim();
      if (!verifying && rejectionReason.length < 3) {
        throw new Error("برای رد حساب تسویه، علت را ثبت کن.");
      }
      await prisma.$transaction(async (tx) => {
        const activeCampaigns = await tx.campaign.findMany({
          where: { creatorId: current.userId, lifecycleStatus: "active" },
          select: { id: true, endAt: true, paymentEnabled: true, metadata: true },
          orderBy: { id: "asc" },
        });
        for (const campaign of activeCampaigns) {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`campaign-finance:${campaign.id}`}))`;
        }
        await tx.creator.update({
          where: { id },
          data: {
            metadata: {
              ...metadata,
              settlementIban,
              settlementIbanStatus: verifying ? "verified" : "rejected",
              settlementIbanReviewedAt: now.toISOString(),
              settlementIbanReviewedBy: params.actorAdminId ?? params.actorEmail ?? null,
              settlementIbanVerifiedAt: verifying ? now.toISOString() : null,
              settlementIbanVerifiedBy: verifying ? (params.actorAdminId ?? params.actorEmail ?? null) : null,
              settlementIbanRejectedAt: verifying ? null : now.toISOString(),
              settlementIbanRejectedBy: verifying ? null : (params.actorAdminId ?? params.actorEmail ?? null),
              settlementIbanRejectionReason: verifying ? null : rejectionReason,
            } as Prisma.InputJsonValue,
          },
          select: { id: true },
        });
        for (const campaign of activeCampaigns) {
          const campaignMetadata = campaignJsonRecord(campaign.metadata);
          if (verifying) {
            if (
              campaignMetadata.paymentBlockedBySettlement === true
              && campaignPaymentsOnPublishEnabled(campaignMetadata)
              && campaignMetadata.paymentPausedByAdmin !== true
              && (!campaign.endAt || campaign.endAt > now)
            ) {
              const nextMetadata = { ...campaignMetadata };
              delete nextMetadata.paymentBlockedBySettlement;
              delete nextMetadata.paymentBlockedReason;
              delete nextMetadata.paymentBlockedAt;
              await tx.campaign.updateMany({
                where: { id: campaign.id, lifecycleStatus: "active", paymentEnabled: false },
                data: {
                  paymentEnabled: true,
                  metadata: {
                    ...nextMetadata,
                    paymentResumedAfterSettlementAt: now.toISOString(),
                  } as Prisma.InputJsonValue,
                },
              });
            }
          } else if (campaign.paymentEnabled || campaignMetadata.paymentBlockedBySettlement !== true) {
            await tx.campaign.update({
              where: { id: campaign.id },
              data: {
                paymentEnabled: false,
                metadata: {
                  ...campaignMetadata,
                  paymentBlockedBySettlement: true,
                  paymentBlockedReason: "settlement_account_rejected",
                  paymentBlockedAt: now.toISOString(),
                } as Prisma.InputJsonValue,
              },
            });
          }
        }
      }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
      afterStatus = verifying ? "verified" : "rejected";
    } else if (entity === "creators" && params.decisionType === "verify") {
      const current = await prisma.creator.findUnique({ where: { id }, select: { status: true, verification: true, metadata: true } });
      if (!current) return { notFound: true as const };
      beforeStatus = current.status;
      const metadata = campaignJsonRecord(current.metadata);
      await prisma.creator.update({
        where: { id },
        data: {
          status: "active",
          verification: "verified",
          metadata: {
            ...metadata,
            creatorVerifiedAt: new Date().toISOString(),
            creatorVerifiedBy: params.actorAdminId ?? params.actorEmail ?? null,
          } as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
      afterStatus = "active";
    } else {
      const delegate = CORE_DELEGATE[entity];
      if (!delegate) throw new Error("unknown core entity");
      const current = await delegate.find(id);
      if (!current) return { notFound: true as const };
      beforeStatus = current.status;
      afterStatus = params.nextStatus || nextStatusFor(entity, beforeStatus);
      if (validStatusFor(entity, afterStatus)) {
        if (entity === "payments") {
          const transition = canAdminTransitionPaymentStatus({ from: beforeStatus, to: afterStatus });
          if (!transition.ok) throw new Error(transition.reason);
          if (!transition.idempotent && afterStatus === "refunded") {
            await prisma.$transaction(
              (tx) => refundPaymentAndReconcile(tx, id, { reason: params.reasonCode || params.internalNote || "admin_refund" }),
              { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted },
            );
          } else if (!transition.idempotent) {
            await delegate.update(id, afterStatus);
          }
        } else {
          await delegate.update(id, afterStatus);
        }
        if (entity === "users" && afterStatus !== "active") {
          await revokeUserSessions(id).catch(() => undefined);
        }
      } else {
        afterStatus = beforeStatus;
      }
    }
  } else {
    const rec = await prisma.adminRecord.findFirst({
      where: { entity: String(entity), recordId: { equals: id, mode: "insensitive" } },
    });
    if (!rec) return { notFound: true as const };
    beforeStatus = getStatus(rec.data as AnyRecord);
    afterStatus = params.nextStatus || nextStatusFor(entity, beforeStatus);
    const data: AnyRecord = { ...(rec.data as AnyRecord), status: afterStatus, updatedAt: fa(new Date()) };
    if (
      entity === "productEditRequests" &&
      ["approved", "published"].includes(afterStatus) &&
      !data.appliedAt
    ) {
      const ownerUserId = cleanStr(data.ownerUserId);
      const proposedFields = data.proposedFields && typeof data.proposedFields === "object" && !Array.isArray(data.proposedFields)
        ? data.proposedFields as Record<string, unknown>
        : null;
      const contentType = cleanStr(data.contentType) || (data.productSlug ? "product" : data.needSlug ? "need" : data.campaignSlug ? "campaign" : "");
      const contentSlug = cleanStr(data.contentSlug ?? data.productSlug ?? data.needSlug ?? data.campaignSlug);
      if (!contentType || !contentSlug || !ownerUserId || !proposedFields) {
        throw new Error("اطلاعات درخواست ویرایش محتوا ناقص است.");
      }
      const applied = contentType === "need"
        ? await dbApplyApprovedNeedEdit({ needSlug: contentSlug, ownerUserId, proposedFields })
        : contentType === "campaign"
          ? await dbApplyApprovedCampaignEdit({ campaignSlug: contentSlug, ownerUserId, proposedFields })
          : await dbApplyApprovedProductEdit({ productSlug: contentSlug, ownerUserId, proposedFields });
      if (!applied.ok) throw new Error(applied.error);
      await markManagedMediaAttachedFromValue(proposedFields);
      data.appliedAt = new Date().toISOString();
      data.appliedBy = params.actorEmail ?? params.actorAdminId ?? "admin";
      data.appliedContentType = contentType;
    }
    await prisma.adminRecord.update({ where: { id: rec.id }, data: { data, status: afterStatus } });
    if (["banners", "todayItems", "promotions"].includes(String(entity))) {
      revalidateTag("homepage-cms", "max");
    }
  }

  const audit = await writeAdminRecordAudit(
    {
      actorAdminId: params.actorAdminId,
      actorEmail: params.actorEmail,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
    },
    {
      actionType: params.decisionType ?? "admin_decision",
      targetEntity: String(entity),
      targetId: id,
      before: { status: beforeStatus },
      after: { status: afterStatus, approvalId: params.approvalId },
      reason: params.internalNote ?? params.reasonCode ?? null,
    },
  );

  const now = new Date().toISOString();
  const decisionId = `DEC-${Date.now()}`;
  const decision = {
    id: decisionId, actorAdminId: params.actorEmail ?? params.actorAdminId ?? "admin",
    entityType: String(entity), entityId: id, decisionType: params.decisionType ?? "approve",
    reasonCode: params.reasonCode ?? "quality_review", internalNote: params.internalNote ?? "بدون یادداشت",
    publicMessage: params.publicMessage ?? "", evidenceIds: [], systemEffect: `status:${beforeStatus}->${afterStatus}`,
    secondApprovalRequired: Boolean(params.secondApprovalRequired || params.approvalId), auditLogId: audit.id, approvalId: params.approvalId, createdAt: now,
  };
  await prisma.adminRecord.create({
    data: { entity: "adminDecisions", recordId: decisionId, data: decision, status: afterStatus },
  });

  const approvalId = params.approvalId;

  const eventId = `EVT-${Date.now()}`;
  await prisma.adminRecord.create({
    data: {
      entity: "events", recordId: eventId,
      data: { id: eventId, eventType: `${String(entity)}.${params.decisionType ?? "decision"}`, entityType: String(entity), entityId: id, payload: { before: beforeStatus, after: afterStatus, approvalId }, createdAt: now },
    },
  });

  await emitAdminDecisionNotice({
    entity: String(entity), id, beforeStatus, afterStatus,
    actionId: audit.id, decisionType: params.decisionType,
    publicMessage: params.publicMessage, actorAdminId: params.actorAdminId,
  });

  return {
    notFound: false as const,
    before: { id, status: beforeStatus },
    after: { id, status: afterStatus },
    audit: { ...audit, beforeValue: JSON.stringify(audit.beforeValue), afterValue: JSON.stringify(audit.afterValue), createdAt: audit.createdAt.toISOString() },
    decision,
    approvalId,
  };
}

export async function revealSensitive(body: {
  actorEmail?: string;
  actorAdminId?: string;
  entityType?: string;
  entityId?: string;
  fieldGroup?: string;
  reason?: string;
  ipAddress?: string;
  userAgent?: string;
}) {
  const log = {
    id: `SVL-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
    actorAdminId: body.actorAdminId ?? null,
    actorEmail: body.actorEmail ?? null,
    entityType: body.entityType ?? "unknown",
    entityId: body.entityId ?? "—",
    fieldGroup: body.fieldGroup ?? "sensitive",
    reason: body.reason ?? "مشاهده حساس",
    ipAddress: body.ipAddress?.slice(0, 128) ?? null,
    userAgent: body.userAgent?.slice(0, 1000) ?? null,
    createdAt: new Date().toISOString(),
  };
  await prisma.adminRecord.create({
    data: { entity: "sensitiveViewLogs", recordId: log.id, data: log },
  });
  await writeAdminAudit(
    {
      actorAdminId: body.actorAdminId,
      actorEmail: body.actorEmail,
      ipAddress: body.ipAddress,
      userAgent: body.userAgent,
    },
    {
      actionType: "sensitive_field_view",
      targetEntity: log.entityType,
      targetId: log.entityId,
      before: { masked: true },
      after: { fieldGroup: log.fieldGroup, revealed: true },
      reason: log.reason,
    },
  );
  return log;
}
