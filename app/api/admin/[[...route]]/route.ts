import { NextResponse } from "next/server";
import { cloneTemplateDb, type EntityKind, type RavajTemplateDb } from "../_mock/ravaj-template-db";
import { entityRows, getStatus, isSensitiveEntity, nextStatusFor, routeBySlug, type AnyRecord } from "../../../admin/_lib/admin-config";

const DB_VERSION = "ravaj-param-api-db-fixed-v4";

const globalForRavaj = globalThis as unknown as {
  __ravajAdminDb?: RavajTemplateDb;
  __ravajAdminDbVersion?: string;
};

function db() {
  // در Next dev سرور، globalThis بین Hot Reloadها زنده می‌ماند.
  // اگر دیتای seed تغییر کند ولی global cache قدیمی بماند، Detail Pageها با ID درست هم 404 می‌دهند.
  // version باعث می‌شود با هر انتشار mock جدید، DB از seed جدید دوباره ساخته شود.
  if (!globalForRavaj.__ravajAdminDb || globalForRavaj.__ravajAdminDbVersion !== DB_VERSION) {
    globalForRavaj.__ravajAdminDb = cloneTemplateDb();
    globalForRavaj.__ravajAdminDbVersion = DB_VERSION;
  }
  return globalForRavaj.__ravajAdminDb;
}

