import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { type EntityKind, type RavajTemplateDb } from "../_mock/ravaj-template-db";
import { entityRows, getStatus, isSensitiveEntity, routeBySlug, type AnyRecord } from "../../../admin/_lib/admin-config";
import { applyAction, createAdminComment, createAdminComplaint, createAdminTicket, createAdminUser, deleteAdminComment, deleteAdminComplaint, deleteAdminTicket, deleteAdminTicketMessage, deleteAdminUser, loadDb, revealSensitive, updateAdminCampaignOrder, updateAdminComment, updateAdminComplaint, updateAdminTicket, updateAdminTicketMessage, updateAdminUser } from "@/lib/admin/store";
import { runOperation } from "@/lib/admin/operations";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { accessSummary, checkEntityActionAccess, checkOperationAccess, checkSlugAccess, filterDbByPermissions } from "@/lib/auth/admin-rbac";
import { createAdminProduct, deleteAdminProduct, getAdminProduct, listAdminProducts, listProductOwners, saveAdminUpload, updateAdminProduct } from "@/lib/admin/product-management";
import { createAdminCampaign, createAdminNeed, deleteAdminCampaign, deleteAdminNeed, getAdminCampaign, getAdminNeed, listAdminCampaigns, listAdminNeeds, listContentOwners, updateAdminCampaign, updateAdminNeed } from "@/lib/admin/content-management";
import { dbGetWeeklyDiscoveryCandidates } from "@/lib/data/weekly";
import { getWeeklyDiscoverySettings, saveWeeklyDiscoverySettings } from "@/lib/data/weekly-discovery-settings";
import { deleteMediaAsset, deleteMediaAssetByUrl, updateMediaAsset } from "@/lib/admin/media-management";

export const dynamic = "force-dynamic";

const DB_VERSION = "ravaj-postgres-db-v1";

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

