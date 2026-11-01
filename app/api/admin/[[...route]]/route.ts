import { isArchiveKind, stageDeletion } from "@/lib/admin/deletion-archive";
import { databaseFailure } from "@/lib/db/error-policy";
import { isUnclaimedProvisionalUser } from "@/lib/auth/provisional-access";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { type EntityKind } from "../_mock/ravaj-template-db";
import { isSensitiveEntity, routeBySlug, type AnyRecord } from "../../../admin/_lib/admin-config";
import { applyAction, createAdminComment, createAdminComplaint, createAdminTicket, createAdminUser, deleteAdminComment, deleteAdminComplaint, deleteAdminTicket, deleteAdminTicketMessage, deleteAdminUser, revealSensitive, updateAdminCampaignOrder, updateAdminComment, updateAdminComplaint, updateAdminTicket, updateAdminTicketMessage, updateAdminUser } from "@/lib/admin/store";
import { runOperation } from "@/lib/admin/operations";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { accessSummary, checkEntityActionAccess, checkOperationAccess, checkSlugAccess, hasEveryPermission, hasPermission, isGenericAdminActionEntity, isSuperAdmin, requiredPermissionsForSlug } from "@/lib/auth/admin-rbac";
import { ADMIN_PRODUCT_SORTS, createAdminProduct, deleteAdminProduct, getAdminProduct, listAdminProducts, listProductOwners, saveAdminUpload, updateAdminProduct } from "@/lib/admin/product-management";
import { ADMIN_CONTENT_SORTS, createAdminCampaign, createAdminNeed, deleteAdminCampaign, deleteAdminNeed, getAdminCampaign, getAdminNeed, listAdminCampaigns, listAdminNeeds, listContentOwners, updateAdminCampaign, updateAdminNeed } from "@/lib/admin/content-management";
import { dbGetWeeklyDiscoveryCandidates } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings, saveWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";
import { deleteMediaAsset, findManagedMediaByUrl, getManagedMediaById, updateMediaAsset } from "@/lib/admin/media-management";
import { findMediaReferences } from "@/lib/media/references";
import { claimApprovalRequest, completeApprovalRequest, createApprovalRequest, failApprovalRequest, rejectApprovalRequest } from "@/lib/admin/approval-service";
import { executeCampaignSettlementProcess, executeCampaignStopReview } from "@/lib/admin/campaign-sensitive-actions";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { getAdminCoreEntity, listAdminCoreEntity } from "@/lib/admin/core-entity-query";
import { mergeUserAccounts } from "@/lib/auth/account-merge";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";
import { PASSWORD_CREDENTIAL_SCHEMA_PENDING_MESSAGE, resetUserPasswordByAdmin } from "@/lib/auth/admin-password-reset";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";
import { dbCreateNotification } from "@/lib/data/notifications";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { parseAdminListQuery } from "@/lib/admin/list-query";
import { auditActionLabel, auditSubjectTitle, auditSummary, auditTargetLabel, summarizeAuditChanges } from "@/lib/admin/audit-labels";
import { changedSensitiveFields, changedUserSensitiveFields } from "@/lib/admin/sensitive-update.mjs";

export const dynamic = "force-dynamic";

const DB_VERSION = "ravaj-postgres-db-v1";

const adminEntityActionSchema = z.object({
  targetType: z.string().min(1).max(80).refine(isGenericAdminActionEntity, "این موجودیت از مسیر اکشن عمومی ادمین قابل تغییر نیست."),
  targetId: z.string().trim().min(1).max(240),
  decisionType: z.string().trim().min(1).max(80).optional(),
  reasonCode: z.string().trim().max(120).optional(),
  internalNote: z.string().trim().max(1200).optional(),
  publicMessage: z.string().trim().max(1200).optional(),
  nextStatus: z.string().trim().max(80).optional(),
  secondApprovalRequired: z.boolean().optional(),
  sourceChannel: z.string().trim().max(120).optional(),
  consentStatus: z.string().trim().max(120).optional(),
  visibleToUser: z.boolean().optional(),
  evidenceIds: z.array(z.string().trim().min(1).max(240)).max(50).optional(),
  financialReference: z.string().trim().max(240).optional(),
}).strict();

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

function forbidden(check: { error: string; required: string[]; role?: string }) {
  return json({
    status: "error",
    error_code: "FORBIDDEN",
    error: check.error,
    required_permissions: check.required,
    role: check.role,
  }, { status: 403 });
}

async function requireAdmin() {
  return getAdminSession();
}

function routeParts(req: Request): string[] {
  const url = new URL(req.url);
  const base = "/api/admin";
  return url.pathname.slice(base.length).split("/").filter(Boolean).map(decodeURIComponent);
}

function getRoute(slug: string) {
  return routeBySlug[slug];
}

function getEntity(slug: string): EntityKind | null {
  return getRoute(slug)?.entity ?? null;
}

function normalizeLookupId(value: unknown): string {
  return decodeURIComponent(String(value ?? ""))
    .replace(/[\u200c\u200d\u200e\u200f\ufeff]/g, "")
    .trim()
    .toUpperCase();
}

function normalizeCommentEntityType(value: unknown): string {
  const type = String(value ?? "").trim().toLowerCase();
  const aliases: Record<string, string> = {
    products: "product", product: "product",
    campaigns: "campaign", campaign: "campaign", hamrahi: "campaign",
    needs: "need", need: "need",
    ideas: "idea", idea: "idea",
    users: "user", user: "user",
    creators: "creator", creator: "creator",
  };
  return aliases[type] ?? type;
}


type ApprovedUpdatePayload = {
  slug: string;
  id: string;
  body: Record<string, unknown>;
};

const SENSITIVE_USER_UPDATE_FIELDS = new Set([
  "phone", "email", "status", "riskLevel", "credit",
  "walletBalance", "verified", "profileCompleted", "phoneVerified",
  "emailVerified", "restrictions", "loginBlockedUntil", "referralCode",
]);
const SENSITIVE_PRODUCT_UPDATE_FIELDS = new Set([
  "status", "riskLevel", "creatorId", "ownerId", "publishedAt",
]);
const SENSITIVE_NEED_UPDATE_FIELDS = new Set([
  // انتشار/رد نیاز یک تصمیم محتوایی عادی است و با مجوز needs.approve همان لحظه
  // اعمال می‌شود. نگه‌داشتن status در این فهرست، پروژه‌های تک‌ادمین را برای همیشه
  // در صف تأیید دوم قفل می‌کرد و هیچ نیاز ثبت‌شده‌ای عمومی نمی‌شد.
  "riskLevel", "authorUserId", "ownerId", "publishedAt",
]);
const SENSITIVE_CAMPAIGN_UPDATE_FIELDS = new Set([
  "paymentEnabled", "enablePaymentsOnPublish", "bankAccountIban", "feePercent", "fundingModel", "campaignType",
  "refundPolicy", "refundPolicyNote", "targetAmount", "minPledge", "allowOpenSupport", "openSupportMinAmount",
  "rewards", "deliveryDate", "durationDays", "status", "lifecycleStatus",
  "ownerId", "creatorId", "productId", "needId",
]);

const ADMIN_OPERATION_POLICIES: Record<string, {
  requiredPermissions: string[];
  permissionMode: "any" | "all";
  riskLevel: "high" | "critical";
  requiresSecondApproval: boolean;
}> = {
  registerSupport: {
    requiredPermissions: ["payments.manual_create", "payments.verify"],
    permissionMode: "all",
    riskLevel: "critical",
    requiresSecondApproval: true,
  },
  adjustCredit: {
    requiredPermissions: ["users.edit"],
    permissionMode: "all",
    riskLevel: "high",
    // اعتبار داخلی رواج قابل برداشت نقدی نیست؛ با دو مجوز تخصصی و Audit فوری اعمال می‌شود.
    requiresSecondApproval: false,
  },
  confirmExternalRefund: {
    requiredPermissions: ["payments.refund"],
    permissionMode: "all",
    riskLevel: "critical",
    requiresSecondApproval: true,
  },
  updateUserProfile: {
    requiredPermissions: ["users.edit", "users.assisted_action"],
    permissionMode: "all",
    riskLevel: "high",
    requiresSecondApproval: true,
  },
};

function operationTarget(op: string, payload: Record<string, unknown>) {
  const targetId = String(
    payload.paymentId ?? payload.userId ?? payload.campaignId ?? payload.needId ??
    payload.campaignSlug ?? payload.needSlug ?? op,
  ).trim();
  return targetId || op;
}

async function executeApprovedAdminUpdate(
  payload: ApprovedUpdatePayload,
  session: NonNullable<Awaited<ReturnType<typeof requireAdmin>>>,
  request: Request,
) {
  const context = {
    actorEmail: session.email,
    actorAdminId: session.adminId,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };
  if (payload.slug === "users") return updateAdminUser(payload.id, payload.body, context);
  if (payload.slug === "products") return updateAdminProduct(payload.id, payload.body, context);
  if (payload.slug === "needs") return updateAdminNeed(payload.id, payload.body, context);
  if (payload.slug === "campaigns") return updateAdminCampaign(payload.id, payload.body, context);
  return { ok: false as const, status: 404, error: "نوع ویرایش تأییدشده پشتیبانی نمی‌شود." };
}

type ApprovedDeletePayload = {
  slug: string;
  id?: string;
  tail?: string;
  childId?: string;
  body?: Record<string, unknown>;
};