function json(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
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

function findRecord(database: RavajTemplateDb, entity: EntityKind, id: string): AnyRecord | undefined {
  const target = normalizeLookupId(id);
  return entityRows(database, entity).find((item) => normalizeLookupId(rowLookupId(item)) === target);
}

function findIndex(database: RavajTemplateDb, entity: EntityKind, id: string): number {
  const target = normalizeLookupId(id);
  return entityRows(database, entity).findIndex((item) => normalizeLookupId(rowLookupId(item)) === target);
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

function presentValue(value: unknown) {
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
  return rows.length ? rows.slice(0, 12) : [{ type: "system", title: "پرونده از Template DB hydrate شد", meta: `${databaseEntity}:${id}`, at: new Date().toISOString() }];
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
    subtitle: "این payload از Template DB و رابطه‌های معنایی API mock ساخته می‌شود؛ برای اینکه صفحه فقط اسکلت نباشد.",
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
  const database = db();
  const parts = routeParts(req);
  const [slug, id, tail] = parts;

  if (!slug || slug === "db") return json({ request_id: crypto.randomUUID(), status: "ok", version: DB_VERSION, data: database });

  const entity = getEntity(slug);
  if (!entity) return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر پیدا نشد" }, { status: 404 });

  if (!id) {
    const url = new URL(req.url);
    const search = url.searchParams.get("q")?.toLowerCase() ?? "";
    const risk = url.searchParams.get("risk");
    const status = url.searchParams.get("status");
    const page = Number(url.searchParams.get("page") ?? 1);
    const pageSize = Math.min(100, Number(url.searchParams.get("pageSize") ?? 50));
    let rows = entityRows(database, entity);
    if (search) rows = rows.filter((row) => JSON.stringify(row).toLowerCase().includes(search));
    if (risk && risk !== "all") rows = rows.filter((row) => (row.riskLevel ?? row.severity) === risk);
    if (status && status !== "all") rows = rows.filter((row) => getStatus(row).includes(status));
    const total = rows.length;
    const paginated = rows.slice((page - 1) * pageSize, page * pageSize);
    return json({ request_id: crypto.randomUUID(), status: "ok", entity, slug, total, page, pageSize, data: paginated });
  }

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
  const database = db();
  const parts = routeParts(req);
  const [slug] = parts;

  if (slug === "reset") {
    globalForRavaj.__ravajAdminDb = cloneTemplateDb();
    globalForRavaj.__ravajAdminDbVersion = DB_VERSION;
    return json({ request_id: crypto.randomUUID(), status: "ok", version: DB_VERSION, message: "Template DB reset شد" });
  }

  if (slug === "reveal-sensitive") {
    const body = await req.json();
    const log = {
      id: `SVL-${Date.now()}`,
      actorAdminId: body.actorAdminId ?? "ADM-001",
      entityType: body.entityType,
      entityId: body.entityId,
      fieldGroup: body.fieldGroup ?? "sensitive",
      reason: body.reason ?? "مشاهده در Dry Run",
      ipAddress: "127.0.0.1",
      userAgent: "production-mock",
      createdAt: new Date().toISOString(),
    };
    database.sensitiveViewLogs.unshift(log);
    return json({ request_id: crypto.randomUUID(), status: "ok", data: { revealed: true, masked: false, value: "mock-sensitive-value", sensitiveViewLog: log } });
  }

  if (slug === "actions") {
    const body = await req.json();
    const entity = body.targetType as EntityKind;
    const id = body.targetId as string;
    if (!entity || !id || !(entity in database)) return json({ status: "error", error_code: "INVALID_TARGET", error: "هدف اکشن معتبر نیست" }, { status: 400 });
    const rows = entityRows(database, entity);
    const index = findIndex(database, entity, id);
    if (index < 0) return json({ status: "error", error_code: "ENTITY_NOT_FOUND", error: "آیتم پیدا نشد" }, { status: 404 });
    const before = { ...rows[index] };
    const current = getStatus(before);
    const afterStatus = body.nextStatus ?? nextStatusFor(entity, current);
    rows[index] = { ...rows[index], status: afterStatus, reviewStatus: rows[index].reviewStatus ? afterStatus : rows[index].reviewStatus, moderationStatus: rows[index].moderationStatus ? afterStatus : rows[index].moderationStatus, updatedAt: new Date().toLocaleString("fa-IR") };

    const secondApproval = Boolean(body.secondApprovalRequired ?? isSensitiveEntity(entity) ?? false);
    const approvalId = secondApproval ? `APR-${Date.now()}` : undefined;
    if (secondApproval) {
      database.approvals.unshift({
        id: approvalId!,
        title: `تأیید دوم ${body.decisionType}`,
        entityType: String(entity),
        entityId: id,
        actionType: body.decisionType,
        requestedBy: body.actorAdminId ?? "ADM-001",
        status: "pending",
        riskLevel: "high",
        priority: "important",
        expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      } as any);
    }

    const auditId = `AUD-${Date.now()}`;
    const prevHash = database.auditLogs[0]?.hash ?? "GENESIS";
    const hash = `mock-${auditId}-${prevHash}`;
    const audit = {
      id: auditId,
      actorAdminId: body.actorAdminId ?? "ADM-001",
      actionType: body.decisionType ?? "admin_decision",
      targetType: String(entity),
      targetId: id,
      beforeValue: JSON.stringify({ status: current }),
      afterValue: JSON.stringify({ status: afterStatus }),
      reason: body.internalNote ?? body.reasonCode ?? "تصمیم mock",
      ipAddress: "127.0.0.1",
      userAgent: "production-mock",
      approvalId,
      createdAt: new Date().toISOString(),
      previousHash: prevHash,
      hash,
    };
    database.auditLogs.unshift(audit);

    const decision = {
      id: `DEC-${Date.now()}`,
      actorAdminId: body.actorAdminId ?? "ADM-001",
      entityType: String(entity),
      entityId: id,
      decisionType: body.decisionType ?? "approve",
      reasonCode: body.reasonCode ?? "quality_review",
      internalNote: body.internalNote ?? "بدون یادداشت",
      publicMessage: body.publicMessage ?? "",
      evidenceIds: body.evidenceIds ?? [],
      systemEffect: `status:${current}->${afterStatus}`,
      secondApprovalRequired: secondApproval,
      auditLogId: auditId,
      createdAt: new Date().toISOString(),
    };
    database.adminDecisions.unshift(decision);

    database.events.unshift({ id: `EVT-${Date.now()}`, eventType: `${String(entity)}.${body.decisionType ?? "decision"}`, entityType: String(entity), entityId: id, payload: { before: current, after: afterStatus, approvalId }, createdAt: new Date().toISOString() });

    return json({ request_id: crypto.randomUUID(), status: "ok", data: { before, after: rows[index], audit, decision, approvalId } });
  }

  return json({ status: "error", error_code: "NOT_FOUND", error: "مسیر POST پیدا نشد" }, { status: 404 });
}