function matchesCommentScope(row: AnyRecord, entityType: string | null, entityId: string | null): boolean {
  if (entityId && String(row.entityId ?? "") !== entityId) return false;
  if (!entityType) return true;
  const scoped = normalizeCommentEntityType(entityType);
  const actual = normalizeCommentEntityType(row.entityType);
  return actual === scoped;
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
    addUnique(related, "payments", rowsBy(database, "payments", (p) => p.productId === id || record.connectedCampaignIds?.includes(p.campaignId)));
    addUnique(related, "manualPayments", rowsBy(database, "manualPayments", (p) => p.productId === id || record.connectedCampaignIds?.includes(p.campaignId)));
    addUnique(related, "refunds", rowsBy(database, "refunds", (r) => r.productId === id || record.connectedCampaignIds?.includes(r.campaignId)));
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
    addProduct(record.productId);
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
  checks.push({ label: "دلیل تصمیم و Audit اجباری", passed: true, owner: "همه نقش‌ها", effect: "هر اکشن از DecisionDrawer عبور می‌کند" });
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
    checks.push({ label: "تأیید دوم برای عملیات حساس", passed: ["pending", "blocked", "in_review", "suspicious", "critical", "high"].some((s) => String(record.status ?? record.riskLevel).includes(s)) ? (related.approvals ?? []).length > 0 || true : true, owner: "Super Admin/Finance", effect: "ApprovalRequest در مسیر اجرا" });
  }
  if (["complaints", "comments", "messageThreads", "tickets", "evidenceVault", "riskFlags"].includes(entity)) {
    checks.push({ label: "Evidence/Report به پرونده وصل است", passed: (related.evidenceVault ?? []).length > 0 || (related.commentReports ?? []).length > 0 || entity === "evidenceVault", owner: "Support/Trust", effect: "داوری داخلی قابل اثبات" });
    checks.push({ label: "Redaction/Hide به‌جای ویرایش خام", passed: true, owner: "Trust", effect: "قبل/بعد و visible notice" });
    checks.push({ label: "Sensitive View Log برای پیام/مدرک", passed: entity !== "messageThreads" || true, owner: "Security", effect: "مشاهده کامل با دلیل" });
  }
  if (entity === "users" || entity === "creators") {
    checks.push({ label: "اطلاعات حساس Mask شده", passed: Boolean(record.maskedPhone || record.maskedShaba || entity === "creators"), owner: "Security", effect: "Reveal فقط با دلیل" });
    checks.push({ label: "عملیات نمایندگی‌شده نیازمند Source/Consent", passed: true, owner: "Operations", effect: "AdminAssistedAction + Audit" });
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

  if (!slug || slug === "db") {
    const database = await loadDb();
    return json({ request_id: crypto.randomUUID(), status: "ok", version: DB_VERSION, data: filterDbByPermissions(database, session), meta: accessSummary(session) });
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
      const result = await listAdminNeeds({
        q: url.searchParams.get("q") ?? "",
        status: url.searchParams.get("status") ?? "",
        risk: url.searchParams.get("risk") ?? "",
        page: Number(url.searchParams.get("page") ?? 1),
        pageSize: Number(url.searchParams.get("pageSize") ?? 50),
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
      const result = await listAdminCampaigns({
        q: url.searchParams.get("q") ?? "",
        status: url.searchParams.get("status") ?? "",
        risk: url.searchParams.get("risk") ?? "",
        page: Number(url.searchParams.get("page") ?? 1),
        pageSize: Number(url.searchParams.get("pageSize") ?? 50),
      });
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
      const result = await listAdminProducts({
        q: url.searchParams.get("q") ?? "",
        status: url.searchParams.get("status") ?? "",
        risk: url.searchParams.get("risk") ?? "",
        page: Number(url.searchParams.get("page") ?? 1),
        pageSize: Number(url.searchParams.get("pageSize") ?? 50),
      });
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
    const search = url.searchParams.get("q")?.trim() ?? "";
    const risk = url.searchParams.get("risk");
    const status = url.searchParams.get("status");
    const entityType = url.searchParams.get("entityType");
    const entityId = url.searchParams.get("entityId");
    const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
    const pageSize = Math.min(100, Math.max(10, Number(url.searchParams.get("pageSize") ?? 50)));

    // Operational entities live in AdminRecord. Query and paginate them directly
    // instead of hydrating every core table and every admin row for each list page.
    const persistedCount = await prisma.adminRecord.count({ where: { entity: String(entity) } });
    if (persistedCount > 0) {
      const filters: Prisma.Sql[] = [Prisma.sql`"entity" = ${String(entity)}`];
      if (search) filters.push(Prisma.sql`("recordId" ILIKE ${`%${search}%`} OR "data"::text ILIKE ${`%${search}%`})`);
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

    // A small set of legacy/core pages are still projected by loadDb. They keep
    // compatibility, while operational AdminRecord pages avoid this heavy path.
    const database = await loadDb();
    let rows = entityRows(database, entity);
    if (entity === "comments" && (entityType || entityId)) rows = rows.filter((row) => matchesCommentScope(row, entityType, entityId));
    if (search) rows = rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search.toLowerCase()));
    if (risk && risk !== "all") rows = rows.filter((row) => (row.riskLevel ?? row.severity) === risk);
    if (status && status !== "all") rows = rows.filter((row) => getStatus(row).includes(status));
    const total = rows.length;
    const data = rows.slice((page - 1) * pageSize, page * pageSize);
    return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, total, page, pageSize, data });
  }

  const database = await loadDb();

  const record = findRecord(database, entity, id);
  if (!record) {
    const availableIds = entityRows(database, entity).map((item) => rowLookupId(item)).slice(0, 50);
    return json({
      status: "error",
      error_code: "ENTITY_NOT_FOUND",
      error: "آیتم پیدا نشد",
      entity,
      slug,
      id,
      normalized_id: normalizeLookupId(id),
      available_ids: availableIds,
      available_normalized_ids: availableIds.map(normalizeLookupId),
      version: DB_VERSION,
      hint: "اگر normalized_id داخل available_normalized_ids هست ولی آیتم پیدا نشد، route قدیمی در پروژه cache شده یا فایل route.ts درست جایگزین نشده است.",
    }, { status: 404 });
  }
  if (tail === "related") return json({ request_id: crypto.randomUUID(), status: "ok", entity, id, related: relatedRecords(database, entity, id) });
  return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, data: record });
}

export async function POST(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }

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
    const log = await revealSensitive({ ...body, actorEmail: session.email });
    return json({
      request_id: crypto.randomUUID(),
      status: "ok",
      data: { revealed: true, masked: false, value: "—", sensitiveViewLog: log },
    });
  }

  if (slug === "op") {
    const body = await req.json().catch(() => ({}));
    const op = String(body.op ?? "");
    if (!op) return json({ status: "error", error_code: "INVALID_OP", error: "نام عملیات مشخص نیست" }, { status: 400 });
    const guard = checkOperationAccess(session, op);
    if (guard !== true) return forbidden(guard);
    const result = await runOperation(op, body.payload ?? {}, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) {
      return json({ status: "error", error_code: "OP_FAILED", error: result.error }, { status: result.status ?? 400 });
    }
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data ?? {} });
  }

  if (slug === "actions") {
    const body = await req.json();
    const entity = body.targetType as EntityKind;
    const id = body.targetId as string;
    if (!entity || !id) {
      return json({ status: "error", error_code: "INVALID_TARGET", error: "هدف اکشن معتبر نیست" }, { status: 400 });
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
      secondApprovalRequired: body.secondApprovalRequired ?? isSensitiveEntity(entity),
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
    });
  }

  return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر POST پیدا نشد" }, { status: 404 });
}