async function executeApprovedAdminDelete(
  payload: ApprovedDeletePayload,
  session: NonNullable<Awaited<ReturnType<typeof getAdminSession>>>,
  request: Request,
) {
  const { slug, id, tail, childId } = payload;
  const body = payload.body ?? {};
  if (id && (slug === "products" || slug === "users" || slug === "media")) {
    return stageDeletion(slug, id, {
      actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
    }, String(body.reason ?? body.adminNote ?? "حذف از پنل ادمین"), body.forceDetach === true);
  }
  const actor = { actorEmail: session.email, actorAdminId: session.adminId };
  const mediaActor = {
    ...actor,
    uploadedByType: "admin" as const,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };

  if (slug === "media" && id) return deleteMediaAsset(id, body, mediaActor);
  if (slug === "media" && !id) {
    const url = String(body.url ?? body.publicUrl ?? "").trim();
    const existing = url ? await findManagedMediaByUrl(url) : null;
    const foundId = String(existing?.id ?? "").trim();
    if (!foundId) return { ok: false as const, status: 404, error: "رسانه ثبت‌شده‌ای برای این آدرس پیدا نشد؛ حذف مستقیم فایل بدون بایگانی مجاز نیست." };
    return stageDeletion("media", foundId, {
      actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined,
    }, String(body.reason ?? body.adminNote ?? "حذف از پنل ادمین"), body.forceDetach === true);
  }
  if (slug === "users" && id) return deleteAdminUser(id, actor, String(body.reason ?? body.adminNote ?? ""), "soft");
  if (slug === "comments" && id) return deleteAdminComment(id, actor, String(body.reason ?? body.adminNote ?? ""));
  if (slug === "tickets" && id && tail === "messages" && childId) {
    return deleteAdminTicketMessage(id, childId, actor, String(body.reason ?? body.adminNote ?? ""));
  }
  if (slug === "tickets" && id) return deleteAdminTicket(id, actor, String(body.reason ?? body.adminNote ?? ""), "soft");
  if (slug === "complaints" && id) return deleteAdminComplaint(id, actor, String(body.reason ?? body.adminNote ?? ""), "soft");
  if (slug === "products" && id) return deleteAdminProduct(id, actor);
  if (slug === "needs" && id) return deleteAdminNeed(id, actor);
  if (slug === "campaigns" && id) return deleteAdminCampaign(id, actor);
  if (slug === "creators" && id) {
    return { ok: false as const, status: 409, error: "حذف سازنده هنوز در چرخه بایگانی پشتیبانی نمی‌شود. برای محدود کردن فعالیت از ابزارهای مدیریت وضعیت استفاده کن." };
    const current = await prisma.creator.findUnique({
      where: { id },
      select: {
        id: true, userId: true, brandName: true, bio: true, websiteUrl: true,
        trustLevel: true, status: true, verification: true, riskLevel: true,
        metadata: true, createdAt: true, updatedAt: true,
      },
    });
    if (!current) return { ok: false as const, status: 404, error: "سازنده پیدا نشد." };
    const metadata = current.metadata && typeof current.metadata === "object" && !Array.isArray(current.metadata)
      ? current.metadata as Record<string, unknown>
      : {};
    const next = await prisma.creator.update({
      where: { id },
      data: {
        status: "restricted",
        metadata: {
          ...metadata,
          administrativelyRemovedAt: new Date().toISOString(),
          administrativelyRemovedBy: session.adminId,
          removeReason: String(body.reason ?? body.adminNote ?? "").trim().slice(0, 1200) || null,
        } as Prisma.InputJsonValue,
      },
      select: {
        id: true, userId: true, brandName: true, bio: true, websiteUrl: true,
        trustLevel: true, status: true, verification: true, riskLevel: true,
        metadata: true, createdAt: true, updatedAt: true,
      },
    });
    await writeAdminAudit(
      { ...actor, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined },
      { actionType: "creator_restricted", targetEntity: "creators", targetId: id, before: current, after: next, reason: String(body.reason ?? body.adminNote ?? "") },
    );
    return { ok: true as const, message: "سازنده بدون حذف تاریخچه محدود شد.", data: next };
  }
  if (slug === "payments" && id) {
    return {
      ok: false as const,
      status: 405,
      error: "رکورد مالی تغییرناپذیر است و امکان حذف یا مخفی‌کردن آن وجود ندارد.",
    };
  }
  if (id) {
    return { ok: false as const, status: 409, error: "حذف این نوع رکورد هنوز به بایگانی متصل نشده و برای جلوگیری از حذف نمایشی بی‌سابقه مسدود است." };
    const entity = getEntity(slug);
    if (!entity) return { ok: false as const, status: 404, error: "نوع موجودیت حذف‌شونده معتبر نیست." };
    const row = await prisma.adminRecord.findFirst({
      where: {
        entity,
        OR: [{ recordId: id }, { recordId: normalizeLookupId(id) }],
      },
    });
    if (!row) return { ok: false as const, status: 404, error: "رکورد عملیاتی پیدا نشد." };
    const currentData = row.data && typeof row.data === "object" && !Array.isArray(row.data)
      ? row.data as Record<string, unknown>
      : {};
    const removedAt = new Date().toISOString();
    const nextData = {
      ...currentData,
      status: "removed",
      reviewStatus: "removed",
      publicVisibility: "hidden",
      deletedAt: removedAt,
      deleteReason: String(body.reason ?? body.adminNote ?? "").trim().slice(0, 1200) || null,
      deletedByAdminId: session.adminId,
      updatedAt: removedAt,
    };
    const next = await prisma.adminRecord.update({
      where: { id: row.id },
      data: { status: "removed", data: nextData as Prisma.InputJsonValue },
    });
    await writeAdminAudit(
      { ...actor, ipAddress: getClientIp(request), userAgent: request.headers.get("user-agent") ?? undefined },
      { actionType: "admin_record_soft_delete", targetEntity: String(entity), targetId: row.recordId, before: row.data, after: nextData, reason: String(body.reason ?? body.adminNote ?? "") },
    );
    return { ok: true as const, message: "رکورد بدون حذف تاریخچه به وضعیت removed منتقل شد.", data: next };
  }
  return { ok: false as const, status: 404, error: "مسیر حذف پشتیبانی نمی‌شود." };
}


