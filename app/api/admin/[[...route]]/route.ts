import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import { type EntityKind, type RavajTemplateDb } from "../_mock/ravaj-template-db";
import { entityRows, isSensitiveEntity, routeBySlug, type AnyRecord } from "../../../admin/_lib/admin-config";
import { applyAction, createAdminComment, createAdminComplaint, createAdminTicket, createAdminUser, deleteAdminComment, deleteAdminComplaint, deleteAdminTicket, deleteAdminTicketMessage, deleteAdminUser, revealSensitive, updateAdminCampaignOrder, updateAdminComment, updateAdminComplaint, updateAdminTicket, updateAdminTicketMessage, updateAdminUser } from "@/lib/admin/store";
import { runOperation } from "@/lib/admin/operations";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { accessSummary, checkEntityActionAccess, checkOperationAccess, checkSlugAccess, hasEveryPermission, hasPermission, isGenericAdminActionEntity, requiredPermissionsForSlug } from "@/lib/auth/admin-rbac";
import { ADMIN_PRODUCT_SORTS, createAdminProduct, deleteAdminProduct, getAdminProduct, listAdminProducts, listProductOwners, saveAdminUpload, updateAdminProduct } from "@/lib/admin/product-management";
import { ADMIN_CONTENT_SORTS, createAdminCampaign, createAdminNeed, deleteAdminCampaign, deleteAdminNeed, getAdminCampaign, getAdminNeed, listAdminCampaigns, listAdminNeeds, listContentOwners, updateAdminCampaign, updateAdminNeed } from "@/lib/admin/content-management";
import { dbGetWeeklyDiscoveryCandidates } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings, saveWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";
import { deleteMediaAsset, deleteMediaAssetByUrl, getManagedMediaById, updateMediaAsset } from "@/lib/admin/media-management";
import { findMediaReferences } from "@/lib/media/references";
import { claimApprovalRequest, completeApprovalRequest, createApprovalRequest, failApprovalRequest, rejectApprovalRequest } from "@/lib/admin/approval-service";
import { executeCampaignSettlementProcess, executeCampaignStopReview } from "@/lib/admin/campaign-sensitive-actions";
import { consumeRateLimit, getClientIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { getAdminCoreEntity, listAdminCoreEntity } from "@/lib/admin/core-entity-query";
import { mergeUserAccounts } from "@/lib/auth/account-merge";
import { writeAdminAudit } from "@/lib/admin/audit-service";
import { parseAdminListQuery } from "@/lib/admin/list-query";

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

function rowLookupId(item: AnyRecord): string {
  return String(item.id ?? item.role ?? item.key ?? item.title ?? item.name ?? "");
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

function findRecord(database: RavajTemplateDb, entity: EntityKind, id: string): AnyRecord | undefined {
  const target = normalizeLookupId(id);
  return entityRows(database, entity).find((item) => normalizeLookupId(rowLookupId(item)) === target);
}

function addUnique(related: Record<string, AnyRecord[]>, key: string, rows: AnyRecord[] | AnyRecord | undefined) {
  const list = Array.isArray(rows) ? rows : rows ? [rows] : [];
  if (!list.length) return;
  const current = related[key] ?? [];
  const seen = new Set(current.map((row) => String(row.id ?? row.key ?? row.role ?? row.title)));
  for (const row of list) {
    const rid = String(row.id ?? row.key ?? row.role ?? row.title ?? Math.random());
    if (!seen.has(rid)) {
      current.push(row);
      seen.add(rid);
    }
  }
  related[key] = current;
}


type ApprovedUpdatePayload = {
  slug: string;
  id: string;
  body: Record<string, unknown>;
};

const SENSITIVE_USER_UPDATE_FIELDS = new Set([
  "phone", "email", "status", "role", "userRole", "riskLevel", "credit",
  "walletBalance", "verified", "profileCompleted", "phoneVerified",
  "emailVerified", "restrictions", "loginBlockedUntil", "referralCode",
]);
const SENSITIVE_PRODUCT_UPDATE_FIELDS = new Set([
  "status", "riskLevel", "creatorId", "ownerId", "publishedAt",
]);
const SENSITIVE_NEED_UPDATE_FIELDS = new Set([
  "status", "riskLevel", "authorUserId", "ownerId", "publishedAt",
]);
const SENSITIVE_CAMPAIGN_UPDATE_FIELDS = new Set([
  "paymentEnabled", "bankAccountIban", "feePercent", "fundingModel",
  "refundPolicy", "targetAmount", "minPledge", "status", "lifecycleStatus",
  "ownerId", "creatorId", "productId", "needId",
]);

const SENSITIVE_ADMIN_OPERATIONS: Record<string, {
  requiredPermissions: string[];
  permissionMode: "any" | "all";
  riskLevel: "high" | "critical";
}> = {
  registerSupport: {
    requiredPermissions: ["payments.manual_create", "payments.verify"],
    permissionMode: "all",
    riskLevel: "critical",
  },
  adjustCredit: {
    requiredPermissions: ["users.edit", "refunds.update"],
    permissionMode: "all",
    riskLevel: "critical",
  },
  confirmExternalRefund: {
    requiredPermissions: ["payments.refund"],
    permissionMode: "all",
    riskLevel: "critical",
  },
  updateUserProfile: {
    requiredPermissions: ["users.edit", "users.assisted_action"],
    permissionMode: "all",
    riskLevel: "high",
  },
};

function operationTarget(op: string, payload: Record<string, unknown>) {
  const targetId = String(
    payload.paymentId ?? payload.userId ?? payload.campaignId ?? payload.needId ??
    payload.campaignSlug ?? payload.needSlug ?? op,
  ).trim();
  return targetId || op;
}

function comparable(value: unknown) {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try { return JSON.stringify(value); } catch { return String(value); }
}

function changedSensitiveFields(
  body: Record<string, unknown>,
  current: Record<string, unknown> | null | undefined,
  fields: Set<string>,
) {
  return Object.keys(body).filter((field) =>
    fields.has(field) && comparable(body[field]) !== comparable(current?.[field]),
  );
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
  const actor = { actorEmail: session.email, actorAdminId: session.adminId };
  const mediaActor = {
    ...actor,
    uploadedByType: "admin" as const,
    ipAddress: getClientIp(request),
    userAgent: request.headers.get("user-agent") ?? undefined,
  };

  if (slug === "media" && id) return deleteMediaAsset(id, body, mediaActor);
  if (slug === "media" && !id) {
    return deleteMediaAssetByUrl(String(body.url ?? body.publicUrl ?? ""), body, mediaActor);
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
    const current = await prisma.creator.findUnique({ where: { id } });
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

function rowsBy(database: RavajTemplateDb, entity: EntityKind, predicate: (row: AnyRecord) => boolean) {
  return entityRows(database, entity).filter(predicate);
}

function one(database: RavajTemplateDb, entity: EntityKind, id?: string) {
  if (!id) return undefined;
  return findRecord(database, entity, id);
}

function many(database: RavajTemplateDb, entity: EntityKind, ids?: string[]) {
  if (!ids?.length) return [];
  const set = new Set(ids);
  return entityRows(database, entity).filter((row) => set.has(String(row.id)));
}

function directRelatedRecords(database: RavajTemplateDb, id: string) {
  const related: Record<string, AnyRecord[]> = {};
  for (const [key, value] of Object.entries(database)) {
    if (!Array.isArray(value)) continue;
    const rows = (value as AnyRecord[]).filter((row) => {
      if (row.id === id) return false;
      return Object.entries(row).some(([field, val]) => {
        if (field === "id") return false;
        if (val === id) return true;
        if (Array.isArray(val)) return val.includes(id);
        if (typeof val === "object" && val !== null) return JSON.stringify(val).includes(id);
        return false;
      });
    });
    if (rows.length) related[key] = rows;
  }
  return related;
}

function semanticRelatedRecords(database: RavajTemplateDb, entity: EntityKind, id: string, record: AnyRecord) {
  const related = directRelatedRecords(database, id);

  const addUser = (uid?: string) => addUnique(related, "users", one(database, "users", uid));
  const addCreator = (cid?: string) => addUnique(related, "creators", one(database, "creators", cid));
  const addProduct = (pid?: string) => addUnique(related, "products", one(database, "products", pid));
  const addCampaign = (cid?: string) => addUnique(related, "campaigns", one(database, "campaigns", cid));
  const addPayment = (pid?: string) => addUnique(related, "payments", one(database, "payments", pid));

  addUser(record.userId ?? record.authorUserId ?? record.complainantUserId ?? record.reporterId ?? record.audienceId);
  addCreator(record.creatorId);
  addProduct(record.productId);
  addCampaign(record.campaignId);
  addPayment(record.paymentId);

  addUnique(related, "mediaAssets", many(database, "mediaAssets", [...(record.mediaIds ?? []), ...(record.demoMediaIds ?? [])]));
  addUnique(related, "needs", many(database, "needs", record.connectedNeedIds));
  addUnique(related, "ideas", many(database, "ideas", record.connectedIdeaIds));
  addUnique(related, "campaigns", many(database, "campaigns", record.connectedCampaignIds));
  addUnique(related, "campaignRewards", many(database, "campaignRewards", record.rewardIds));
  addUnique(related, "campaignMilestones", many(database, "campaignMilestones", record.milestoneIds));
  addUnique(related, "evidenceVault", many(database, "evidenceVault", [...(record.evidenceIds ?? []), record.receiptEvidenceId].filter(Boolean)));

  if (entity === "products") {
    addCreator(record.creatorId);
    addUnique(related, "mediaAssets", rowsBy(database, "mediaAssets", (m) => m.ownerId === id || record.mediaIds?.includes(m.id)));
    addUnique(related, "productVersions", rowsBy(database, "productVersions", (v) => v.productId === id));
    addUnique(related, "productEditRequests", rowsBy(database, "productEditRequests", (r) => r.productId === id));
    addUnique(related, "comments", rowsBy(database, "comments", (c) => c.entityType === "product" && c.entityId === id));
    addUnique(related, "signals", rowsBy(database, "signals", (s) => s.entityType === "product" && s.entityId === id));
    addUnique(related, "complaints", rowsBy(database, "complaints", (c) => c.againstId === id || c.relatedEntityId === id));
    addUnique(related, "payments", rowsBy(database, "payments", (p) => record.connectedCampaignIds?.includes(p.campaignId)));
    addUnique(related, "manualPayments", rowsBy(database, "manualPayments", (p) => record.connectedCampaignIds?.includes(p.campaignId)));
    addUnique(related, "refunds", rowsBy(database, "refunds", (r) => record.connectedCampaignIds?.includes(r.campaignId)));
    addUnique(related, "settlements", rowsBy(database, "settlements", (s) => record.connectedCampaignIds?.includes(s.campaignId)));
    addUnique(related, "tickets", rowsBy(database, "tickets", (t) => t.relatedEntityId === id || record.connectedCampaignIds?.includes(t.relatedEntityId)));
    addUnique(related, "todayItems", rowsBy(database, "todayItems", (t) => t.entityId === id));
    addUnique(related, "entityConnections", rowsBy(database, "entityConnections", (c) => c.sourceId === id || c.targetId === id));
  }

  if (entity === "campaigns") {
    addCreator(record.creatorId);
    addProduct(record.productId);
    addUnique(related, "campaignRewards", rowsBy(database, "campaignRewards", (r) => r.campaignId === id));
    addUnique(related, "campaignMilestones", rowsBy(database, "campaignMilestones", (m) => m.campaignId === id));
    addUnique(related, "supporters", rowsBy(database, "supporters", (s) => s.campaignId === id));
    addUnique(related, "payments", rowsBy(database, "payments", (p) => p.campaignId === id));
    addUnique(related, "manualPayments", rowsBy(database, "manualPayments", (p) => p.campaignId === id));
    addUnique(related, "refunds", rowsBy(database, "refunds", (r) => r.campaignId === id));
    addUnique(related, "settlements", rowsBy(database, "settlements", (s) => s.campaignId === id));
    addUnique(related, "complaints", rowsBy(database, "complaints", (c) => c.againstId === id || c.entityId === id));
    addUnique(related, "tickets", rowsBy(database, "tickets", (t) => t.relatedEntityId === id));
    addUnique(related, "communicationCampaigns", rowsBy(database, "communicationCampaigns", (c) => String(c.segment ?? "").includes(id)));
    addUnique(related, "ledgerEntries", rowsBy(database, "ledgerEntries", (l) => l.campaignId === id));
    addUnique(related, "reconciliationCases", rowsBy(database, "reconciliationCases", (r) => related.payments?.some((p) => p.id === r.paymentId)));
  }

  if (["payments", "manualPayments"].includes(entity)) {
    addUser(record.userId);
    addCampaign(record.campaignId);
    addUnique(related, "refunds", rowsBy(database, "refunds", (r) => r.paymentId === id));
    addUnique(related, "ledgerEntries", rowsBy(database, "ledgerEntries", (l) => l.paymentId === id));
    addUnique(related, "reconciliationCases", rowsBy(database, "reconciliationCases", (r) => r.paymentId === id));
    addUnique(related, "evidenceVault", rowsBy(database, "evidenceVault", (e) => e.entityId === id || e.id === record.receiptEvidenceId));
  }

  if (entity === "refunds") {
    addPayment(record.paymentId);
    addUser(record.userId);
    addCampaign(record.campaignId);
    addUnique(related, "ledgerEntries", rowsBy(database, "ledgerEntries", (l) => record.ledgerEntryIds?.includes(l.id) || l.paymentId === record.paymentId));
    addUnique(related, "settlements", rowsBy(database, "settlements", (s) => s.campaignId === record.campaignId));
    addUnique(related, "tickets", rowsBy(database, "tickets", (t) => t.audienceId === record.userId || t.relatedEntityId === record.campaignId));
  }

  if (entity === "settlements") {
    addCreator(record.creatorId);
    addCampaign(record.campaignId);
    addUnique(related, "campaignMilestones", rowsBy(database, "campaignMilestones", (m) => m.id === record.milestoneId || m.settlementId === id));
    addUnique(related, "complaints", rowsBy(database, "complaints", (c) => c.againstId === record.creatorId || c.againstId === record.campaignId));
    addUnique(related, "ledgerEntries", rowsBy(database, "ledgerEntries", (l) => l.creatorId === record.creatorId || record.ledgerEntryIds?.includes(l.id)));
  }

  if (entity === "users") {
    addUnique(related, "payments", rowsBy(database, "payments", (p) => p.userId === id));
    addUnique(related, "manualPayments", rowsBy(database, "manualPayments", (p) => p.userId === id));
    addUnique(related, "refunds", rowsBy(database, "refunds", (r) => r.userId === id));
    addUnique(related, "tickets", rowsBy(database, "tickets", (t) => t.audienceId === id));
    addUnique(related, "comments", rowsBy(database, "comments", (c) => c.authorUserId === id));
    addUnique(related, "signals", rowsBy(database, "signals", (s) => s.userId === id));
    addUnique(related, "badges", rowsBy(database, "badges", (b) => b.receiverId === id));
    addUnique(related, "complaints", rowsBy(database, "complaints", (c) => c.complainantUserId === id));
  }

  if (entity === "creators") {
    addUnique(related, "products", rowsBy(database, "products", (p) => p.creatorId === id));
    addUnique(related, "ideas", rowsBy(database, "ideas", (i) => i.creatorId === id));
    addUnique(related, "campaigns", rowsBy(database, "campaigns", (c) => c.creatorId === id));
    addUnique(related, "settlements", rowsBy(database, "settlements", (s) => s.creatorId === id));
    addUnique(related, "badges", rowsBy(database, "badges", (b) => b.receiverId === id));
    addUnique(related, "evidenceVault", rowsBy(database, "evidenceVault", (e) => e.entityId === id));
    addUnique(related, "complaints", rowsBy(database, "complaints", (c) => c.againstId === id));
    addUnique(related, "riskFlags", rowsBy(database, "riskFlags", (r) => r.entityId === id));
  }

  if (["complaints", "comments", "messageThreads", "tickets", "evidenceVault", "riskFlags"].includes(entity)) {
    addUser(record.authorUserId ?? record.complainantUserId ?? record.reporterId ?? record.audienceId ?? record.userId);
    addCreator(record.againstType === "creator" ? record.againstId : undefined);
    addProduct(record.entityType === "product" ? record.entityId : record.againstType === "product" ? record.againstId : record.relatedEntityType === "product" ? record.relatedEntityId : undefined);
    addCampaign(record.entityType === "campaign" ? record.entityId : record.againstType === "campaign" ? record.againstId : record.relatedEntityType === "campaign" ? record.relatedEntityId : undefined);
    addUnique(related, "commentReports", rowsBy(database, "commentReports", (r) => r.commentId === id || r.evidenceId === id));
    addUnique(related, "tickets", rowsBy(database, "tickets", (t) => t.relatedEntityId === id || t.audienceId === record.authorUserId || t.audienceId === record.complainantUserId));
    addUnique(related, "evidenceVault", rowsBy(database, "evidenceVault", (e) => e.entityId === id || record.evidenceIds?.includes(e.id)));
    addUnique(related, "riskFlags", rowsBy(database, "riskFlags", (r) => r.entityId === id || r.entityId === record.againstId || r.entityId === record.entityId));
  }

  addUnique(related, "reviewQueues", rowsBy(database, "reviewQueues", (q) => q.entityId === id || q.entityId === record.productId || q.entityId === record.campaignId));
  addUnique(related, "riskFlags", rowsBy(database, "riskFlags", (r) => r.entityId === id));
  addUnique(related, "auditLogs", rowsBy(database, "auditLogs", (log) => log.targetId === id || log.targetType === String(entity)).slice(0, 12));
  addUnique(related, "adminDecisions", rowsBy(database, "adminDecisions", (decision) => decision.entityId === id || decision.entityType === String(entity)).slice(0, 12));
  addUnique(related, "approvals", rowsBy(database, "approvals", (approval) => approval.entityId === id || approval.entityType === String(entity)));

  related.__detail = [buildDetailPayload(entity, id, record, related)] as AnyRecord[];
  return related;
}

function labelOf(field: string) {
  const dict: Record<string, string> = {
    id: "شناسه",
    title: "عنوان",
    name: "نام",
    status: "وضعیت",
    riskLevel: "ریسک",
    priority: "اولویت",
    ownerName: "مالک",
    creatorId: "سازنده",
    userId: "کاربر",
    campaignId: "کمپین",
    productId: "محصول",
    paymentId: "پرداخت",
    amount: "مبلغ",
    method: "روش",
    category: "دسته",
    paymentMode: "مدل پرداخت",
    reconciliationStatus: "وضعیت مغایرت",
    financialDocumentNumber: "شماره سند مالی",
    deliveryDate: "تاریخ تحویل",
  };
  return dict[field] ?? field;
}

function presentValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (typeof value === "number") return value.toLocaleString("fa-IR");
  if (Array.isArray(value)) return value.join("، ");
  if (value && typeof value === "object") return Object.entries(value as Record<string, unknown>).map(([k, v]) => `${k}: ${presentValue(v)}`).join(" · ");
  return String(value ?? "—");
}

function buildCoreRows(record: AnyRecord) {
  const priority = ["id", "title", "name", "status", "riskLevel", "priority", "ownerName", "creatorId", "userId", "campaignId", "productId", "paymentId", "amount", "method", "category", "paymentMode", "reconciliationStatus", "financialDocumentNumber", "deliveryDate"];
  return priority.filter((key) => key in record).map((key) => ({ label: labelOf(key), value: presentValue(record[key]) })).slice(0, 14);
}

function buildGuardChecks(entity: EntityKind, record: AnyRecord, related: Record<string, AnyRecord[]>) {
  const checks: Array<{ label: string; passed: boolean; owner: string; effect: string }> = [];
  const risk = String(record.riskLevel ?? record.severity ?? "low");
  const decisions = related.adminDecisions ?? [];
  const audit = related.auditLogs ?? [];
  const hasUnauditedDecision = decisions.some((decision) => !audit.some((entry) => String(entry.targetId ?? "") === String(decision.targetId ?? record.id ?? "") || String(entry.actionType ?? "").includes(String(decision.decisionType ?? "__none__"))));
  checks.push({ label: "هر تصمیم ثبت‌شده Audit متناظر دارد", passed: !hasUnauditedDecision, owner: "همه نقش‌ها", effect: "تصمیم بدون ردپای ممیزی مجاز نیست" });
  checks.push({ label: "ریسک High/Critical مشخص شده", passed: !["high", "critical"].includes(risk) || Boolean(record.riskLevel ?? record.severity), owner: "Trust & Safety", effect: "نمایش RiskBadge و مسیر Escalation" });
  if (entity === "products") {
    checks.push({ label: "رسانه اصلی قابل بررسی است", passed: (related.mediaAssets ?? []).length > 0, owner: "Content", effect: "Media Review قبل از انتشار" });
    checks.push({ label: "روش پرداخت خارج رواج با هشدار کنترل شده", passed: record.paymentMode !== "outside_ravaj" || Boolean(record.warningEnabled), owner: "Trust", effect: "هشدار عمومی و محدودیت لینک خارجی" });
    checks.push({ label: "کامنت یا گزارش بحرانی باز ندارد", passed: !(related.comments ?? []).some((c) => c.riskLevel === "critical") && !(related.complaints ?? []).some((c) => c.riskLevel === "critical"), owner: "Support", effect: "Pause یا Escalate در صورت خطر" });
  }
  if (entity === "campaigns") {
    checks.push({ label: "قرارداد، شبا و Refund Policy کامل است", passed: Boolean(record.legalChecklist?.contractActive && record.legalChecklist?.shabaVerified && record.legalChecklist?.refundVisible), owner: "Finance/Trust", effect: "Guard فعال‌سازی پرداخت" });
    checks.push({ label: "Milestone و تسویه مرحله‌ای قابل ردگیری است", passed: (related.campaignMilestones ?? []).length > 0, owner: "Finance", effect: "Settlement Ledger و Evidence" });
    checks.push({ label: "پیام حساس به همراهان نیازمند Approval است", passed: (related.communicationCampaigns ?? []).every((c) => c.approvalRequired !== false), owner: "Growth/Super Admin", effect: "ApprovalRequest قبل از ارسال" });
  }
  if (["payments", "manualPayments", "refunds", "settlements", "reconciliationCases", "ledgerEntries"].includes(entity)) {
    checks.push({ label: "Ledger/سند مالی قابل رهگیری است", passed: Boolean(record.financialDocumentNumber || (related.ledgerEntries ?? []).length || entity === "ledgerEntries"), owner: "Finance", effect: "عدم اصلاح خام وضعیت مالی" });
    checks.push({ label: "مدرک یا رسید به پرونده وصل است", passed: (related.evidenceVault ?? []).length > 0 || !["manualPayments", "refunds"].includes(entity), owner: "Finance", effect: "Evidence Vault و Sensitive View Log" });
    const hasSensitiveDecision = decisions.some((decision) => /refund|settle|pay|delete|manual|credit/i.test(String(decision.decisionType ?? decision.actionType ?? "")));
    checks.push({ label: "تأیید دوم برای عملیات حساس ثبت‌شده", passed: !hasSensitiveDecision || (related.approvals ?? []).length > 0, owner: "Super Admin/Finance", effect: "ApprovalRequest پیش از اجرای عملیات حساس" });
  }
  if (["complaints", "comments", "messageThreads", "tickets", "evidenceVault", "riskFlags"].includes(entity)) {
    checks.push({ label: "Evidence/Report به پرونده وصل است", passed: (related.evidenceVault ?? []).length > 0 || (related.commentReports ?? []).length > 0 || entity === "evidenceVault", owner: "Support/Trust", effect: "داوری داخلی قابل اثبات" });
    const rawEdits = audit.filter((entry) => /update|edit/i.test(String(entry.actionType ?? "")));
    const protectedEdits = audit.filter((entry) => /redact|hide|remove/i.test(String(entry.actionType ?? "")));
    checks.push({ label: "ویرایش حساس با Redaction/Hide ثبت شده", passed: rawEdits.length === 0 || protectedEdits.length >= rawEdits.length, owner: "Trust", effect: "قبل/بعد و اعلان قابل مشاهده" });
    const sensitiveEntity = entity === "messageThreads" || entity === "evidenceVault";
    const appearsMasked = Boolean(record.maskedBody || record.maskedValue || record.redactedAt || record.hiddenAt);
    checks.push({ label: "نمایش داده حساس Mask یا Log شده", passed: !sensitiveEntity || appearsMasked || (related.sensitiveViewLogs ?? []).length > 0, owner: "Security", effect: "مشاهده کامل فقط همراه دلیل" });
  }
  if (entity === "users" || entity === "creators") {
    checks.push({ label: "اطلاعات حساس Mask شده", passed: Boolean(record.maskedPhone || record.maskedShaba || entity === "creators"), owner: "Security", effect: "Reveal فقط با دلیل" });
    const assisted = audit.filter((entry) => /assisted|on_behalf|register_support|profile/i.test(String(entry.actionType ?? "")));
    checks.push({ label: "عملیات نمایندگی‌شده Source/Consent دارد", passed: assisted.every((entry) => Boolean(entry.reason || entry.beforeValue || entry.afterValue)), owner: "Operations", effect: "AdminAssistedAction + Audit" });
  }
  return checks;
}

function buildTimeline(databaseEntity: EntityKind, id: string, related: Record<string, AnyRecord[]>) {
  const rows = [
    ...(related.reviewQueues ?? []).map((q) => ({ type: "queue", title: q.title, meta: `${q.queueType ?? "Queue"} · ${q.slaStatus ?? "SLA"}`, at: q.updatedAt ?? q.createdAt })),
    ...(related.adminDecisions ?? []).map((d) => ({ type: "decision", title: d.decisionType, meta: d.reasonCode ?? d.systemEffect ?? "AdminDecision", at: d.createdAt })),
    ...(related.auditLogs ?? []).map((a) => ({ type: "audit", title: a.actionType, meta: a.reason ?? a.targetId ?? "Audit", at: a.createdAt })),
    ...(related.evidenceVault ?? []).map((e) => ({ type: "evidence", title: e.title, meta: `${e.evidenceType ?? "Evidence"} · ${e.confidentiality ?? "normal"}`, at: e.updatedAt ?? e.createdAt })),
  ];
  return rows.length ? rows.slice(0, 12) : [{ type: "system", title: "پرونده با داده‌های مرتبط آماده شد", meta: `${databaseEntity}:${id}`, at: new Date().toISOString() }];
}

function buildActions(entity: EntityKind, record: AnyRecord) {
  const common = ["ثبت تصمیم", "درخواست مدرک", "ثبت یادداشت داخلی", "Escalate", "مشاهده Audit"];
  const map: Partial<Record<EntityKind, string[]>> = {
    products: ["تأیید محصول", "رد محصول", "درخواست اصلاح", "توقف موقت", "Rollback", "کنترل پرداخت خارج رواج"],
    campaigns: ["تأیید کمپین", "فعال‌سازی پرداخت", "توقف جذب", "ثبت تأخیر", "شروع Refund", "پیام به همراهان"],
    manualPayments: ["تأیید رسید", "رد رسید", "Flag مشکوک", "اتصال به کمپین", "درخواست مدرک"],
    refunds: ["تأیید کامل", "تأیید جزئی", "رد", "تبدیل به اعتبار", "ارسال به Approval"],
    settlements: ["تأیید", "توقف", "پرداخت", "Block", "Reverse", "درخواست تأیید دوم"],
    comments: ["Approve", "Hide", "Redact", "Remove", "Warn User", "Convert to Ticket"],
    complaints: ["درخواست مدرک", "درخواست پاسخ سازنده", "توقف محصول/کمپین", "تصمیم داوری", "Enforcement"],
    users: ["ثبت نیاز از طرف کاربر", "ساخت تیکت", "درخواست Refund", "ارسال پیام", "محدودسازی حساب"],
    creators: ["ثبت محصول از طرف سازنده", "آپلود قرارداد", "بررسی شبا", "تغییر سطح اعتماد", "توقف تسویه"],
  };
  return [...(map[entity] ?? []), ...common].slice(0, 10).map((title) => ({ title, permissionHint: `${String(entity)}.${title.replaceAll(" ", "_")}`, requiresReason: true, sensitive: ["refunds", "settlements", "manualPayments", "campaigns", "creators"].includes(entity) || String(record.riskLevel).includes("critical") }));
}

function buildDetailPayload(entity: EntityKind, id: string, record: AnyRecord, related: Record<string, AnyRecord[]>) {
  const relationCounts = Object.entries(related).filter(([key]) => !key.startsWith("__")).map(([key, rows]) => ({ key, count: rows.length })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
  const checks = buildGuardChecks(entity, record, related);
  return {
    title: "داده عملیاتی واقعی این Detail",
    subtitle: "این payload از داده‌های عملیاتی و رابطه‌های مرتبط ساخته می‌شود.",
    coverageScore: Math.min(98, 55 + relationCounts.length * 4 + checks.filter((c) => c.passed).length * 3),
    coreRows: buildCoreRows(record),
    relationCounts,
    checks,
    actions: buildActions(entity, record),
    timeline: buildTimeline(entity, id, related),
    evidence: related.evidenceVault ?? [],
    queue: related.reviewQueues ?? [],
    decisions: related.adminDecisions ?? [],
    audit: related.auditLogs ?? [],
    sensitive: {
      masked: [record.maskedPhone, record.maskedShaba, record.financialDocumentNumber, record.receiptEvidenceId].filter(Boolean),
      revealRequiresReason: ["creators", "users", "manualPayments", "evidenceVault", "messageThreads", "settlements"].includes(entity),
    },
  };
}

function relatedRecords(database: RavajTemplateDb, entity: EntityKind, id: string) {
  const record = findRecord(database, entity, id) ?? {};
  return semanticRelatedRecords(database, entity, id, record);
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
          where: { entity: "reviewQueues" },
          orderBy: { updatedAt: "desc" },
          take: 8,
          select: { recordId: true, data: true, status: true, riskLevel: true },
        })
      : Promise.resolve([]),
  ]);
  const counts = Object.fromEntries(operationalCounts.map((row) => [row.entity, Number(row.count)]));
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
    queue: counts.reviewQueues ?? 0,
    risk: counts.riskFlags ?? 0,
    finance: (counts.manualPayments ?? 0) + (counts.refunds ?? 0) + (counts.settlements ?? 0),
    complaints: counts.complaints ?? 0,
    queues,
    entityCounts: counts,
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
  related.auditLogs = audits.map((audit) => ({
    id: audit.id,
    actionType: audit.actionType,
    reason: audit.reason,
    actorEmail: audit.actorEmail,
    createdAt: audit.createdAt.toISOString(),
    hash: audit.hash,
    previousHash: audit.previousHash,
  }));
  return { record, related };
}