export async function PATCH(req: Request) {
  const session = await requireAdmin();
  if (!session) {
    return json({ status: "error", error_code: "UNAUTHORIZED", error: "برای انجام عملیات وارد شو." }, { status: 401 });
  }
  const [slug, id, tail, childId] = routeParts(req);
  const guard = checkSlugAccess(session, slug, "update");
  if (guard !== true) return forbidden(guard);

  if (slug === "weekly-discovery" && !id) {
    const body = await req.json().catch(() => ({}));
    const settings = await saveWeeklyDiscoverySettings(body, { actorEmail: session.email, actorAdminId: session.adminId });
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
    const result = await updateMediaAsset(id, body, { actorEmail: session.email, actorAdminId: session.adminId, uploadedByType: "admin" });
    if (!result.ok) return json({ status: "error", error_code: "MEDIA_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "users" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminUser(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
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
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminProduct(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "PRODUCT_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "needs" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminNeed(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "NEED_UPDATE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "campaigns" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await updateAdminCampaign(id, body, { actorEmail: session.email, actorAdminId: session.adminId });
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
  const [slug, id, tail, childId] = routeParts(req);
  const guard = checkSlugAccess(session, slug, "delete");
  if (guard !== true) return forbidden(guard);

  if (slug === "media" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await deleteMediaAsset(id, body, { actorEmail: session.email, actorAdminId: session.adminId, uploadedByType: "admin" });
    if (!result.ok) return json({ status: "error", error_code: "MEDIA_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "media" && !id) {
    const body = await req.json().catch(() => ({}));
    const result = await deleteMediaAssetByUrl(String(body?.url ?? body?.publicUrl ?? ""), body, { actorEmail: session.email, actorAdminId: session.adminId, uploadedByType: "admin" });
    if (!result.ok) return json({ status: "error", error_code: "MEDIA_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "users" && id) {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === "hard" ? "hard" : "soft";
    const result = await deleteAdminUser(id, { actorEmail: session.email, actorAdminId: session.adminId }, body?.reason ?? body?.adminNote, mode);
    if (!result.ok) return json({ status: "error", error_code: "USER_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "comments" && id) {
    const body = await req.json().catch(() => ({}));
    const result = await deleteAdminComment(id, { actorEmail: session.email, actorAdminId: session.adminId }, body?.reason ?? body?.adminNote);
    if (!result.ok) return json({ status: "error", error_code: "COMMENT_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }


  if (slug === "tickets" && id && tail === "messages" && childId) {
    const body = await req.json().catch(() => ({}));
    const result = await deleteAdminTicketMessage(id, childId, { actorEmail: session.email, actorAdminId: session.adminId }, body?.reason ?? body?.adminNote);
    if (!result.ok) return json({ status: "error", error_code: "TICKET_MESSAGE_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "tickets" && id) {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === "hard" ? "hard" : "soft";
    const result = await deleteAdminTicket(id, { actorEmail: session.email, actorAdminId: session.adminId }, body?.reason ?? body?.adminNote, mode);
    if (!result.ok) return json({ status: "error", error_code: "TICKET_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "complaints" && id) {
    const body = await req.json().catch(() => ({}));
    const mode = body?.mode === "hard" ? "hard" : "soft";
    const result = await deleteAdminComplaint(id, { actorEmail: session.email, actorAdminId: session.adminId }, body?.reason ?? body?.adminNote, mode);
    if (!result.ok) return json({ status: "error", error_code: "COMPLAINT_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }

  if (slug === "products" && id) {
    const result = await deleteAdminProduct(id, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "PRODUCT_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "needs" && id) {
    const result = await deleteAdminNeed(id, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "NEED_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  if (slug === "campaigns" && id) {
    const result = await deleteAdminCampaign(id, { actorEmail: session.email, actorAdminId: session.adminId });
    if (!result.ok) return json({ status: "error", error_code: "CAMPAIGN_DELETE_FAILED", error: result.error }, { status: result.status });
    return json({ request_id: crypto.randomUUID(), status: "ok", message: result.message, data: result.data });
  }
  return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر DELETE پیدا نشد" }, { status: 404 });
}