async function loadDashboardSummary(session: Awaited<ReturnType<typeof requireAdmin>>) {
  if (!session) return null;
  const allowed = new Set(accessSummary(session).allowedSlugs);
  const queueEntities = allowed.has("queues") ? ["reviewQueues"] : [];
  const [products, campaigns, campaignAmount, operationalCounts, queueRows] = await Promise.all([
    allowed.has("products") ? prisma.product.count() : Promise.resolve(0),
    allowed.has("campaigns") ? prisma.campaign.count() : Promise.resolve(0),
    allowed.has("campaigns")
      ? prisma.campaign.aggregate({ _sum: { currentAmount: true } })
      : Promise.resolve({ _sum: { currentAmount: 0 } }),
    prisma.$queryRaw<Array<{ entity: string; count: bigint }>>(Prisma.sql`
      SELECT "entity", COUNT(*)::bigint AS count
      FROM "admin_records"
      GROUP BY "entity"
    `),
    queueEntities.length
      ? prisma.adminRecord.findMany({
          where: { entity: "reviewQueues", status: { in: ["open", "assigned", "in_review", "escalated"] } },
          orderBy: { updatedAt: "desc" },
          take: 8,
          select: { recordId: true, data: true, status: true, riskLevel: true },
        })
      : Promise.resolve([]),
  ]);
  const counts = Object.fromEntries(operationalCounts.map((row) => [row.entity, Number(row.count)]));
  const openCounts = await Promise.all([
    allowed.has("queues") && hasPermission(session, "products.view") ? prisma.product.count({ where: { status: "pending_review" } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "needs.view") ? prisma.need.count({ where: { status: "pending_review" } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "campaigns.view") ? prisma.campaign.count({ where: { status: "pending_review" } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "organizations.verify") ? prisma.creator.count({ where: { verification: "pending" } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "organizations.manage_payout") ? prisma.payoutAccount.count({ where: { status: "pending" } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, ["products.edit_review", "products.view"]) ? prisma.adminRecord.count({ where: { entity: "productEditRequests", status: { in: ["submitted", "in_review"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "queues.view") ? prisma.adminRecord.count({ where: { entity: "reviewQueues", status: { in: ["open", "assigned", "in_review", "escalated"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "tickets.manage") ? prisma.supportTicket.count({ where: { status: { in: ["open", "in_review", "escalated"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, ["media.view", "product_media.view"]) ? prisma.mediaAsset.count({ where: { reviewStatus: { in: ["pending_review", "flagged"] }, deletedAt: null } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "comments.view") ? prisma.adminRecord.count({ where: { entity: "comments", status: { in: ["pending_review", "flagged", "in_review"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "complaints.view") ? prisma.adminRecord.count({ where: { entity: "complaints", status: { in: ["open", "in_review", "escalated"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "payments.verify") ? prisma.adminRecord.count({ where: { entity: "manualPayments", status: { in: ["pending_finance_review", "in_review", "suspicious"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "refunds.update") ? prisma.adminRecord.count({ where: { entity: "refunds", status: { in: ["requested", "in_review", "approved"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "risk.manage") ? prisma.adminRecord.count({ where: { entity: "riskFlags", status: { in: ["open", "flagged", "in_review", "escalated"] } } }) : Promise.resolve(0),
    allowed.has("queues") && hasPermission(session, "roles.manage") ? prisma.adminRecord.count({ where: { entity: "approvals", status: "pending" } }) : Promise.resolve(0),
  ]);
  const openQueueTotal = openCounts.reduce((sum, n) => sum + n, 0);
  const queues = queueRows.map((row) => {
    const data = row.data && typeof row.data === "object" && !Array.isArray(row.data)
      ? (row.data as AnyRecord)
      : {};
    return {
      ...data,
      id: data.id ?? row.recordId,
      status: data.status ?? row.status,
      riskLevel: data.riskLevel ?? row.riskLevel,
    };
  });
  return {
    products,
    campaigns,
    campaignAmount: campaignAmount._sum.currentAmount ?? 0,
    queue: openQueueTotal,
    risk: counts.riskFlags ?? 0,
    finance: (counts.manualPayments ?? 0) + (counts.refunds ?? 0) + (counts.settlements ?? 0),
    complaints: counts.complaints ?? 0,
    queues,
    entityCounts: counts,
  };
}

function auditView(audit: { id: string; actionType: string; targetEntity: string; targetId: string; actorAdminId?: string | null; actorEmail?: string | null; beforeValue?: unknown; afterValue?: unknown; reason?: string | null; ipAddress?: string | null; userAgent?: string | null; hash?: string | null; previousHash?: string | null; createdAt: Date }) {
  return {
    id: audit.id,
    actionType: audit.actionType,
    actionLabel: auditActionLabel(audit.actionType),
    targetEntity: audit.targetEntity,
    targetLabel: auditTargetLabel(audit.targetEntity),
    targetId: audit.targetId,
    subjectTitle: auditSubjectTitle(audit.targetId, audit.beforeValue, audit.afterValue),
    summary: auditSummary({ actionType: audit.actionType, targetEntity: audit.targetEntity, targetId: audit.targetId, before: audit.beforeValue, after: audit.afterValue, actorEmail: audit.actorEmail }),
    changes: summarizeAuditChanges(audit.beforeValue, audit.afterValue, 20),
    actorAdminId: audit.actorAdminId ?? null,
    actorEmail: audit.actorEmail ?? null,
    beforeValue: audit.beforeValue ?? null,
    afterValue: audit.afterValue ?? null,
    reason: audit.reason ?? null,
    ipAddress: audit.ipAddress ?? null,
    userAgent: audit.userAgent ?? null,
    hash: audit.hash ?? null,
    previousHash: audit.previousHash ?? null,
    createdAt: audit.createdAt.toISOString(),
  };
}

async function loadTargetedOperationalDetail(entity: EntityKind, id: string) {
  const row = await prisma.adminRecord.findUnique({
    where: { entity_recordId: { entity: String(entity), recordId: id } },
    select: { recordId: true, data: true, status: true, riskLevel: true },
  });
  if (!row) return null;
  const data = row.data && typeof row.data === "object" && !Array.isArray(row.data)
    ? (row.data as AnyRecord)
    : {};
  const record: AnyRecord = {
    ...data,
    id: data.id ?? row.recordId,
    status: data.status ?? row.status,
    riskLevel: data.riskLevel ?? row.riskLevel,
  };
  const relatedRows = await prisma.$queryRaw<
    Array<{ entity: string; recordId: string; data: Prisma.JsonValue; status: string | null; riskLevel: string | null }>
  >(Prisma.sql`
    SELECT "entity", "recordId", "data", "status", "riskLevel"
    FROM "admin_records"
    WHERE NOT ("entity" = ${String(entity)} AND "recordId" = ${id})
      AND jsonb_path_exists(
        "data",
        '$.** ? (@ == $target)',
        jsonb_build_object('target', to_jsonb(CAST(${id} AS text)))
      )
    ORDER BY "updatedAt" DESC
    LIMIT 250
  `);
  const related: Record<string, AnyRecord[]> = {};
  for (const item of relatedRows) {
    const itemData = item.data && typeof item.data === "object" && !Array.isArray(item.data)
      ? (item.data as AnyRecord)
      : {};
    (related[item.entity] ??= []).push({
      ...itemData,
      id: itemData.id ?? item.recordId,
      status: itemData.status ?? item.status,
      riskLevel: itemData.riskLevel ?? item.riskLevel,
    });
  }
  const audits = await prisma.adminAuditLog.findMany({
    where: { targetEntity: String(entity), targetId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  related.auditLogs = audits.map((audit) => auditView(audit));
  return { record, related };
}

async function handleGET(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای دسترسی به پنل وارد شو." }, { status: 401 });
  }
  const parts = routeParts(req);
  const [slug, id, tail] = parts;

  if (slug === "me") {
    return json({ request_id: crypto.randomUUID(), status: "ok", data: accessSummary(session) });
  }

  if (slug === "weekly-discovery") {
    const guard = checkSlugAccess(session, "weekly-discovery", "read");
    if (guard !== true) return forbidden(guard);
    const [settings, candidates] = await Promise.all([
      getWeeklyDiscoverySettings(),
      dbGetWeeklyDiscoveryCandidates(),
    ]);
    const visible = candidates.slice(0, settings.displayLimit);
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      entity: "weeklyDiscoverySettings",
      slug,
      settings,
      total: candidates.length,
      visibleCount: visible.length,
      data: visible,
      candidates,
    });
  }

  if (slug === "dashboard") {
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      data: await loadDashboardSummary(session),
      meta: accessSummary(session),
    });
  }

  if (!slug || slug === "db") {
    const summary = await loadDashboardSummary(session);
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      version: DB_VERSION,
      data: { entityCounts: summary?.entityCounts ?? {} },
      meta: accessSummary(session),
      message: "برای جلوگیری از بارگذاری کل دیتابیس، این مسیر فقط شمارش موجودیت‌ها را برمی‌گرداند.",
    });
  }

  if (slug === "product-users" || slug === "content-users") {
    const guard = slug === "product-users"
      ? checkSlugAccess(session, "products", "read")
      : (checkSlugAccess(session, "users", "read") === true
        ? true
        : checkSlugAccess(session, "needs", "read") === true
          ? true
          : checkSlugAccess(session, "campaigns", "read"));
    if (guard !== true) return forbidden(guard);
    const url = new URL(req.url);
    const q = url.searchParams.get("q") ?? "";
    const data = slug === "product-users" ? await listProductOwners(q) : await listContentOwners(q);
    return json({ request_id: crypto.randomUUID(), status: "ok", data });
  }

  const readGuard = checkSlugAccess(session, slug, "read");
  if (readGuard !== true) return forbidden(readGuard);

  if (slug === "needs") {
    const url = new URL(req.url);
    if (!id) {
      const query = parseAdminListQuery(url.searchParams, { defaultPageSize: 12, allowedSorts: ADMIN_CONTENT_SORTS, defaultSort: "updated" });
      const result = await listAdminNeeds({
        ...query,
        contentKind: url.searchParams.get("contentKind") === "idea" ? "idea" : url.searchParams.get("contentKind") === "need" ? "need" : undefined,
      });
      return json({ request_id: crypto.randomUUID(), status: "ok", entity: "needs", slug, ...result });
    }
    if (!tail) {
      const item = await getAdminNeed(id);
      if (!item) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "نیاز پیدا نشد" }, { status: 404 });
      return json({ request_id: crypto.randomUUID(), status: "ok", entity: "needs", slug, data: item });
    }
  }

  if (slug === "campaigns") {
    const url = new URL(req.url);
    if (!id) {
      const query = parseAdminListQuery(url.searchParams, { defaultPageSize: 12, allowedSorts: ADMIN_CONTENT_SORTS, defaultSort: "updated" });
      const result = await listAdminCampaigns(query);
      return json({ request_id: crypto.randomUUID(), status: "ok", entity: "campaigns", slug, ...result });
    }
    if (!tail) {
      const item = await getAdminCampaign(id);
      if (!item) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "همراهی پیدا نشد" }, { status: 404 });
      return json({ request_id: crypto.randomUUID(), status: "ok", entity: "campaigns", slug, data: item });
    }
  }

  if (slug === "products") {
    const url = new URL(req.url);
    if (!id) {
      const query = parseAdminListQuery(url.searchParams, { defaultPageSize: 12, allowedSorts: ADMIN_PRODUCT_SORTS, defaultSort: "updated" });
      const result = await listAdminProducts(query);
      return json({ request_id: crypto.randomUUID(), status: "ok", entity: "products", slug, ...result });
    }
    if (!tail) {
      const item = await getAdminProduct(id);
      if (!item) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "محصول پیدا نشد" }, { status: 404 });
      return json({ request_id: crypto.randomUUID(), status: "ok", entity: "products", slug, data: item });
    }
  }

  const entity = getEntity(slug);
  if (!entity) return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر پیدا نشد" }, { status: 404 });

  if (!id) {
    const url = new URL(req.url);
    const query = parseAdminListQuery(url.searchParams, { defaultPageSize: 50 });
    const { q: search, risk, status, page, pageSize } = query;
    const entityType = url.searchParams.get("entityType");
    const entityId = url.searchParams.get("entityId");

    const corePage = await listAdminCoreEntity(entity, {
      q: search,
      risk,
      status,
      provisionalFilter: url.searchParams.get("provisionalFilter"),
      entityType,
      entityId,
      page,
      pageSize,
    });
    if (corePage) {
      return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, ...corePage });
    }

    // Operational entities live in AdminRecord. Query and paginate them directly
    // instead of hydrating every core table and every admin row for each list page.
      const filters: Prisma.Sql[] = [Prisma.sql`"entity" = ${String(entity)}`];
      if (entity === "mediaAssets" || entity === "complaints" || entity === "comments") filters.push(Prisma.sql`COALESCE("status", "data"->>'status', '') <> 'removed'`);
      if (search) filters.push(Prisma.sql`("recordId" ILIKE ${`%${search}%`} OR to_tsvector('simple'::regconfig, COALESCE("recordId", '') || ' ' || COALESCE("data"->>'title', '') || ' ' || COALESCE("data"->>'name', '') || ' ' || COALESCE("data"->>'subject', '') || ' ' || COALESCE("data"->>'email', '') || ' ' || COALESCE("data"->>'phone', '') || ' ' || COALESCE("data"->>'description', '') || ' ' || COALESCE("data"->>'body', '')) @@ plainto_tsquery('simple', ${search}))`);
      if (risk && risk !== "all") filters.push(Prisma.sql`COALESCE("riskLevel", "data"->>'riskLevel', "data"->>'severity') = ${risk}`);
      if (status && status !== "all") filters.push(Prisma.sql`COALESCE("status", "data"->>'status', '') ILIKE ${`%${status}%`}`);
      if (entity === "comments" && entityType) filters.push(Prisma.sql`LOWER(COALESCE("data"->>'entityType', '')) = ${normalizeCommentEntityType(entityType)}`);
      if (entity === "comments" && entityId) filters.push(Prisma.sql`COALESCE("data"->>'entityId', '') = ${entityId}`);
      const whereSql = Prisma.join(filters, " AND ");
      const offset = (page - 1) * pageSize;
      const [records, totals] = await Promise.all([
        prisma.$queryRaw<Array<{ recordId: string; data: Prisma.JsonValue; status: string | null; riskLevel: string | null }>>(Prisma.sql`
          SELECT "recordId", "data", "status", "riskLevel"
          FROM "admin_records"
          WHERE ${whereSql}
          ORDER BY "updatedAt" DESC
          LIMIT ${pageSize} OFFSET ${offset}
        `),
        prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
          SELECT COUNT(*)::bigint AS count
          FROM "admin_records"
          WHERE ${whereSql}
        `),
      ]);
      const data = records.map((row) => {
        const value = row.data && typeof row.data === "object" && !Array.isArray(row.data) ? row.data as AnyRecord : {};
        return {
          ...value,
          id: value.id ?? row.recordId,
          status: value.status ?? row.status,
          riskLevel: value.riskLevel ?? row.riskLevel,
        };
      });
      return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, total: Number(totals[0]?.count ?? 0), page, pageSize, data });
  }

  const [coreRecord, targeted] = await Promise.all([
    getAdminCoreEntity(entity, id),
    loadTargetedOperationalDetail(entity, id),
  ]);
  if (coreRecord || targeted) {
    const record = { ...(coreRecord ?? {}), ...(targeted?.record ?? {}) };
    const related = targeted?.related ?? {
      auditLogs: (await prisma.adminAuditLog.findMany({
        where: { targetEntity: String(entity), targetId: id },
        orderBy: { createdAt: "desc" },
        take: 50,
      })).map((audit) => auditView(audit)),
    };
    if (tail === "related") {
      const products = entity === "users" ? await prisma.product.findMany({ where: { creatorId: id }, orderBy: { createdAt: "desc" }, take: 100, select: { id: true, title: true, status: true, slug: true, createdAt: true } }) : [];
      return json({ request_id: crypto.randomUUID(), status: "ok", entity, id, related: { ...related, products } });
    }
    return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, data: record });
  }

  return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "آیتم پیدا نشد", entity, slug, id }, { status: 404 });
}

async function handlePOST(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }
  const writeLimit = await consumeRateLimit({ namespace: "admin-write", identifier: session.adminId, limit: 240, windowSeconds: 10 * 60 });
  if (!writeLimit.allowed) return rateLimitResponse(writeLimit.retryAfter);

  const parts = routeParts(req);
  const [slug, id] = parts;

  if (slug === "users" && id && parts[2] === "password") {
    const resetLimit = await consumeRateLimit({ namespace: "admin-user-password-reset", identifier: session.adminId, limit: 20, windowSeconds: 60 * 60 });
    if (!resetLimit.allowed) return rateLimitResponse(resetLimit.retryAfter, "تعداد بازنشانی رمز زیاد است. یک ساعت بعد دوباره تلاش کنید.");
  }

  if (slug === "upload") {
    const guard = checkSlugAccess(session, "media", "create");
    if (guard !== true) return forbidden(guard);
    const form = await req.formData().catch(() => null);
    const file = form?.get("file");
    const kind = String(form?.get("kind") ?? "image");
    if (!(file instanceof File)) return json({ status: "error", error_code: "NO_FILE", error: "فایلی ارسال نشد." }, { status: 400 });
    const extra = {
      usage: form?.get("usage") ?? form?.get("usageContext"),
      entityType: form?.get("entityType") ?? form?.get("ownerType"),
      entityId: form?.get("entityId") ?? form?.get("ownerId"),
      title: form?.get("title"),
      altText: form?.get("altText"),
      caption: form?.get("caption"),
      tags: form?.get("tags"),
      publicVisibility: form?.get("publicVisibility"),
      ownershipStatus: form?.get("ownershipStatus"),
    };
    const result = await saveAdminUpload(file, kind, extra);
    if (!result.ok) return json({ status: "error", error_code: "UPLOAD_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: "رسانه آپلود و در کتابخانه ثبت شد.", data: result.data, ...result.data }, { status: 201 });
  }


  if (slug === "users" && id && parts[2] === "password") {
    if (await isUnclaimedProvisionalUser(id)) return json({ status: "error", error: "پروفایل هنوز تحویل داده نشده و امکان ساخت رمز ندارد." }, { status: 409 });
    if (!isSuperAdmin(session) && !hasPermission(session, "users.credentials_reset")) {
      return forbidden({
        error: "برای تغییر رمز کاربران مجوز مدیریت اعتبارنامه لازم است.",
        required: ["users.credentials_reset"],
        role: session.role,
      });
    }
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const mode = body.mode === "manual" ? "manual" : "temporary";
    if (mode === "manual" && !isSuperAdmin(session)) {
      return forbidden({
        error: "تعیین رمز دستی فقط برای سوپرادمین مجاز است.",
        required: ["super_admin"],
        role: session.role,
      });
    }
    const password = body.password;
    const confirmation = String(body.confirmPassword ?? "");
    const reason = String(body.reason ?? "").trim().slice(0, 1200);
    if (mode === "manual") {
      const validation = validatePasswordPolicy(password);
      if (!validation.ok) return json({ status: "error", error_code: "USER_PASSWORD_INVALID", error: validation.message }, { status: 400 });
      if (validation.password !== confirmation.normalize("NFKC")) {
        return json({ status: "error", error_code: "PASSWORD_CONFIRMATION_MISMATCH", error: "تکرار رمز عبور با رمز جدید یکسان نیست." }, { status: 400 });
      }
    }
    if (!reason) return json({ status: "error", error_code: "PASSWORD_RESET_REASON_REQUIRED", error: "دلیل بازنشانی رمز را ثبت کنید تا در Audit قابل پیگیری باشد." }, { status: 400 });

    const beforeUser = await prisma.user.findUnique({
      where: { id },
      select: { id: true, email: true, phone: true, status: true, mergedIntoUserId: true },
    });
    if (!beforeUser) return json({ status: "error", error_code: "USER_NOT_FOUND", error: "کاربر پیدا نشد." }, { status: 404 });

    try {
      const result = await resetUserPasswordByAdmin({ userId: id, adminId: session.adminId, mode, password, reason });
      if (!result.ok) {
        return json({
          status: "error",
          error_code: result.status === 503 ? "USER_PASSWORD_SCHEMA_PENDING" : "USER_PASSWORD_RESET_INVALID",
          error: result.message,
        }, { status: result.status });
      }
      await writeAdminAudit(
        { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined },
        {
          actionType: "user_password_reset",
          targetEntity: "users",
          targetId: id,
          before: { passwordConfigured: Boolean(beforeUser), mustChangePassword: false },
          after: { passwordConfigured: true, sessionsRevoked: true, mustChangePassword: mode === "temporary", method: mode, expiresAt: result.expiresAt?.toISOString() ?? null, changedAt: result.changedAt.toISOString() },
          reason,
        },
      );
      await dbCreateNotification({
        userId: id,
        type: "security_password_changed",
        title: "رمز عبور حساب تغییر کرد",
        body: mode === "temporary" ? "یک رمز موقت برای حسابت تنظیم شد. پس از ورود، باید آن را با رمز دائمی جایگزین کنی." : "رمز عبور حسابت توسط مدیریت تغییر کرد و نشست‌های قبلی برای امنیت بیشتر بسته شدند.",
        targetHref: "/me?view=account",
      }).catch(() => undefined);
      return json({
        request_id: crypto.randomUUID(),
        status: "ok",
        message: mode === "temporary" ? "رمز موقت ساخته شد و نشست‌های قبلی بسته شدند." : "رمز عبور کاربر تغییر کرد و نشست‌های قبلی بسته شدند.",
        data: { changedAt: result.changedAt.toISOString(), sessionsRevoked: true, method: mode, mustChangePassword: mode === "temporary", expiresAt: result.expiresAt?.toISOString() ?? null, temporaryPassword: result.temporaryPassword ?? null, requestId: result.requestId },
      });
    } catch (error) {
      console.error("[admin:user-password-reset] failed", { userId: id, error });
      // The password tables ship with `20260820021500_user_password_credentials`.
      // Until `Release database` runs, this is a pending migration rather than a
      // bug in the request, so answer 503 with the operator instruction.
      if (isDatabaseSchemaDriftError(error)) {
        return json({ status: "error", error_code: "USER_PASSWORD_SCHEMA_PENDING", error: PASSWORD_CREDENTIAL_SCHEMA_PENDING_MESSAGE }, { status: 503 });
      }
      return json({ status: "error", error_code: "USER_PASSWORD_RESET_FAILED", error: "تغییر رمز کاربر انجام نشد. وضعیت ذخیره‌سازی اعتبارنامه را بررسی کن." }, { status: 500 });
    }
  }

  if (slug === "users" && id && parts[2] === "merge") {
    if (!hasPermission(session, "users.assisted_action")) {
      return forbidden({ error: "برای ثبت ادغام حساب مجوز عملیات نمایندگی‌شده لازم است.", required: ["users.assisted_action"], role: session.role });
    }
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const sourceUserId = String(body.sourceUserId ?? "").trim();
    const supportTicketId = String(body.supportTicketId ?? "").trim();
    const reason = String(body.reason ?? "").trim();
    const keepCreatorFrom = body.keepCreatorFrom === "source" ? "source" : "target";
    if (!sourceUserId || sourceUserId === id || !supportTicketId || reason.length < 10) {
      return json({ status: "error", error_code: "INVALID_ACCOUNT_MERGE", error: "حساب مبدأ، تیکت پشتیبانی و دلیل حداقل ۱۰ حرفی الزامی است." }, { status: 400 });
    }
    const [source, target, ticket] = await Promise.all([
      prisma.user.findUnique({ where: { id: sourceUserId }, select: { id: true, status: true, creator: { select: { id: true } } } }),
      prisma.user.findUnique({ where: { id }, select: { id: true, status: true, creator: { select: { id: true } } } }),
      prisma.supportTicket.findFirst({
        where: { id: supportTicketId, userId: id, category: "account_merge", status: { in: ["open", "answered"] }, message: { contains: sourceUserId } },
        select: { id: true },
      }),
    ]);
    if (!source || !target || !ticket) return json({ status: "error", error_code: "ACCOUNT_MERGE_TARGET_NOT_FOUND", error: "حساب‌ها یا تیکت بازِ ادغام پیدا نشد." }, { status: 404 });
    if (source.status !== "active" || target.status !== "active") return json({ status: "error", error_code: "ACCOUNT_MERGE_INACTIVE", error: "ادغام فقط بین دو حساب فعال مجاز است." }, { status: 409 });
    if (await isUnclaimedProvisionalUser(sourceUserId)) {
      const verifiedTarget = await prisma.user.findUnique({
        where: { id },
        select: { phoneVerifiedAt: true, emailVerifiedAt: true },
      });
      if (!verifiedTarget?.phoneVerifiedAt && !verifiedTarget?.emailVerifiedAt) {
        return json({ status: "error", error_code: "PROVISIONAL_HANDOVER_REQUIRES_VERIFICATION", error: "حساب دریافت‌کننده باید پیش از تحویل با کد معتبر تلفن یا ایمیل احراز شده باشد." }, { status: 409 });
      }
    }
    if (isSuperAdmin(session)) {
      const merged = await mergeUserAccounts({
        sourceUserId,
        targetUserId: id,
        adminOverride: {
          supportTicketId,
          reason,
          keepCreatorFrom,
          approvedByAdminId: session.adminId,
          approvedByEmail: session.email,
        },
      });
      await writeAdminAudit(
        { actorAdminId: session.adminId, actorEmail: session.email, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined },
        {
          actionType: "account_merge_completed",
          targetEntity: "users",
          targetId: id,
          before: { sourceUserId, targetUserId: id },
          after: { mergedUserId: merged.id, secondApprovalBypassed: true },
          reason,
        },
      );
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "ادغام حساب مستقیماً توسط مدیر کل انجام شد.", data: { mergedUserId: merged.id, directSuperAdminExecution: true } });
    }
    const approval = await createApprovalRequest({
      actionKind: "admin.account_merge",
      targetEntity: "users",
      targetId: id,
      actionType: "account_merge",
      payload: { sourceUserId, targetUserId: id, supportTicketId, reason, keepCreatorFrom },
      requiredPermissions: ["users.assisted_action", "users.suspend"],
      permissionMode: "all",
      requestedByAdminId: session.adminId,
      requestedByEmail: session.email,
      requestIp: getClientIp(req),
      requestUserAgent: req.headers.get("user-agent") ?? undefined,
      title: `تأیید دوم ادغام حساب ${sourceUserId} در ${id}`,
      riskLevel: source.creator && target.creator ? "critical" : "high",
      expiresInMinutes: 120,
    });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: "درخواست ادغام حساب برای تأیید ادمین دوم ثبت شد.", data: { pendingApproval: true, approvalId: approval.id } }, { status: 202 });
  }

  if (slug === "users" && !id) {
    const guard = checkSlugAccess(session, "users", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    const result = await createAdminUser(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "USER_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: result.status ?? 201 });
  }

  if (slug === "comments" && !id) {
    const guard = checkSlugAccess(session, "comments", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    const result = await createAdminComment(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "COMMENT_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: result.status ?? 201 });
  }

  if (slug === "tickets" && !id) {
    const guard = checkSlugAccess(session, "tickets", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    const result = await createAdminTicket(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "TICKET_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: result.status ?? 201 });
  }

  if (slug === "complaints" && !id) {
    const guard = checkSlugAccess(session, "complaints", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    const result = await createAdminComplaint(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "COMPLAINT_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: result.status ?? 201 });
  }

  if (slug === "products" && !id) {
    const guard = checkSlugAccess(session, "products", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    if (body?.newOwner && checkSlugAccess(session, "users", "create") !== true) return forbidden({ error: "برای ساخت صاحب محصول جدید، دسترسی ثبت کاربر لازم است.", required: ["users.create"] });
    const result = await createAdminProduct(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "PRODUCT_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: 201 });
  }

  if (slug === "needs" && !id) {
    const guard = checkSlugAccess(session, "needs", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    const result = await createAdminNeed(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "NEED_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: 201 });
  }

  if (slug === "campaigns" && !id) {
    const guard = checkSlugAccess(session, "campaigns", "create");
    if (guard !== true) return forbidden(guard);
    const body = await req.json().catch(() => ({}));
    const result = await createAdminCampaign(body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "CAMPAIGN_CREATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data }, { status: 201 });
  }

  if (slug === "reset") {
    const guard = checkSlugAccess(session, "settings", "sensitive");
    if (guard !== true) return forbidden(guard);
    // Destructive reset is intentionally CLI-only (npm run db:reset && db:seed).
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      version: DB_VERSION,
      message: "ریست دیتابیس فقط از طریق دستور `npm run db:reset` انجام می‌شود.",
    });
  }

  if (slug === "reveal-sensitive") {
    const guard = checkSlugAccess(session, "sensitive-logs", "sensitive");
    if (guard !== true) return forbidden(guard);
    const body = await req.json();
    const log = await revealSensitive({
      ...body,
      actorEmail: session.email,
      actorAdminId: session.adminId,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      data: { revealed: true, masked: false, value: "—", sensitiveViewLog: log },
    });
  }

  if (slug === "op") {
    const body = await req.json().catch(() => ({})) as { op?: unknown; payload?: Record<string, unknown> };
    const op = String(body.op ?? "");
    if (!op) return json({ status: "error", error_code: "INVALID_OP", error: "نام عملیات مشخص نیست" }, { status: 400 });
    const guard = checkOperationAccess(session, op);
    if (guard !== true) return forbidden(guard);
    const payload = body.payload ?? {};
    const policy = ADMIN_OPERATION_POLICIES[op];
    if (policy) {
      const allowed = policy.permissionMode === "all"
        ? hasEveryPermission(session, policy.requiredPermissions)
        : hasPermission(session, policy.requiredPermissions);
      if (!allowed) {
        return forbidden({
          error: "برای اجرای این عملیات، همه مجوزهای تخصصی لازم است.",
          required: policy.requiredPermissions,
          role: session.role,
        });
      }
      if (policy.requiresSecondApproval && !isSuperAdmin(session)) {
        const approval = await createApprovalRequest({
          actionKind: "admin.operation",
          targetEntity: op === "updateUserProfile" || op === "adjustCredit" ? "users" : "payments",
          targetId: operationTarget(op, payload),
          actionType: `admin_operation_${op}`,
          payload: { op, payload },
          requiredPermissions: policy.requiredPermissions,
          permissionMode: policy.permissionMode,
          riskLevel: policy.riskLevel,
          requestedByAdminId: session.adminId,
          requestedByEmail: session.email,
          requestIp: getClientIp(req),
          requestUserAgent: req.headers.get("user-agent") ?? undefined,
          title: `تأیید دوم عملیات ${op}`,
        });
        return json({
          request_id: crypto.randomUUID(),
          status: "pending_approval",
          message: "عملیات حساس ثبت شد و پس از تأیید ادمین دوم اجرا می‌شود.",
          data: { approvalId: approval.id },
        }, { status: 202 });
      }
    }
    const result = await runOperation(op, payload, {
      actorEmail: session.email,
      actorAdminId: session.adminId,
      bypassSecondApproval: isSuperAdmin(session),
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
    if (!result.ok) {
      return json({ status: "error", error_code: "OP_FAILED", error: result.error }, { status: result.status ?? 400 });
    }
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data ?? {} });
  }

  if (slug === "actions") {
    const parsed = adminEntityActionSchema.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) {
      return json({
        status: "error",
        error_code: "INVALID_TARGET",
        error: parsed.error.issues[0]?.message ?? "هدف اکشن معتبر نیست",
      }, { status: 400 });
    }
    const body = parsed.data;
    const entity = body.targetType as EntityKind;
    const id = body.targetId;
    if (entity === "settlements") {
      return json({
        status: "error",
        error_code: "SETTLEMENT_SPECIALIZED_FLOW_REQUIRED",
        error: "تغییر وضعیت تسویه فقط از مسیر اختصاصی پردازش تسویه و با مرجع مالی انجام می‌شود.",
      }, { status: 409 });
    }
    const guard = checkEntityActionAccess(session, entity, body.decisionType);
    if (guard !== true) return forbidden(guard);
    if (body.decisionType === "delete") {
      const deleteGuard = checkSlugAccess(session, String(entity), "delete");
      if (deleteGuard !== true) return forbidden(deleteGuard);
    }

    const result = await applyAction({
      entity,
      id,
      decisionType: body.decisionType,
      reasonCode: body.reasonCode,
      internalNote: body.internalNote,
      publicMessage: body.publicMessage,
      actorEmail: session.email,
      actorAdminId: session.adminId,
      nextStatus: body.nextStatus,
      secondApprovalRequired:
        isSensitiveEntity(entity) ||
        body.secondApprovalRequired === true ||
        String(body.decisionType ?? "").toLowerCase().includes("delete"),
      bypassSecondApproval: isSuperAdmin(session),
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? undefined,
    });

    if (result.notFound) {
      return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "آیتم پیدا نشد" }, { status: 404 });
    }

    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      data: {
        before: result.before,
        after: result.after,
        audit: result.audit,
        decision: result.decision,
        approvalId: result.approvalId,
      },
    }, { status: "pendingApproval" in result && result.pendingApproval ? 202 : 200 });
  }

  return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر POST پیدا نشد" }, { status: 404 });
}

async function handlePATCH(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }
  const writeLimit = await consumeRateLimit({ namespace: "admin-write", identifier: session.adminId, limit: 240, windowSeconds: 10 * 60 });
  if (!writeLimit.allowed) return rateLimitResponse(writeLimit.retryAfter);
  const [slug, id, tail, childId] = routeParts(req);
  const guard = checkSlugAccess(session, slug, "update");
  if (guard !== true) return forbidden(guard);
  if (id && ["comments", "tickets", "complaints", "needs", "campaigns", "products", "users"].includes(slug)) {
    const next = await req.clone().json().catch(() => ({})) as Record<string, unknown>;
    if (next.status === "removed" || next.moderationStatus === "removed" || next.nextStatus === "removed") {
      return json({ status: "error", error_code: "ARCHIVE_DELETE_REQUIRED", error: "تغییر وضعیت به حذف‌شده تنها از مسیر بایگانی انجام می‌شود." }, { status: 409 });
    }
  }

  if (slug === "approvals" && id) {
    const body = await req.json().catch(() => ({})) as { decision?: string; status?: string; note?: string; internalNote?: string };
    const decision = String(body.decision ?? body.status ?? "").toLowerCase();
    const note = String(body.note ?? body.internalNote ?? "").trim().slice(0, 1200);
    if (["reject", "rejected"].includes(decision)) {
      const rejected = await rejectApprovalRequest({ id, approver: session, note, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined });
      if (!rejected.ok) return json({ status: "error", error_code: "APPROVAL_REJECT_FAILED", error: rejected.error }, { status: rejected.status });
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "درخواست رد شد.", data: rejected.approval });
    }
    if (!["approve", "approved", "execute", "executed"].includes(decision)) {
      return json({ status: "error", error_code: "INVALID_APPROVAL_DECISION", error: "تصمیم تأیید معتبر نیست." }, { status: 400 });
    }

    const claimed = await claimApprovalRequest({ id, approver: session, note, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined });
    if (!claimed.ok) return json({ status: "error", error_code: "APPROVAL_CLAIM_FAILED", error: claimed.error }, { status: claimed.status });
    const context = { ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined };
    try {
      let executionResult: unknown;
      if (claimed.approval.actionKind === "admin.entity_action") {
        const payload = claimed.approval.payload;
        const entity = payload.entity;
        if (!isGenericAdminActionEntity(entity)) throw new Error("هدف اکشن عمومی ادمین دیگر مجاز نیست.");
        const currentGuard = checkEntityActionAccess(
          session,
          entity,
          typeof payload.decisionType === "string" ? payload.decisionType : undefined,
        );
        if (currentGuard !== true) throw new Error("مجوز فعلی برای اجرای این اکشن کافی نیست.");
        if (payload.decisionType === "delete" && checkSlugAccess(session, String(entity), "delete") !== true) {
          throw new Error("مجوز حذف رکورد برای اجرای این تأیید کافی نیست.");
        }
        const result = await applyAction({
          entity,
          id: String(payload.id ?? claimed.approval.targetId),
          decisionType: typeof payload.decisionType === "string" ? payload.decisionType : undefined,
          reasonCode: typeof payload.reasonCode === "string" ? payload.reasonCode : undefined,
          internalNote: typeof payload.internalNote === "string" ? payload.internalNote : undefined,
          publicMessage: typeof payload.publicMessage === "string" ? payload.publicMessage : undefined,
          nextStatus: typeof payload.nextStatus === "string" ? payload.nextStatus : undefined,
          actorEmail: session.email,
          actorAdminId: session.adminId,
          bypassSecondApproval: true,
          approvalId: claimed.approval.id,
          expectedStatus: typeof payload.expectedStatus === "string" ? payload.expectedStatus : undefined,
          ...context,
        });
        if (result.notFound) throw new Error("هدف عملیات دیگر وجود ندارد.");
        executionResult = result;
      } else if (claimed.approval.actionKind === "admin.specialized_update") {
        const payload = claimed.approval.payload as unknown as ApprovedUpdatePayload;
        const currentGuard = checkSlugAccess(session, payload.slug, "update");
        if (currentGuard !== true) throw new Error("مجوز فعلی برای این ویرایش حساس کافی نیست.");
        const result = await executeApprovedAdminUpdate(payload, session, req);
        if (!result.ok) throw new Error(result.error);
        executionResult = result;
      } else if (claimed.approval.actionKind === "admin.specialized_delete") {
        const payload = claimed.approval.payload as ApprovedDeletePayload;
        const currentGuard = checkSlugAccess(session, payload.slug, "delete");
        if (currentGuard !== true) throw new Error("مجوز فعلی برای این حذف حساس کافی نیست.");
        const result = await executeApprovedAdminDelete(payload, session, req);
        if (!result.ok) throw new Error(result.error);
        executionResult = result;
      } else if (claimed.approval.actionKind === "admin.operation") {
        const payload = claimed.approval.payload;
        const op = String(payload.op ?? "");
        const operationPayload = payload.payload && typeof payload.payload === "object"
          ? payload.payload as Record<string, unknown>
          : {};
        const policy = ADMIN_OPERATION_POLICIES[op];
        if (!op || !policy) throw new Error("عملیات ادمین معتبر نیست.");
        if (!policy.requiresSecondApproval) {
          throw new Error("این درخواست قدیمی دیگر از صف تأیید دوم اجرا نمی‌شود؛ عملیات را دوباره از صفحه کاربر ثبت کن.");
        }
        const operationAllowed = policy.permissionMode === "all"
          ? hasEveryPermission(session, policy.requiredPermissions)
          : hasPermission(session, policy.requiredPermissions);
        if (!operationAllowed) throw new Error("مجوز فعلی برای اجرای این عملیات حساس کافی نیست.");
        const result = await runOperation(op, operationPayload, {
          actorEmail: session.email,
          actorAdminId: session.adminId,
          approvalId: claimed.approval.id,
          ...context,
        });
        if (!result.ok) throw new Error(result.error);
        executionResult = result;
      } else if (claimed.approval.actionKind === "admin.account_merge") {
        if (!hasEveryPermission(session, ["users.assisted_action", "users.suspend"])) {
          throw new Error("مجوز فعلی برای ادغام حساب کافی نیست.");
        }
        const payload = claimed.approval.payload;
        const sourceUserId = String(payload.sourceUserId ?? "");
        const targetUserId = String(payload.targetUserId ?? claimed.approval.targetId);
        const supportTicketId = String(payload.supportTicketId ?? "");
        const reason = String(payload.reason ?? claimed.approval.decisionNote ?? "");
        if (!sourceUserId || !targetUserId || !supportTicketId) throw new Error("اطلاعات ادغام حساب ناقص است.");
        const merged = await mergeUserAccounts({
          sourceUserId,
          targetUserId,
          adminOverride: {
            supportTicketId,
            reason,
            keepCreatorFrom: payload.keepCreatorFrom === "source" ? "source" : "target",
            approvedByAdminId: session.adminId,
            approvedByEmail: session.email,
          },
        });
        await writeAdminAudit(
          { actorAdminId: session.adminId, actorEmail: session.email, ...context },
          {
            actionType: "account_merge_completed",
            targetEntity: "users",
            targetId: targetUserId,
            before: { sourceUserId, targetUserId, supportTicketId },
            after: { mergedUserId: merged.id, sourceStatus: "merged" },
            reason,
          },
        );
        executionResult = { userId: merged.id, sourceUserId, supportTicketId };
      } else if (claimed.approval.actionKind === "campaign.settlement_process") {
        const payload = claimed.approval.payload;
        const result = await executeCampaignSettlementProcess({
          id: String(payload.id ?? claimed.approval.targetId),
          status: String(payload.status) as "processing" | "settled" | "rejected",
          reference: typeof payload.reference === "string" ? payload.reference : undefined,
          admin: session,
          context,
          approvalId: claimed.approval.id,
        });
        if (!result.ok) throw new Error(result.error);
        executionResult = result;
      } else if (claimed.approval.actionKind === "campaign.stop_review") {
        const payload = claimed.approval.payload;
        const result = await executeCampaignStopReview({
          id: String(payload.id ?? claimed.approval.targetId),
          decision: String(payload.decision) as "approve" | "reject",
          adminNote: typeof payload.adminNote === "string" ? payload.adminNote : undefined,
          refundDecision: typeof payload.refundDecision === "string" ? payload.refundDecision : undefined,
          admin: session,
          context,
          approvalId: claimed.approval.id,
        });
        if (!result.ok) throw new Error(result.error);
        executionResult = result;
      } else {
        throw new Error("نوع عملیات تأییدشده پشتیبانی نمی‌شود.");
      }
      const completed = await completeApprovalRequest({ rowId: claimed.rowId, approval: claimed.approval, result: executionResult });
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "عملیات پس از تأیید دوم اجرا شد.", data: completed });
    } catch (error) {
      await failApprovalRequest({ rowId: claimed.rowId, approval: claimed.approval, error });
      const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();
      console.error("[admin:approval-execution] failed", {
        requestId,
        approvalId: claimed.approval.id,
        actionKind: claimed.approval.actionKind,
        message: error instanceof Error ? error.message : String(error),
      });
      return json({
        status: "error",
        error_code: "APPROVAL_EXECUTION_FAILED",
        error: "اجرای عملیات تأییدشده انجام نشد. شناسه پیگیری را در لاگ سرور بررسی کنید.",
        request_id: requestId,
      }, { status: 409 });
    }
  }

  if (slug === "weekly-discovery" && !id) {
    const body = await req.json().catch(() => ({}));
    const settings = await saveWeeklyDiscoverySettings(body, {
      actorEmail: session.email,
      actorAdminId: session.adminId,
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
    const candidates = await dbGetWeeklyDiscoveryCandidates();
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      message: `جعبه کشف هفتگی حالا ${settings.displayLimit} آیتم اول را نمایش می‌دهد.`,
      settings,
      total: candidates.length,
      visibleCount: Math.min(settings.displayLimit, candidates.length),
      data: candidates.slice(0, settings.displayLimit),
      candidates,
    });
  }

  if (slug === "media" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateMediaAsset(id, body, {
      actorEmail: session.email,
      actorAdminId: session.adminId,
      uploadedByType: "admin",
      ipAddress: getClientIp(req),
      userAgent: req.headers.get("user-agent") ?? undefined,
    });
    if (!result.ok) return json({ status: "error", error_code: "MEDIA_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "users" && id) {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const current = await getAdminCoreEntity("users", id);
    if (!current) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "کاربر پیدا نشد." }, { status: 404 });
    const sensitiveFields = changedUserSensitiveFields(body, current, SENSITIVE_USER_UPDATE_FIELDS);
    if (sensitiveFields.length && !isSuperAdmin(session)) {
      const approval = await createApprovalRequest({
        actionKind: "admin.specialized_update",
        targetEntity: "users",
        targetId: id,
        actionType: "sensitive_user_update",
        payload: { slug: "users", id, body, sensitiveFields },
        requiredPermissions: sensitiveFields.some((field) => ["status", "loginBlockedUntil", "restrictions"].includes(field))
          ? ["users.edit", "users.suspend"]
          : ["users.edit", "users.assisted_action"],
        permissionMode: "all",
        requestedByAdminId: session.adminId,
        requestedByEmail: session.email,
        requestIp: getClientIp(req),
        requestUserAgent: req.headers.get("user-agent") ?? undefined,
        title: `تأیید دوم تغییر حساس کاربر ${id}: ${sensitiveFields.join("، ")}`,
        riskLevel: sensitiveFields.some((field) => ["phone", "email", "credit"].includes(field)) ? "critical" : "high",
      });
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "تغییر حساس کاربر برای تأیید ادمین دوم ثبت شد.", data: { pendingApproval: true, approvalId: approval.id, sensitiveFields } }, { status: 202 });
    }
    const result = await updateAdminUser(id, body, { actorEmail: session.email, actorAdminId: session.adminId, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined });
    if (!result.ok) return json({ status: "error", error_code: "USER_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "comments" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminComment(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "COMMENT_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "campaigns" && id && tail === "orders" && childId) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminCampaignOrder(childId, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "CAMPAIGN_ORDER_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }


  if (slug === "tickets" && id && tail === "messages" && childId) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminTicketMessage(id, childId, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "TICKET_MESSAGE_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "tickets" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminTicket(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "TICKET_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "complaints" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminComplaint(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "COMPLAINT_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "products" && id) {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const current = await getAdminProduct(id) as Record<string, unknown> | null;
    if (!current) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "محصول پیدا نشد." }, { status: 404 });
    if (body?.newOwner && checkSlugAccess(session, "users", "create") !== true) return forbidden({ error: "برای ساخت صاحب محصول جدید، دسترسی ثبت کاربر لازم است.", required: ["users.create"] });
    const sensitiveFields = changedSensitiveFields(body, current, SENSITIVE_PRODUCT_UPDATE_FIELDS);
    if (body?.newOwner && !sensitiveFields.includes("creatorId")) sensitiveFields.push("creatorId");
    if (sensitiveFields.length && !isSuperAdmin(session)) {
      const approval = await createApprovalRequest({
        actionKind: "admin.specialized_update",
        targetEntity: "products",
        targetId: id,
        actionType: "sensitive_product_update",
        payload: { slug: "products", id, body, sensitiveFields },
        requiredPermissions: ["products.approve", "products.edit_review"],
        permissionMode: "all",
        requestedByAdminId: session.adminId,
        requestedByEmail: session.email,
        requestIp: getClientIp(req),
        requestUserAgent: req.headers.get("user-agent") ?? undefined,
        title: `تأیید دوم تغییر حساس محصول ${id}: ${sensitiveFields.join("، ")}`,
        riskLevel: sensitiveFields.some((field) => ["creatorId", "ownerId", "status"].includes(field)) ? "critical" : "high",
      });
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "تغییر حساس محصول برای تأیید ادمین دوم ثبت شد.", data: { pendingApproval: true, approvalId: approval.id, sensitiveFields } }, { status: 202 });
    }
    const result = await updateAdminProduct(id, body, { actorEmail: session.email, actorAdminId: session.adminId, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined });
    if (!result.ok) return json({ status: "error", error_code: "PRODUCT_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "needs" && id) {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const current = await getAdminNeed(id) as Record<string, unknown> | null;
    if (!current) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "نیاز پیدا نشد." }, { status: 404 });
    const sensitiveFields = changedSensitiveFields(body, current, SENSITIVE_NEED_UPDATE_FIELDS);
    if (sensitiveFields.length && !isSuperAdmin(session)) {
      const approval = await createApprovalRequest({
        actionKind: "admin.specialized_update",
        targetEntity: "needs",
        targetId: id,
        actionType: "sensitive_need_update",
        payload: { slug: "needs", id, body, sensitiveFields },
        requiredPermissions: ["needs.approve", "needs.merge"],
        permissionMode: "all",
        requestedByAdminId: session.adminId,
        requestedByEmail: session.email,
        requestIp: getClientIp(req),
        requestUserAgent: req.headers.get("user-agent") ?? undefined,
        title: `تأیید دوم تغییر حساس نیاز ${id}: ${sensitiveFields.join("، ")}`,
        riskLevel: sensitiveFields.some((field) => ["authorUserId", "ownerId", "status"].includes(field)) ? "critical" : "high",
      });
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "تغییر حساس نیاز برای تأیید ادمین دوم ثبت شد.", data: { pendingApproval: true, approvalId: approval.id, sensitiveFields } }, { status: 202 });
    }
    const result = await updateAdminNeed(id, body, { actorEmail: session.email, actorAdminId: session.adminId, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined });
    if (!result.ok) return json({ status: "error", error_code: "NEED_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "campaigns" && id) {
    const body = await req.json().catch(() => ({})) as Record<string, unknown>;
    const current = await getAdminCampaign(id) as Record<string, unknown> | null;
    if (!current) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "همراهی پیدا نشد." }, { status: 404 });
    const sensitiveFields = changedSensitiveFields(body, current, SENSITIVE_CAMPAIGN_UPDATE_FIELDS);
    if (sensitiveFields.length && !isSuperAdmin(session)) {
      const financial = sensitiveFields.some((field) => ["paymentEnabled", "enablePaymentsOnPublish", "bankAccountIban", "feePercent", "fundingModel", "campaignType", "refundPolicy", "refundPolicyNote", "targetAmount", "minPledge", "allowOpenSupport", "openSupportMinAmount", "rewards", "deliveryDate", "durationDays"].includes(field));
      const approval = await createApprovalRequest({
        actionKind: "admin.specialized_update",
        targetEntity: "campaigns",
        targetId: id,
        actionType: "sensitive_campaign_update",
        payload: { slug: "campaigns", id, body, sensitiveFields },
        requiredPermissions: financial
          ? ["campaigns.activate_payment", "settlements.pay"]
          : ["campaigns.manage_status", "campaigns.approve"],
        permissionMode: "all",
        requestedByAdminId: session.adminId,
        requestedByEmail: session.email,
        requestIp: getClientIp(req),
        requestUserAgent: req.headers.get("user-agent") ?? undefined,
        title: `تأیید دوم تغییر حساس همراهی ${id}: ${sensitiveFields.join("، ")}`,
        riskLevel: financial ? "critical" : "high",
      });
      return json({ request_id: crypto.randomUUID(), status: "ok", message: "تغییر حساس همراهی برای تأیید ادمین دوم ثبت شد.", data: { pendingApproval: true, approvalId: approval.id, sensitiveFields } }, { status: 202 });
    }
    const result = await updateAdminCampaign(id, body, { actorEmail: session.email, actorAdminId: session.adminId, ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined });
    if (!result.ok) return json({ status: "error", error_code: "CAMPAIGN_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر PATCH پیدا نشد" }, { status: 404 });
}

async function handleDELETE(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }
  const writeLimit = await consumeRateLimit({ namespace: "admin-write", identifier: session.adminId, limit: 240, windowSeconds: 10 * 60 });
  if (!writeLimit.allowed) return rateLimitResponse(writeLimit.retryAfter);
  const [slug, id, tail, childId] = routeParts(req);
  const guard = checkSlugAccess(session, slug, "delete");
  if (guard !== true) return forbidden(guard);

  const body = await req.json().catch(() => ({})) as Record<string, unknown>;
  if (slug === "users" && id) {
    const reason = String(body.reason ?? body.adminNote ?? "").trim();
    const mode = String(body.mode ?? "soft").trim().toLowerCase();
    if (reason.length < 5) {
      return json({
        status: "error",
        error_code: "USER_DELETE_REASON_REQUIRED",
        error: "برای حذف کاربر، دلیل قابل ثبت در Audit الزامی است.",
      }, { status: 400 });
    }
    if (mode === "hard") {
      return json({
        status: "error",
        error_code: "USER_HARD_DELETE_FORBIDDEN",
        error: "حذف دائمی کاربر مجاز نیست. برای حفظ تراکنش‌ها، ارتباطات و Audit فقط حذف نمایشی انجام می‌شود.",
      }, { status: 409 });
    }
  }
  if (["payments", "manual-payments", "refunds", "settlements", "reconciliation", "ledger"].includes(slug ?? "")) {
    return json({
      status: "error",
      error_code: "FINANCIAL_RECORD_IMMUTABLE",
      error: "رکوردهای مالی قابل حذف یا مخفی‌سازی نیستند و فقط از مسیرهای اصلاح، Refund، تسویه یا تطبیق حسابرسی می‌شوند.",
    }, { status: 405 });
  }
  if (slug === "media") {
    const media = id ? await getManagedMediaById(id) : null;
    const mediaUrl = String(media?.url ?? media?.publicUrl ?? body.url ?? body.publicUrl ?? "").trim();
    if (!mediaUrl) {
      return json({ status: "error", error_code: "MEDIA_URL_REQUIRED", error: "آدرس رسانه پیدا نشد." }, { status: 400 });
    }
    const references = await findMediaReferences(mediaUrl);
    if (references.length && body.forceDetach !== true) {
      const targets = Array.from(new Set(references.map((item) => `${item.entity}:${item.slug ?? item.id}`))).slice(0, 5).join("، ");
      return json({
        status: "error",
        error_code: "MEDIA_IN_USE",
        error: `این رسانه هنوز در ${references.length.toLocaleString("fa-IR")} محل استفاده می‌شود (${targets}). برای ثبت درخواست جداسازی و حذف، گزینه حذف اجباری را تأیید کن.`,
      }, { status: 409 });
    }
  }
  if (slug === "media" && !id) {
    const url = String(body.url ?? body.publicUrl ?? "").trim();
    const existing = url ? await findManagedMediaByUrl(url) : null;
    const foundId = String(existing?.id ?? "").trim();
    if (!foundId) return json({ status: "error", error_code: "MEDIA_NOT_MANAGED", error: "رسانه مدیریت‌شده پیدا نشد؛ حذف فایل بدون بایگانی مجاز نیست." }, { status: 404 });
    const result = await stageDeletion("media", foundId, {
      actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined,
    }, String(body.reason ?? body.adminNote ?? "حذف از پنل ادمین"), body.forceDetach === true);
    if (!result.ok) return json({ status: "error", error_code: "ARCHIVE_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "comments" && id && tail === "replies" && childId) {
    const reply = await prisma.discussionReply.findUnique({ where: { id: childId }, select: { discussionId: true } });
    if (!reply || reply.discussionId !== id) return json({ error: "پاسخ برای این گفت‌وگو پیدا نشد." }, { status: 404 });
    const result = await stageDeletion("replies", childId, {
      actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined,
    }, String(body.reason ?? body.adminNote ?? "حذف پاسخ از پنل ادمین"));
    if (!result.ok) return json({ status: "error", error_code: "ARCHIVE_REPLY_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (id && isArchiveKind(slug) && slug !== "replies") {
    const result = await stageDeletion(slug, id, {
      actorAdminId: session.adminId, actorEmail: session.email,
      ipAddress: getClientIp(req), userAgent: req.headers.get("user-agent") ?? undefined,
    }, String(body.reason ?? body.adminNote ?? "حذف از پنل ادمین"), body.forceDetach === true);
    if (!result.ok) return json({ status: "error", error_code: "ARCHIVE_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  const targetId = id || String(body.url ?? body.publicUrl ?? "").trim().slice(0, 240);
  if (!slug || !targetId) {
    return json({ status: "error", error_code: "INVALID_DELETE_TARGET", error: "هدف حذف معتبر نیست." }, { status: 400 });
  }

  if (isSuperAdmin(session)) {
    const result = await executeApprovedAdminDelete({ slug, id, tail, childId, body }, session, req);
    if (!result.ok) {
      return json({ status: "error", error_code: "ADMIN_DELETE_FAILED", error: result.error }, { status: result.status });
    }
    const directData = "data" in result && result.data && typeof result.data === "object" && !Array.isArray(result.data)
      ? result.data as Record<string, unknown>
      : {};
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      message: "عملیات حذف مستقیماً توسط مدیر کل انجام شد.",
      data: { ...directData, directSuperAdminExecution: true },
    });
  }

  const approval = await createApprovalRequest({
    actionKind: "admin.specialized_delete",
    targetEntity: slug,
    targetId,
    actionType: `delete_${slug}`,
    payload: { slug, id, tail, childId, body },
    requiredPermissions: requiredPermissionsForSlug(slug, "delete"),
    permissionMode: "any",
    requestedByAdminId: session.adminId,
    requestedByEmail: session.email,
    requestIp: getClientIp(req),
    requestUserAgent: req.headers.get("user-agent") ?? undefined,
    title: `تأیید دوم حذف ${slug}:${targetId}`,
    riskLevel: slug === "media" && (body.mode === "hard" || body.forceDetach === true) ? "critical" : "high",
  });

  return json(
    {
      request_id: crypto.randomUUID(),
      status: "ok",
      message: "درخواست حذف برای تأیید ادمین دوم ثبت شد.",
      data: { pendingApproval: true, approvalId: approval.id },
    },
    { status: 202 },
  );
}

function adminRequestFailure(req: Request, error: unknown) {
  const requestId = crypto.randomUUID().slice(0, 8).toUpperCase();
  const prismaCode = error && typeof error === "object" && "code" in error
    ? String((error as { code?: unknown }).code ?? "")
    : "";
  const rawMessage = error instanceof Error ? error.message : String(error ?? "unknown");

  console.error("Admin request failed", {
    requestId,
    method: req.method,
    path: new URL(req.url).pathname,
    prismaCode: prismaCode || undefined,
    error: rawMessage,
  });

  const failure = databaseFailure(error);
  if (failure) {
    const codes: Record<string, string> = {
      DATABASE_SCHEMA_PENDING: "ADMIN_DATABASE_SCHEMA_OUTDATED",
      DATABASE_UNAVAILABLE: "ADMIN_DATABASE_UNAVAILABLE",
      DUPLICATE_RECORD: "ADMIN_DUPLICATE_RECORD",
      RELATED_RECORD_CONFLICT: "ADMIN_RELATION_CONFLICT",
    };
    return json({ status: "error", error_code: codes[failure.body.code] ?? failure.body.code,
      error: failure.body.message, request_id: requestId,
    }, { status: failure.status });
  }

  return json({
    status: "error",
    error_code: "ADMIN_OPERATION_FAILED",
    error: "عملیات پنل مدیریت انجام نشد. شناسه پیگیری را در لاگ سرور بررسی کن.",
    request_id: requestId,
  }, { status: 500 });
}

export async function GET(req: Request) {
  try {
    return await handleGET(req);
  } catch (error) {
    return adminRequestFailure(req, error);
  }
}

export async function POST(req: Request) {
  try {
    return await handlePOST(req);
  } catch (error) {
    return adminRequestFailure(req, error);
  }
}

export async function PATCH(req: Request) {
  try {
    return await handlePATCH(req);
  } catch (error) {
    return adminRequestFailure(req, error);
  }
}

export async function DELETE(req: Request) {
  try {
    return await handleDELETE(req);
  } catch (error) {
    return adminRequestFailure(req, error);
  }
}