export async function GET(req: Request) {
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
      })).map((audit) => ({
        id: audit.id,
        actionType: audit.actionType,
        actorEmail: audit.actorEmail,
        reason: audit.reason,
        hash: audit.hash,
        previousHash: audit.previousHash,
        createdAt: audit.createdAt.toISOString(),
      })),
    };
    if (tail === "related") {
      return json({ request_id: crypto.randomUUID(), status: "ok", entity, id, related });
    }
    return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, data: record });
  }

  return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "آیتم پیدا نشد", entity, slug, id }, { status: 404 });
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }
  const writeLimit = await consumeRateLimit({ namespace: "admin-write", identifier: session.adminId, limit: 240, windowSeconds: 10 * 60 });
  if (!writeLimit.allowed) return rateLimitResponse(writeLimit.retryAfter);

  const parts = routeParts(req);
  const [slug, id] = parts;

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
    const sensitive = SENSITIVE_ADMIN_OPERATIONS[op];
    if (sensitive) {
      if (sensitive.permissionMode === "all" && !hasEveryPermission(session, sensitive.requiredPermissions)) {
        return forbidden({
          error: "برای ثبت این عملیات حساس، همه مجوزهای تخصصی لازم است.",
          required: sensitive.requiredPermissions,
          role: session.role,
        });
      }
      const approval = await createApprovalRequest({
        actionKind: "admin.operation",
        targetEntity: op === "updateUserProfile" || op === "adjustCredit" ? "users" : "payments",
        targetId: operationTarget(op, payload),
        actionType: `admin_operation_${op}`,
        payload: { op, payload },
        requiredPermissions: sensitive.requiredPermissions,
        permissionMode: sensitive.permissionMode,
        riskLevel: sensitive.riskLevel,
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
    const result = await runOperation(op, payload, {
      actorEmail: session.email,
      actorAdminId: session.adminId,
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

export async function PATCH(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }
  const writeLimit = await consumeRateLimit({ namespace: "admin-write", identifier: session.adminId, limit: 240, windowSeconds: 10 * 60 });
  if (!writeLimit.allowed) return rateLimitResponse(writeLimit.retryAfter);
  const [slug, id, tail, childId] = routeParts(req);
  const guard = checkSlugAccess(session, slug, "update");
  if (guard !== true) return forbidden(guard);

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
        const sensitive = SENSITIVE_ADMIN_OPERATIONS[op];
        if (!op || !sensitive) throw new Error("عملیات ادمین معتبر نیست.");
        const operationAllowed = sensitive.permissionMode === "all"
          ? hasEveryPermission(session, sensitive.requiredPermissions)
          : hasPermission(session, sensitive.requiredPermissions);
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
      return json({ status: "error", error_code: "APPROVAL_EXECUTION_FAILED", error: error instanceof Error ? error.message : "اجرای عملیات ناموفق بود." }, { status: 409 });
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
    const sensitiveFields = changedSensitiveFields(body, current, SENSITIVE_USER_UPDATE_FIELDS);
    if (sensitiveFields.length) {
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
        riskLevel: sensitiveFields.some((field) => ["phone", "email", "role", "userRole", "credit"].includes(field)) ? "critical" : "high",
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
    const sensitiveFields = changedSensitiveFields(body, current, SENSITIVE_PRODUCT_UPDATE_FIELDS);
    if (sensitiveFields.length) {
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
    if (sensitiveFields.length) {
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
    if (sensitiveFields.length) {
      const financial = sensitiveFields.some((field) => ["paymentEnabled", "bankAccountIban", "feePercent", "fundingModel", "refundPolicy", "targetAmount", "minPledge"].includes(field));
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

export async function DELETE(req: Request) {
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
  const targetId = id || String(body.url ?? body.publicUrl ?? "").trim().slice(0, 240);
  if (!slug || !targetId) {
    return json({ status: "error", error_code: "INVALID_DELETE_TARGET", error: "هدف حذف معتبر نیست." }, { status: 400 });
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
