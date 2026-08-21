export type RiskLevel = "low" | "medium" | "high" | "critical";
export type Priority = "normal" | "important" | "urgent" | "critical";
export type QueueStatus = "open" | "assigned" | "in_review" | "waiting_user" | "waiting_creator" | "escalated" | "resolved" | "closed";
export type AdminRole =
  | "Super Admin"
  | "ادمین محتوا"
  | "ادمین کمپین"
  | "ادمین مالی"
  | "ادمین احراز و اعتماد"
  | "ادمین پشتیبانی"
  | "ادمین رشد و لانچ"
  | "تحلیل‌گر"
  | "ممیز/Auditor";

export type BaseEntity = {
  id: string;
  title?: string;
  name?: string;
  status: string;
  riskLevel?: RiskLevel;
  priority?: Priority;
  ownerId?: string;
  ownerName?: string;
  assignedAdminId?: string;
  assignedTeam?: string;
  createdAt: string;
  updatedAt: string;
  tags?: string[];
  summary?: string;
};

export type AdminUser = { id: string; name: string; role: AdminRole; email: string; avatar?: string; permissions: string[]; twoFactorEnabled: boolean; status: string };
export type RoleRecord = { role: AdminRole; description: string; permissions: string[]; sensitiveScopes: string[]; maxFinancialAction?: number };
export type UserRecord = BaseEntity & { name: string; phone: string; email: string; joinedAt: string; lastLoginAt: string; city: string; credit: number; maskedPhone: string; restrictions: string[]; badges: string[]; stats: Record<string, number> };
export type CreatorRecord = BaseEntity & { brandName: string; legalType: string; trustLevel: string; verificationStatus: string; contractStatus: string; shabaStatus: string; maskedShaba: string; revenue: number; settlementHold: number; limits: Record<string, number>; documents: string[] };
export type OrganizationRecord = BaseEntity & { displayName: string; slug: string; organizationType: string; verificationStatus: string; websiteUrl?: string; legalName?: string; industry?: string; city?: string; memberCount: number; createdByUserId?: string; ownerName?: string; ownerEmail?: string; payoutStatus?: string; maskedIban?: string };
export type ProductRecord = BaseEntity & { title: string; creatorId: string; category: string; shortDescription: string; priceType: string; priceMin?: number; priceMax?: number; paymentMode: string; externalContactType?: string; warningEnabled?: boolean; availabilityStatus: string; mediaIds: string[]; stats: Record<string, number>; connectedNeedIds: string[]; connectedIdeaIds: string[]; connectedCampaignIds: string[]; publicPreviewPath: string; checklist: Record<string, boolean> };
export type ProductVersionRecord = { id: string; productId: string; versionNumber: number; status: string; snapshot: Record<string, unknown>; createdByType: string; createdAt: string; publishedAt?: string };
export type ProductEditRequestRecord = BaseEntity & { productId: string; currentVersionId: string; proposedVersionId: string; changedFields: string[]; publicImpact: string; diff: Array<{ field: string; before: string; after: string; risk: RiskLevel }> };
export type MediaAssetRecord = BaseEntity & { ownerType: string; ownerId: string; assetType: string; usageContext: string; url: string; reviewStatus: string; ownershipStatus: string; publicVisibility: string; sortOrder: number; rejectionReason?: string; reviewedBy?: string };
export type NeedRecord = BaseEntity & { title: string; authorUserId: string; category: string; visibility: string; mergedIntoId?: string; signals: Record<string, number>; connectedProductIds: string[]; connectedIdeaIds: string[] };
export type IdeaRecord = BaseEntity & { title: string; creatorId: string; stage: string; problem: string; solution: string; demoMediaIds: string[]; milestones: string[]; readinessScore: number; connectedNeedIds: string[] };
export type CampaignRecord = BaseEntity & { title: string; creatorId: string; productId?: string; ideaId?: string; targetAmount: number; currentAmount: number; capacity: number; supporterCount: number; feePercent: number; refundPolicy: string; legalChecklist: Record<string, boolean>; paymentActive: boolean; deliveryDate: string; milestoneIds: string[]; rewardIds: string[] };
export type CampaignRewardRecord = { id: string; campaignId: string; title: string; amount: number; capacity: number; claimed: number; deliveryStatus: string };
export type MilestoneRecord = { id: string; campaignId: string; title: string; percent: number; status: string; evidenceIds: string[]; settlementId?: string };
export type SupporterRecord = { id: string; userId: string; campaignId: string; rewardId: string; paymentId: string; deliveryStatus: string; ticketIds: string[] };
export type PaymentRecord = BaseEntity & { userId: string; campaignId?: string; needId?: string; amount: number; method: string; gatewayRef?: string; reconciliationStatus: string; financialDocumentNumber: string; effect: string };
export type ManualPaymentRecord = PaymentRecord & { receiptEvidenceId: string; trackingNumber: string; destinationAccount: string; financeReviewerId?: string; sourceChannel: string };
export type RefundRecord = BaseEntity & { paymentId: string; userId: string; campaignId?: string; amount: number; refundType: string; reasonCode: string; rewardConsumed: boolean; method: string; ledgerEntryIds: string[] };
export type SettlementRecord = BaseEntity & { creatorId: string; campaignId: string; milestoneId?: string; amount: number; shabaMasked: string; contractStatus: string; holdReason?: string; ledgerEntryIds: string[]; batchId?: string };
export type TicketRecord = BaseEntity & { audienceType: string; audienceId: string; ticketType: string; subject: string; body: string; relatedEntityType?: string; relatedEntityId?: string; needsResponse: boolean; dueAt: string; channels: string[]; internalNote?: string };
export type ComplaintRecord = BaseEntity & { complainantUserId: string; againstType: string; againstId: string; complaintType: string; evidenceIds: string[]; decision?: string; enforcementIds: string[] };
export type CommentRecord = BaseEntity & { entityType: string; entityId: string; authorUserId: string; body: string; originalBody: string; reportCount: number; moderationStatus: string; visibleNotice?: string };
export type CommentReportRecord = BaseEntity & { commentId: string; reporterId: string; reasonType: string; details: string; evidenceId?: string; decisionId?: string };
export type SignalRecord = BaseEntity & { userId: string; entityType: string; entityId: string; signalType: string; source: string; scoreEffect: number; invalidatedReason?: string };
export type MessageThreadRecord = BaseEntity & { participants: string[]; entityType?: string; entityId?: string; lockedReason?: string; lastMessage: string; hasExternalPaymentRisk: boolean };
export type CommunicationCampaignRecord = BaseEntity & { channelSet: string[]; segment: string; templateId: string; scheduledAt?: string; stats: Record<string, number>; approvalRequired: boolean };
export type MessageTemplateRecord = { id: string; title: string; channel: string; variables: string[]; body: string; useCase: string; status: string };
export type BadgeRecord = BaseEntity & { badgeType: string; receiverType: string; receiverId: string; publicVisibility: boolean; startsAt: string; expiresAt?: string; requiresSecondApproval: boolean; explanation: string; evidenceIds: string[] };
export type TagRecord = BaseEntity & { tagType: string; colorToken: string; contradictoryWith: string[]; displayPriority: number; startsAt?: string; endsAt?: string; reason: string };
export type BannerRecord = BaseEntity & { placement: string; cta: string; link: string; segment: string; startsAt: string; endsAt: string; stats: Record<string, number>; requiresSecondApproval: boolean };
export type TodayItemRecord = BaseEntity & { entityType: string; entityId: string; displayOrder: number; label: string; startsAt: string; endsAt: string; reason: string; stats: Record<string, number> };
export type PromotionRecord = BaseEntity & { code: string; promotionType: string; value: number; capacity: number; used: number; appliesTo: string[]; startsAt: string; endsAt: string };
export type EvidenceRecord = BaseEntity & { entityType: string; entityId: string; evidenceType: string; fileUrl: string; visibility: string; confidentiality: string; uploadedByType: string; uploadedById: string; reviewStatus: string; expiresAt?: string };
export type RiskFlagRecord = BaseEntity & { entityType: string; entityId: string; riskType: string; severity: RiskLevel; source: string; resolvedBy?: string; resolvedAt?: string };
export type EntityConnectionRecord = { id: string; sourceType: string; sourceId: string; targetType: string; targetId: string; connectionType: string; reason: string; createdBy: string; createdAt: string };
export type ReviewQueueItemRecord = BaseEntity & { queueType: string; entityType: string; entityId: string; lockedBy?: string; lockedUntil?: string; dueAt: string; slaStatus: string; lastActionAt: string };
export type AdminDecisionRecord = { id: string; actorAdminId: string; entityType: string; entityId: string; decisionType: string; reasonCode: string; internalNote: string; publicMessage?: string; evidenceIds: string[]; systemEffect: string; secondApprovalRequired: boolean; auditLogId: string; createdAt: string };
export type AuditLogRecord = { id: string; actorAdminId: string; actionType: string; targetType: string; targetId: string; beforeValue?: string; afterValue?: string; reason: string; ipAddress: string; userAgent: string; approvalId?: string; createdAt: string; hash?: string; previousHash?: string };
export type SensitiveViewLogRecord = { id: string; actorAdminId: string; entityType: string; entityId: string; fieldGroup: string; reason: string; ipAddress: string; userAgent: string; createdAt: string };
export type ApprovalRequestRecord = BaseEntity & { entityType: string; entityId: string; actionType: string; requestedBy: string; approverId?: string; expiresAt: string };
export type LedgerEntryRecord = { id: string; paymentId?: string; refundId?: string; settlementId?: string; campaignId?: string; creatorId?: string; entryType: string; amount: number; status: string; referenceCode: string; createdAt: string };
export type ReconciliationCaseRecord = BaseEntity & { paymentId: string; gatewayRef: string; gatewayAmount: number; internalAmount: number; reconciliationStatus: string; assignedAdminId: string };
export type SavedViewRecord = { id: string; title: string; entityType: string; filters: Record<string, string>; ownerRole: AdminRole; isDefault?: boolean };
export type SystemSettingRecord = { id: string; key: string; value: string; scope: string; sensitive: boolean; requiresSecondApproval: boolean; version: number; updatedAt: string };
export type FeatureFlagRecord = { id: string; key: string; enabled: boolean; description: string; ownerTeam: string };
export type EventRecord = { id: string; eventType: string; entityType: string; entityId: string; payload: Record<string, unknown>; createdAt: string };
export type ReportDefinitionRecord = { id: string; title: string; entityType: string; columns: string[]; filters: string[]; schedule?: string; exportFormats: string[] };
export type IncidentRecord = BaseEntity & { severity: string; ownerTeam: string; immediateAction: string; status: string };
export type StateMachineRecord = { id: string; entityType: string; from: string; to: string; trigger: string; guard: string; sideEffect: string; permission: string };

export type RavajTemplateDb = {
  admins: AdminUser[];
  roles: RoleRecord[];
  users: UserRecord[];
  creators: CreatorRecord[]; // legacy compatibility only; not an admin-facing identity
  organizations: OrganizationRecord[];
  products: ProductRecord[];
  productVersions: ProductVersionRecord[];
  productEditRequests: ProductEditRequestRecord[];
  mediaAssets: MediaAssetRecord[];
  needs: NeedRecord[];
  ideas: IdeaRecord[];
  campaigns: CampaignRecord[];
  campaignRewards: CampaignRewardRecord[];
  campaignMilestones: MilestoneRecord[];
  supporters: SupporterRecord[];
  payments: PaymentRecord[];
  manualPayments: ManualPaymentRecord[];
  refunds: RefundRecord[];
  settlements: SettlementRecord[];
  tickets: TicketRecord[];
  complaints: ComplaintRecord[];
  comments: CommentRecord[];
  commentReports: CommentReportRecord[];
  signals: SignalRecord[];
  messageThreads: MessageThreadRecord[];
  communicationCampaigns: CommunicationCampaignRecord[];
  messageTemplates: MessageTemplateRecord[];
  badges: BadgeRecord[];
  tags: TagRecord[];
  banners: BannerRecord[];
  todayItems: TodayItemRecord[];
  promotions: PromotionRecord[];
  evidenceVault: EvidenceRecord[];
  riskFlags: RiskFlagRecord[];
  entityConnections: EntityConnectionRecord[];
  reviewQueues: ReviewQueueItemRecord[];
  adminDecisions: AdminDecisionRecord[];
  auditLogs: AuditLogRecord[];
  sensitiveViewLogs: SensitiveViewLogRecord[];
  approvals: ApprovalRequestRecord[];
  ledgerEntries: LedgerEntryRecord[];
  reconciliationCases: ReconciliationCaseRecord[];
  savedViews: SavedViewRecord[];
  systemSettings: SystemSettingRecord[];
  featureFlags: FeatureFlagRecord[];
  events: EventRecord[];
  reports: ReportDefinitionRecord[];
  incidents: IncidentRecord[];
  stateMachines: StateMachineRecord[];
};

export type EntityKind = keyof RavajTemplateDb;

const now = "۱۴۰۵/۰۳/۲۸ ۱۰:۳۰";
const tomorrow = "۱۴۰۵/۰۳/۲۹ ۱۶:۰۰";

export const permissions = [
  "users.view", "users.edit", "users.suspend", "users.view_as", "users.assisted_action", "users.credentials_reset", "users.password.manual",
  "organizations.view", "organizations.verify", "organizations.manage_payout", "organizations.restrict",
  "products.view", "products.create_on_behalf", "products.approve", "products.reject", "products.pause", "products.manage_tags", "products.rollback", "products.edit_review",
  "product_media.view", "product_media.approve", "product_media.reject", "product_media.set_cover", "product_media.hide",
  "comments.view", "comments.hide", "comments.remove", "comments.redact", "comments.suspend_user",
  "signals.view", "signals.invalidate", "messages.view_sensitive", "messages.redact", "messages.lock_thread",
  "needs.view", "needs.approve", "needs.merge", "ideas.view", "ideas.approve", "ideas.convert_campaign",
  "campaigns.view", "campaigns.approve", "campaigns.activate_payment", "campaigns.pause", "campaigns.manage_status",
  "payments.view", "payments.manual_create", "payments.verify", "payments.flag", "payments.refund", "refunds.update",
  "settlements.view", "settlements.approve", "settlements.pause", "settlements.pay", "settlements.reverse",
  "tickets.manage", "complaints.view", "complaints.manage", "complaints.decide", "evidence.view", "evidence.upload",
  "communications.send_single", "communications.send_bulk", "communications.approve_campaign",
  "badges.grant", "badges.revoke", "trust_badges.manage", "trust.flag", "risk.manage",
  "reports.view", "reports.financial", "reports.export", "audit.view", "audit.view_sensitive", "roles.manage", "settings.manage",
  "growth.manage", "banners.manage", "promotions.manage", "queues.view", "queues.assign", "queues.lock",
];

export const ravajTemplateDb: RavajTemplateDb = {
  admins: [
    { id: "ADM-001", name: "مهتاب رضایی", role: "Super Admin", email: "mahtab@ravaj.local", permissions: ["*"], twoFactorEnabled: true, status: "active" },
    { id: "ADM-002", name: "آرمان مالی", role: "ادمین مالی", email: "finance@ravaj.local", permissions: ["payments.*", "refunds.update", "settlements.*", "reports.financial", "audit.view"], twoFactorEnabled: true, status: "active" },
    { id: "ADM-003", name: "سارا محتوا", role: "ادمین محتوا", email: "content@ravaj.local", permissions: ["products.*", "product_media.*", "comments.*", "needs.*", "ideas.*"], twoFactorEnabled: false, status: "active" },
    { id: "ADM-004", name: "نیما پشتیبانی", role: "ادمین پشتیبانی", email: "support@ravaj.local", permissions: ["tickets.manage", "complaints.manage", "communications.send_single", "comments.hide", "comments.redact"], twoFactorEnabled: true, status: "active" },
    { id: "ADM-005", name: "رها رشد", role: "ادمین رشد و لانچ", email: "growth@ravaj.local", permissions: ["growth.manage", "banners.manage", "promotions.manage", "communications.send_bulk"], twoFactorEnabled: false, status: "active" },
  ],
  roles: [
    { role: "Super Admin", description: "همه دسترسی‌ها و اجرای مستقیم عملیات مدیریتی", permissions: ["*"], sensitiveScopes: ["financial", "identity", "legal", "settings"] },
    { role: "ادمین محتوا", description: "محصول، رسانه، نیاز، ایده و moderation", permissions: ["products.view", "products.approve", "products.reject", "products.pause", "product_media.approve", "comments.hide", "comments.redact", "needs.approve", "ideas.approve"], sensitiveScopes: ["content"] },
    { role: "ادمین کمپین", description: "بررسی کمپین، Milestone، ریسک و فعال‌سازی با کنترل", permissions: ["campaigns.view", "campaigns.approve", "campaigns.manage_status"], sensitiveScopes: ["campaign"] },
    { role: "ادمین مالی", description: "پرداخت، Refund، تسویه، Reconciliation و خروجی مالی", permissions: ["payments.view", "payments.verify", "payments.refund", "refunds.update", "settlements.approve", "settlements.pay", "reports.financial"], sensitiveScopes: ["financial"], maxFinancialAction: 5000000 },
    { role: "ادمین احراز و اعتماد", description: "احراز کاربران و سازمان‌ها، مدارک، حساب تسویه و ریسک", permissions: ["users.view", "organizations.view", "organizations.verify", "organizations.manage_payout", "organizations.restrict", "trust.flag", "evidence.view"], sensitiveScopes: ["identity", "legal"] },
    { role: "ادمین پشتیبانی", description: "تیکت، شکایت، ارتباطات و درخواست مدرک", permissions: ["tickets.manage", "complaints.manage", "communications.send_single", "users.assisted_action"], sensitiveScopes: ["support"] },
    { role: "ادمین رشد و لانچ", description: "صفحه امروز، بنر، جشنواره، تگ و پیام جمعی", permissions: ["growth.manage", "banners.manage", "promotions.manage", "communications.send_bulk"], sensitiveScopes: ["growth"] },
    { role: "تحلیل‌گر", description: "گزارش‌ها بدون تغییر داده حساس", permissions: ["reports.view"], sensitiveScopes: [] },
    { role: "ممیز/Auditor", description: "مشاهده Audit و سوابق", permissions: ["audit.view", "audit.view_sensitive", "reports.view"], sensitiveScopes: ["audit"] },
  ],
  users: [
    { id: "USR-1001", name: "علی رضایی", title: "علی رضایی", status: "active", phone: "09123456789", maskedPhone: "0912***6789", email: "ali@example.com", joinedAt: "۱۴۰۵/۰۲/۰۴", lastLoginAt: "۱۴۰۵/۰۳/۲۸", city: "تهران", credit: 240000, restrictions: [], badges: ["همراه اولیه"], stats: { payments: 4, refunds: 1, comments: 7, signals: 18 }, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "USR-1002", name: "نگار محمدی", title: "نگار محمدی", status: "limited", phone: "09351234567", maskedPhone: "0935***4567", email: "negar@example.com", joinedAt: "۱۴۰۵/۰۱/۲۱", lastLoginAt: "۱۴۰۵/۰۳/۲۷", city: "اصفهان", credit: 0, restrictions: ["commenting"], badges: ["نیازساز"], stats: { payments: 1, refunds: 0, comments: 13, signals: 26 }, riskLevel: "medium", createdAt: now, updatedAt: now },
    { id: "USR-1003", name: "کیان سلیمانی", title: "کیان سلیمانی", status: "needs_review", phone: "09194561230", maskedPhone: "0919***1230", email: "kian@example.com", joinedAt: "۱۴۰۵/۰۳/۰۸", lastLoginAt: "۱۴۰۵/۰۳/۲۸", city: "شیراز", credit: 80000, restrictions: [], badges: ["تستر فعال"], stats: { payments: 2, refunds: 1, comments: 2, signals: 9 }, riskLevel: "high", createdAt: now, updatedAt: now },
  ],
  creators: [
    { id: "CRT-2001", name: "استودیو تسکینو", brandName: "تسکینو", title: "تسکینو", legalType: "حقوقی", status: "active", trustLevel: "کمپین‌دار", verificationStatus: "verified", contractStatus: "active", shabaStatus: "verified", maskedShaba: "IR12 **** **** 7890", revenue: 42800000, settlementHold: 7200000, limits: { products: 20, campaigns: 3, amount: 120000000 }, documents: ["contract", "identity", "shaba"], riskLevel: "medium", createdAt: now, updatedAt: now },
    { id: "CRT-2002", name: "کارگاه هوشمندک", brandName: "هوشمندک", title: "هوشمندک", legalType: "حقیقی", status: "needs_documents", trustLevel: "معمولی", verificationStatus: "partial", contractStatus: "missing", shabaStatus: "pending", maskedShaba: "IR45 **** **** 2201", revenue: 8400000, settlementHold: 0, limits: { products: 5, campaigns: 0, amount: 0 }, documents: ["identity"], riskLevel: "high", createdAt: now, updatedAt: now },
  ],
  organizations: [
    { id: "WS-ORG-2001", displayName: "تسکینو", title: "تسکینو", slug: "taskino", organizationType: "company", verificationStatus: "verified", websiteUrl: "https://taskino.example", legalName: "تسکینو", industry: "SaaS", city: "تهران", memberCount: 4, ownerName: "علی رضایی", ownerEmail: "ali@example.com", payoutStatus: "verified", maskedIban: "IR12 **** **** 7890", status: "active", riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "WS-ORG-2002", displayName: "هوشمندک", title: "هوشمندک", slug: "hooshmandak", organizationType: "startup", verificationStatus: "pending", industry: "IoT", city: "اصفهان", memberCount: 2, ownerName: "نگار محمدی", ownerEmail: "negar@example.com", payoutStatus: "pending", maskedIban: "IR45 **** **** 2201", status: "active", riskLevel: "medium", createdAt: now, updatedAt: now },
  ],
  products: [
    { id: "PRD-3001", title: "تسکینو؛ مدیریت کار و برنامه‌ریزی تیم‌های سریع", status: "pending_review", creatorId: "CRT-2001", ownerName: "تسکینو", category: "وب‌سایت و SaaS", shortDescription: "ابزار سبک برای مدیریت کارهای روزانه، تیم و ارتباط سریع.", priceType: "range", priceMin: 245000, priceMax: 650000, paymentMode: "inside_ravaj", warningEnabled: false, availabilityStatus: "pre_order", mediaIds: ["MED-5001", "MED-5002"], stats: { views: 3240, reactions: 188, saves: 124, inquiries: 42, conversion: 7 }, connectedNeedIds: ["NED-4001"], connectedIdeaIds: [], connectedCampaignIds: ["CMP-7001"], publicPreviewPath: "/products/taskino", checklist: { titleClear: true, descriptionClear: true, categoryCorrect: true, priceClear: true, mediaReal: false, externalPaymentSafe: true }, riskLevel: "medium", createdAt: now, updatedAt: now, tags: ["منتخب امروز", "کمپین بررسی‌شده"] },
    { id: "PRD-3002", title: "کیت هوشمند آبیاری گلدان", status: "published", creatorId: "CRT-2002", ownerName: "هوشمندک", category: "محصول فیزیکی", shortDescription: "کیت کوچک IoT برای آبیاری زمان‌بندی‌شده گلدان‌ها.", priceType: "fixed", priceMin: 980000, paymentMode: "outside_ravaj", externalContactType: "واتساپ", warningEnabled: true, availabilityStatus: "available", mediaIds: ["MED-5003"], stats: { views: 1320, reactions: 83, saves: 54, inquiries: 21, conversion: 4 }, connectedNeedIds: ["NED-4002"], connectedIdeaIds: ["IDE-6001"], connectedCampaignIds: [], publicPreviewPath: "/products/smart-pot", checklist: { titleClear: true, descriptionClear: true, categoryCorrect: true, priceClear: true, mediaReal: true, externalPaymentSafe: false }, riskLevel: "high", createdAt: now, updatedAt: now, tags: ["پرداخت خارج از رواج"] },
    { id: "PRD-3003", title: "دفتر برنامه‌ریزی پارچه‌ای", status: "needs_edit", creatorId: "CRT-2001", ownerName: "تسکینو", category: "محصول فرهنگی", shortDescription: "دفتر پلنر قابل شخصی‌سازی برای تیم‌ها و دانشجویان.", priceType: "contact", paymentMode: "validation_only", availabilityStatus: "validation_only", mediaIds: [], stats: { views: 480, reactions: 61, saves: 18, inquiries: 4, conversion: 1 }, connectedNeedIds: [], connectedIdeaIds: ["IDE-6002"], connectedCampaignIds: [], publicPreviewPath: "/products/fabric-planner", checklist: { titleClear: true, descriptionClear: false, categoryCorrect: true, priceClear: false, mediaReal: false, externalPaymentSafe: true }, riskLevel: "low", createdAt: now, updatedAt: now, tags: ["نیازمند اصلاح"] },
  ],
  productVersions: [
    { id: "PV-1", productId: "PRD-3001", versionNumber: 1, status: "published", snapshot: { title: "تسکینو", price: "245-650" }, createdByType: "creator", createdAt: "۱۴۰۵/۰۳/۲۰", publishedAt: "۱۴۰۵/۰۳/۲۲" },
    { id: "PV-2", productId: "PRD-3001", versionNumber: 2, status: "proposed", snapshot: { title: "تسکینو؛ مدیریت کار", price: "245-650" }, createdByType: "creator", createdAt: now },
  ],
  productEditRequests: [
    { id: "PER-8801", title: "تغییر قیمت و تصویر تسکینو", status: "in_review", productId: "PRD-3001", currentVersionId: "PV-1", proposedVersionId: "PV-2", changedFields: ["title", "cover_image", "price_max"], publicImpact: "روی قیمت و تصویر عمومی اثر دارد", diff: [{ field: "price_max", before: "۴۹۰,۰۰۰", after: "۶۵۰,۰۰۰", risk: "medium" }], riskLevel: "medium", priority: "important", ownerName: "تسکینو", createdAt: now, updatedAt: now },
  ],
  mediaAssets: [
    { id: "MED-5001", title: "تصویر شاخص تسکینو", status: "pending_review", ownerType: "product", ownerId: "PRD-3001", assetType: "image", usageContext: "cover", url: "/mock/taskino-cover.webp", reviewStatus: "pending", ownershipStatus: "owned", publicVisibility: "hidden", sortOrder: 1, riskLevel: "medium", createdAt: now, updatedAt: now },
    { id: "MED-5002", title: "دموی ویدئویی تسکینو", status: "approved", ownerType: "product", ownerId: "PRD-3001", assetType: "video", usageContext: "product_demo", url: "/mock/taskino-demo.mp4", reviewStatus: "approved", ownershipStatus: "licensed", publicVisibility: "public", sortOrder: 2, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "MED-5003", title: "عکس گلدان هوشمند", status: "flagged", ownerType: "product", ownerId: "PRD-3002", assetType: "image", usageContext: "gallery", url: "/mock/pot.webp", reviewStatus: "needs_replacement", ownershipStatus: "needs_proof", publicVisibility: "public", sortOrder: 1, rejectionReason: "مالکیت عکس مشخص نیست", riskLevel: "high", createdAt: now, updatedAt: now },
  ],
  needs: [
    { id: "NED-4001", title: "ابزار ساده مدیریت تیم کوچک", status: "trending", authorUserId: "USR-1001", category: "SaaS", visibility: "public", signals: { want: 214, tester: 87, payIntent: 39, follow: 120 }, connectedProductIds: ["PRD-3001"], connectedIdeaIds: [], riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "NED-4002", title: "گلدان خودکار برای سفر", status: "published", authorUserId: "USR-1002", category: "خانه هوشمند", visibility: "public", signals: { want: 144, tester: 42, payIntent: 21, follow: 88 }, connectedProductIds: ["PRD-3002"], connectedIdeaIds: ["IDE-6001"], riskLevel: "medium", createdAt: now, updatedAt: now },
  ],
  ideas: [
    { id: "IDE-6001", title: "سنسور تشخیص خشکی خاک", status: "validation", creatorId: "CRT-2002", stage: "prototype", problem: "فراموشی آبیاری گیاهان در سفر", solution: "سنسور ارزان با اعلان موبایل", demoMediaIds: ["MED-5003"], milestones: ["نمونه اولیه", "تست ۱۰ کاربر"], readinessScore: 64, connectedNeedIds: ["NED-4002"], riskLevel: "medium", createdAt: now, updatedAt: now },
    { id: "IDE-6002", title: "پلنر پارچه‌ای قابل شستشو", status: "pending_review", creatorId: "CRT-2001", stage: "mockup", problem: "دفترهای کاغذی زود مصرف می‌شوند", solution: "دفتر پارچه‌ای با ماژول‌های قابل جابه‌جایی", demoMediaIds: [], milestones: ["ماکاپ", "تأمین پارچه"], readinessScore: 42, connectedNeedIds: [], riskLevel: "low", createdAt: now, updatedAt: now },
  ],
  campaigns: [
    { id: "CMP-7001", title: "همراهی اولیه تسکینو", status: "approved", creatorId: "CRT-2001", productId: "PRD-3001", targetAmount: 85000000, currentAmount: 42000000, capacity: 300, supporterCount: 112, feePercent: 8, refundPolicy: "در صورت عدم رسیدن به حدنصاب، بازگشت کامل یا اعتبار رواج.", legalChecklist: { noInvestmentWords: true, rewardClear: true, refundVisible: true, contractActive: true, shabaVerified: true }, paymentActive: false, deliveryDate: "۱۴۰۵/۰۵/۱۵", milestoneIds: ["MIL-9001", "MIL-9002"], rewardIds: ["RWD-1", "RWD-2"], riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now, tags: ["دارای Milestone", "تسویه مرحله‌ای"] },
    { id: "CMP-7002", title: "تست بازار گلدان هوشمند", status: "delayed", creatorId: "CRT-2002", productId: "PRD-3002", targetAmount: 40000000, currentAmount: 18000000, capacity: 80, supporterCount: 35, feePercent: 7, refundPolicy: "Refund جزئی در صورت مصرف پاداش تست بررسی می‌شود.", legalChecklist: { noInvestmentWords: true, rewardClear: true, refundVisible: false, contractActive: false, shabaVerified: false }, paymentActive: true, deliveryDate: "۱۴۰۵/۰۳/۲۵", milestoneIds: ["MIL-9003"], rewardIds: ["RWD-3"], riskLevel: "critical", priority: "critical", createdAt: now, updatedAt: now, tags: ["تأخیر", "پرشکایت"] },
  ],
  campaignRewards: [
    { id: "RWD-1", campaignId: "CMP-7001", title: "دسترسی ۳ ماهه", amount: 390000, capacity: 200, claimed: 78, deliveryStatus: "not_delivered" },
    { id: "RWD-2", campaignId: "CMP-7001", title: "پلن تیمی ۶ ماهه", amount: 1250000, capacity: 50, claimed: 12, deliveryStatus: "not_delivered" },
    { id: "RWD-3", campaignId: "CMP-7002", title: "نمونه تست گلدان", amount: 980000, capacity: 40, claimed: 35, deliveryStatus: "delayed" },
  ],
  campaignMilestones: [
    { id: "MIL-9001", campaignId: "CMP-7001", title: "تکمیل نسخه بتا", percent: 30, status: "pending_evidence", evidenceIds: [], settlementId: "SET-1101" },
    { id: "MIL-9002", campaignId: "CMP-7001", title: "تحویل دسترسی اولیه", percent: 40, status: "locked", evidenceIds: [] },
    { id: "MIL-9003", campaignId: "CMP-7002", title: "تولید نمونه فیزیکی", percent: 50, status: "delayed", evidenceIds: ["EVD-1203"], settlementId: "SET-1102" },
  ],
  supporters: [
    { id: "SUP-1", userId: "USR-1001", campaignId: "CMP-7001", rewardId: "RWD-1", paymentId: "PAY-8001", deliveryStatus: "waiting", ticketIds: [] },
    { id: "SUP-2", userId: "USR-1003", campaignId: "CMP-7002", rewardId: "RWD-3", paymentId: "PAY-8003", deliveryStatus: "delayed", ticketIds: ["TCK-1301"] },
  ],
  payments: [
    { id: "PAY-8001", title: "پرداخت درگاه تسکینو", status: "success", userId: "USR-1001", campaignId: "CMP-7001", amount: 390000, method: "gateway", gatewayRef: "GAT-554920", reconciliationStatus: "matched", financialDocumentNumber: "FD-14050328-001", effect: "supporter_created", riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "PAY-8002", title: "پرداخت ناموفق", status: "failed", userId: "USR-1002", campaignId: "CMP-7001", amount: 390000, method: "gateway", gatewayRef: "GAT-554921", reconciliationStatus: "matched", financialDocumentNumber: "FD-14050328-002", effect: "no_effect", riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "PAY-8003", title: "پرداخت گلدان هوشمند", status: "disputed", userId: "USR-1003", campaignId: "CMP-7002", amount: 980000, method: "gateway", gatewayRef: "GAT-554922", reconciliationStatus: "amount_mismatch", financialDocumentNumber: "FD-14050328-003", effect: "supporter_pending_review", riskLevel: "high", createdAt: now, updatedAt: now },
  ],
  manualPayments: [
    { id: "MPY-8101", title: "کارت‌به‌کارت تسکینو", status: "pending_finance_review", userId: "USR-1002", campaignId: "CMP-7001", amount: 1250000, method: "card_to_card", gatewayRef: undefined, reconciliationStatus: "pending_bank_confirmation", financialDocumentNumber: "FD-MAN-001", effect: "awaiting_verification", receiptEvidenceId: "EVD-1201", trackingNumber: "TR-778899", destinationAccount: "حساب رسمی رواج - ملت", sourceChannel: "واتساپ", riskLevel: "medium", createdAt: now, updatedAt: now },
    { id: "MPY-8102", title: "رسید مشکوک", status: "suspicious", userId: "USR-1003", campaignId: "CMP-7002", amount: 980000, method: "bank_transfer", reconciliationStatus: "duplicate_payment", financialDocumentNumber: "FD-MAN-002", effect: "blocked", receiptEvidenceId: "EVD-1202", trackingNumber: "TR-111220", destinationAccount: "حساب رسمی رواج - ملت", sourceChannel: "تیکت", riskLevel: "critical", createdAt: now, updatedAt: now },
  ],
  refunds: [
    { id: "REF-1001", title: "Refund جزئی گلدان", status: "in_review", paymentId: "PAY-8003", userId: "USR-1003", campaignId: "CMP-7002", amount: 490000, refundType: "partial", reasonCode: "delayed_reward", rewardConsumed: false, method: "gateway_refund", ledgerEntryIds: [], riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
    { id: "REF-1002", title: "اعتبار دستی کاربر", status: "requested", paymentId: "PAY-8001", userId: "USR-1001", campaignId: "CMP-7001", amount: 80000, refundType: "credit", reasonCode: "support_compensation", rewardConsumed: false, method: "ravaj_credit", ledgerEntryIds: [], riskLevel: "medium", createdAt: now, updatedAt: now },
  ],
  settlements: [
    { id: "SET-1101", title: "تسویه مرحله بتا تسکینو", status: "pending", creatorId: "CRT-2001", campaignId: "CMP-7001", milestoneId: "MIL-9001", amount: 12600000, shabaMasked: "IR12 **** 7890", contractStatus: "active", ledgerEntryIds: [], riskLevel: "medium", priority: "important", createdAt: now, updatedAt: now },
    { id: "SET-1102", title: "تسویه متوقف گلدان", status: "blocked", creatorId: "CRT-2002", campaignId: "CMP-7002", milestoneId: "MIL-9003", amount: 9000000, shabaMasked: "IR45 **** 2201", contractStatus: "missing", holdReason: "شکایت بحرانی و مدارک ناقص", ledgerEntryIds: [], riskLevel: "critical", priority: "critical", createdAt: now, updatedAt: now },
  ],
  tickets: [
    { id: "TCK-1301", title: "تاخیر تحویل گلدان", status: "waiting_creator", audienceType: "user", audienceId: "USR-1003", ticketType: "campaign", subject: "تحویل نمونه تست عقب افتاده", body: "کاربر درخواست وضعیت تحویل و امکان Refund دارد.", relatedEntityType: "campaign", relatedEntityId: "CMP-7002", needsResponse: true, dueAt: tomorrow, channels: ["notification", "email"], internalNote: "به شکایت REF-1001 وصل است", riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
    { id: "TCK-1302", title: "درخواست مدرک مالکیت عکس", status: "open", audienceType: "creator", audienceId: "CRT-2002", ticketType: "evidence", subject: "مدرک مالکیت تصویر محصول", body: "برای ادامه نمایش محصول، مدرک مالکیت یا عکس واقعی محصول لازم است.", relatedEntityType: "media", relatedEntityId: "MED-5003", needsResponse: true, dueAt: tomorrow, channels: ["notification"], riskLevel: "medium", priority: "important", createdAt: now, updatedAt: now },
  ],
  complaints: [
    { id: "CMPA-1401", title: "گزارش پرداخت خارج از رواج", status: "in_review", complainantUserId: "USR-1002", againstType: "creator", againstId: "CRT-2002", complaintType: "external_payment", evidenceIds: ["EVD-1204"], enforcementIds: [], riskLevel: "critical", priority: "critical", createdAt: now, updatedAt: now },
    { id: "CMPA-1402", title: "عکس محصول غیرواقعی", status: "open", complainantUserId: "USR-1001", againstType: "product", againstId: "PRD-3002", complaintType: "misleading_media", evidenceIds: ["EVD-1203"], enforcementIds: [], riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
  ],
  comments: [
    { id: "CMT-1501", title: "کامنت محصول تسکینو", status: "published", entityType: "product", entityId: "PRD-3001", authorUserId: "USR-1001", body: "برای تیم ما خیلی کاربردی بود؛ فقط اتصال تقویم کم دارد.", originalBody: "برای تیم ما خیلی کاربردی بود؛ فقط اتصال تقویم کم دارد.", reportCount: 0, moderationStatus: "published", riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "CMT-1502", title: "کامنت حاوی شماره کارت", status: "flagged", entityType: "product", entityId: "PRD-3002", authorUserId: "USR-1003", body: "سازنده گفت مستقیم کارت به کارت کنم به شماره کارت ...", originalBody: "سازنده گفت مستقیم کارت به کارت کنم به شماره کارت ۶۱۰۴...", reportCount: 3, moderationStatus: "flagged", riskLevel: "critical", createdAt: now, updatedAt: now },
  ],
  commentReports: [
    { id: "CRP-1", title: "گزارش پرداخت خارج", status: "open", commentId: "CMT-1502", reporterId: "USR-1002", reasonType: "external_payment", details: "در کامنت شماره کارت آمده است.", evidenceId: "EVD-1204", riskLevel: "critical", createdAt: now, updatedAt: now },
  ],
  signals: [
    { id: "SIG-1601", title: "want_to_buy تسکینو", status: "valid", userId: "USR-1001", entityType: "product", entityId: "PRD-3001", signalType: "want_to_buy", source: "organic", scoreEffect: 4, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "SIG-1602", title: "سیگنال مشکوک گلدان", status: "suspicious", userId: "USR-1003", entityType: "product", entityId: "PRD-3002", signalType: "follow", source: "same_ip_cluster", scoreEffect: 12, riskLevel: "high", createdAt: now, updatedAt: now },
  ],
  messageThreads: [
    { id: "MSG-1701", title: "درخواست خرید گلدان", status: "flagged", participants: ["USR-1003", "CRT-2002"], entityType: "product", entityId: "PRD-3002", lastMessage: "برای پرداخت مستقیم پیام بدهید.", hasExternalPaymentRisk: true, riskLevel: "critical", createdAt: now, updatedAt: now },
  ],
  communicationCampaigns: [
    { id: "COM-1801", title: "اطلاعیه تأخیر کمپین گلدان", status: "pending_approval", channelSet: ["email", "sms", "notification"], segment: "supporters:CMP-7002", templateId: "TPL-1", scheduledAt: tomorrow, stats: { recipients: 35, sent: 0, failed: 0, opened: 0, clicked: 0, revenue: 0 }, approvalRequired: true, riskLevel: "high", createdAt: now, updatedAt: now },
    { id: "COM-1802", title: "لانچ تسکینو", status: "scheduled", channelSet: ["email", "notification"], segment: "followers:PRD-3001", templateId: "TPL-2", scheduledAt: tomorrow, stats: { recipients: 720, sent: 0, failed: 0, opened: 0, clicked: 0, revenue: 0 }, approvalRequired: false, riskLevel: "low", createdAt: now, updatedAt: now },
  ],
  messageTemplates: [
    { id: "TPL-1", title: "اطلاعیه تأخیر کمپین", channel: "multi", variables: ["{{user_name}}", "{{campaign_title}}", "{{due_date}}"], body: "{{user_name}} عزیز، تحویل {{campaign_title}} با تأخیر مواجه شده است.", useCase: "campaign_delayed", status: "active" },
    { id: "TPL-2", title: "لانچ محصول", channel: "email", variables: ["{{product_title}}"], body: "محصول {{product_title}} آماده معرفی است.", useCase: "launch", status: "active" },
  ],
  badges: [
    { id: "BDG-1901", title: "سازنده احرازشده", status: "active", badgeType: "trust", receiverType: "creator", receiverId: "CRT-2001", publicVisibility: true, startsAt: "۱۴۰۵/۰۳/۲۰", requiresSecondApproval: true, explanation: "احراز هویت و قرارداد اولیه بررسی شده؛ تضمین تحویل نیست.", evidenceIds: ["EVD-1205"], riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "BDG-1902", title: "همراه اولیه", status: "active", badgeType: "user", receiverType: "user", receiverId: "USR-1001", publicVisibility: true, startsAt: "۱۴۰۵/۰۳/۱۸", requiresSecondApproval: false, explanation: "کاربر در همراهی‌های اولیه فعال بوده است.", evidenceIds: [], riskLevel: "low", createdAt: now, updatedAt: now },
  ],
  tags: [
    { id: "TAG-1", title: "منتخب امروز", status: "active", tagType: "today", colorToken: "violet", contradictoryWith: ["ردشده", "متوقف"], displayPriority: 10, startsAt: now, endsAt: tomorrow, reason: "کیفیت سیگنال و آمار رشد", riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "TAG-2", title: "پرداخت خارج از رواج", status: "active", tagType: "risk_notice", colorToken: "amber", contradictoryWith: [], displayPriority: 7, reason: "روش ارتباط مستقیم فعال است", riskLevel: "medium", createdAt: now, updatedAt: now },
  ],
  banners: [
    { id: "BNR-1", title: "جشنواره لانچ‌های تازه", status: "scheduled", placement: "landing", cta: "مشاهده لانچ‌ها", link: "/launches", segment: "all_users", startsAt: tomorrow, endsAt: "۱۴۰۵/۰۴/۱۰", stats: { views: 0, clicks: 0, conversions: 0 }, requiresSecondApproval: false, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "BNR-2", title: "هشدار پرداخت خارج از رواج", status: "draft", placement: "product", cta: "قوانین ایمنی", link: "/safety", segment: "external_payment_products", startsAt: tomorrow, endsAt: "۱۴۰۵/۰۴/۱۰", stats: { views: 0, clicks: 0, conversions: 0 }, requiresSecondApproval: true, riskLevel: "high", createdAt: now, updatedAt: now },
  ],
  todayItems: [
    { id: "TOD-1", title: "تسکینو در صفحه امروز", status: "active", entityType: "product", entityId: "PRD-3001", displayOrder: 1, label: "منتخب امروز", startsAt: now, endsAt: tomorrow, reason: "آمار ذخیره و دنبال‌کردن بالا", stats: { views: 1240, clicks: 210, payments: 12 }, riskLevel: "low", createdAt: now, updatedAt: now },
    // لانچ‌های بعدی — هر کدام با تگ اختصاصی خودش (label). کارت دارای تگ «لانچ بعدی» در لندینگ همیشه نمایش داده می‌شود.
    { id: "TOD-2", title: "میرو — دستیار جلسات", status: "active", entityType: "product", entityId: "PRD-3007", displayOrder: 2, label: "لانچ بعدی", startsAt: now, endsAt: tomorrow, reason: "بیشترین یادآوری لانچ ثبت‌شده", stats: { views: 980, clicks: 176, payments: 0 }, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "TOD-3", title: "فرم‌یار — فرم‌ساز فارسی", status: "active", entityType: "product", entityId: "PRD-3008", displayOrder: 3, label: "این هفته", startsAt: now, endsAt: tomorrow, reason: "آماده‌ی انتشار در این هفته", stats: { views: 640, clicks: 92, payments: 0 }, riskLevel: "low", createdAt: now, updatedAt: now },
    { id: "TOD-4", title: "حساب‌یار — دفتر مالی", status: "scheduled", entityType: "product", entityId: "PRD-3009", displayOrder: 4, label: "به‌زودی", startsAt: tomorrow, endsAt: tomorrow, reason: "در صف لانچ هفته آینده", stats: { views: 410, clicks: 58, payments: 0 }, riskLevel: "low", createdAt: now, updatedAt: now },
  ],
  promotions: [
    { id: "PRO-1", title: "اعتبار همراهی اولیه", status: "active", code: "HAMRAH30", promotionType: "credit", value: 30000, capacity: 500, used: 84, appliesTo: ["CMP-7001"], startsAt: now, endsAt: "۱۴۰۵/۰۴/۱۵", riskLevel: "low", createdAt: now, updatedAt: now },
  ],
  evidenceVault: [
    { id: "EVD-1201", title: "رسید کارت‌به‌کارت", status: "pending", entityType: "manualPayment", entityId: "MPY-8101", evidenceType: "payment_receipt", fileUrl: "/mock/receipt-1.jpg", visibility: "finance_only", confidentiality: "financial", uploadedByType: "admin", uploadedById: "ADM-004", reviewStatus: "pending", riskLevel: "medium", createdAt: now, updatedAt: now },
    { id: "EVD-1202", title: "رسید تکراری", status: "pending", entityType: "manualPayment", entityId: "MPY-8102", evidenceType: "payment_receipt", fileUrl: "/mock/receipt-duplicate.jpg", visibility: "finance_only", confidentiality: "financial", uploadedByType: "user", uploadedById: "USR-1003", reviewStatus: "pending", riskLevel: "critical", createdAt: now, updatedAt: now },
    { id: "EVD-1203", title: "اسکرین‌شات عکس مشکوک", status: "approved", entityType: "complaint", entityId: "CMPA-1402", evidenceType: "screenshot", fileUrl: "/mock/evidence-media.jpg", visibility: "internal_only", confidentiality: "normal", uploadedByType: "user", uploadedById: "USR-1001", reviewStatus: "approved", riskLevel: "high", createdAt: now, updatedAt: now },
    { id: "EVD-1204", title: "اسکرین‌شات پیام پرداخت خارج", status: "approved", entityType: "complaint", entityId: "CMPA-1401", evidenceType: "message_screenshot", fileUrl: "/mock/external-payment.jpg", visibility: "internal_only", confidentiality: "sensitive", uploadedByType: "user", uploadedById: "USR-1002", reviewStatus: "approved", riskLevel: "critical", createdAt: now, updatedAt: now },
    { id: "EVD-1205", title: "قرارداد سازنده تسکینو", status: "approved", entityType: "creator", entityId: "CRT-2001", evidenceType: "contract", fileUrl: "/mock/contract-taskino.pdf", visibility: "internal_only", confidentiality: "legal", uploadedByType: "admin", uploadedById: "ADM-001", reviewStatus: "approved", riskLevel: "low", createdAt: now, updatedAt: now },
  ],
  riskFlags: [
    { id: "RSK-1", title: "پرداخت خارج از رواج", status: "open", entityType: "creator", entityId: "CRT-2002", riskType: "external_payment", severity: "critical", source: "comment_report", riskLevel: "critical", priority: "critical", createdAt: now, updatedAt: now },
    { id: "RSK-2", title: "رسانه مالکیت نامشخص", status: "open", entityType: "media", entityId: "MED-5003", riskType: "ip_issue", severity: "high", source: "media_review", riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
  ],
  entityConnections: [
    { id: "CON-1", sourceType: "product", sourceId: "PRD-3001", targetType: "need", targetId: "NED-4001", connectionType: "solves_need", reason: "نیاز و محصول هم‌پوشانی دقیق دارند", createdBy: "ADM-003", createdAt: now },
    { id: "CON-2", sourceType: "campaign", sourceId: "CMP-7001", targetType: "product", targetId: "PRD-3001", connectionType: "campaign_for_product", reason: "کمپین برای محصول تأییدشده", createdBy: "ADM-001", createdAt: now },
  ],
  reviewQueues: [
    { id: "Q-1", title: "بررسی محصول تسکینو", status: "assigned", queueType: "Product Review Queue", entityType: "product", entityId: "PRD-3001", priority: "important", riskLevel: "medium", assignedAdminId: "ADM-003", assignedTeam: "Content", dueAt: tomorrow, slaStatus: "near_due", lastActionAt: now, createdAt: now, updatedAt: now },
    { id: "Q-2", title: "رسید کارت‌به‌کارت", status: "open", queueType: "Manual Payment Queue", entityType: "manualPayment", entityId: "MPY-8101", priority: "urgent", riskLevel: "medium", assignedAdminId: "ADM-002", assignedTeam: "Finance", dueAt: tomorrow, slaStatus: "on_time", lastActionAt: now, createdAt: now, updatedAt: now },
    { id: "Q-3", title: "شکایت بحرانی پرداخت خارجی", status: "in_review", queueType: "Risk Review Queue", entityType: "complaint", entityId: "CMPA-1401", priority: "critical", riskLevel: "critical", assignedAdminId: "ADM-004", assignedTeam: "Trust & Safety", dueAt: "۱۴۰۵/۰۳/۲۸ ۱۴:۰۰", slaStatus: "overdue", lastActionAt: now, lockedBy: "ADM-004", lockedUntil: tomorrow, createdAt: now, updatedAt: now },
  ],
  adminDecisions: [
    { id: "DEC-1", actorAdminId: "ADM-003", entityType: "product", entityId: "PRD-3003", decisionType: "request_edit", reasonCode: "missing_price_media", internalNote: "قیمت و تصویر ناقص است", publicMessage: "لطفاً تصویر واقعی و قیمت را تکمیل کنید.", evidenceIds: [], systemEffect: "status_needs_edit_ticket_created", secondApprovalRequired: false, auditLogId: "AUD-1", createdAt: now },
  ],
  auditLogs: [
    { id: "AUD-1", actorAdminId: "ADM-003", actionType: "products.request_edit", targetType: "product", targetId: "PRD-3003", beforeValue: "pending_review", afterValue: "needs_edit", reason: "قیمت و تصویر ناقص", ipAddress: "127.0.0.1", userAgent: "admin-browser", createdAt: now, hash: "hash-aud-1" },
    { id: "AUD-2", actorAdminId: "ADM-004", actionType: "comments.flagged_view", targetType: "comment", targetId: "CMT-1502", reason: "بررسی گزارش پرداخت خارج", ipAddress: "127.0.0.1", userAgent: "admin-browser", createdAt: now, previousHash: "hash-aud-1", hash: "hash-aud-2" },
  ],
  sensitiveViewLogs: [
    { id: "SVL-1", actorAdminId: "ADM-002", entityType: "manualPayment", entityId: "MPY-8101", fieldGroup: "payment_receipt", reason: "بررسی مالی رسید", ipAddress: "127.0.0.1", userAgent: "admin-browser", createdAt: now },
  ],
  approvals: [
    { id: "APR-1", title: "تأیید دوم فعال‌سازی پرداخت", status: "pending", entityType: "campaign", entityId: "CMP-7001", actionType: "activate_payment", requestedBy: "ADM-002", expiresAt: tomorrow, riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
  ],
  ledgerEntries: [
    { id: "LED-1", paymentId: "PAY-8001", campaignId: "CMP-7001", creatorId: "CRT-2001", entryType: "gross_payment", amount: 390000, status: "posted", referenceCode: "LED-14050328-001", createdAt: now },
    { id: "LED-2", paymentId: "PAY-8001", campaignId: "CMP-7001", creatorId: "CRT-2001", entryType: "platform_fee", amount: 31200, status: "pending_recognition", referenceCode: "LED-14050328-002", createdAt: now },
  ],
  reconciliationCases: [
    { id: "REC-1", title: "مغایرت پرداخت گلدان", status: "open", paymentId: "PAY-8003", gatewayRef: "GAT-554922", gatewayAmount: 980000, internalAmount: 960000, reconciliationStatus: "amount_mismatch", assignedAdminId: "ADM-002", riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
  ],
  savedViews: [
    { id: "SV-1", title: "محصولات پرریسک", entityType: "products", filters: { riskLevel: "high", status: "published" }, ownerRole: "ادمین محتوا", isDefault: true },
    { id: "SV-2", title: "Refundهای باز", entityType: "refunds", filters: { status: "in_review" }, ownerRole: "ادمین مالی", isDefault: true },
    { id: "SV-3", title: "شکایت‌های بحرانی", entityType: "complaints", filters: { riskLevel: "critical" }, ownerRole: "ادمین پشتیبانی", isDefault: true },
  ],
  systemSettings: [
    { id: "SETT-1", key: "manual_payment_threshold_second_approval", value: "5000000", scope: "finance", sensitive: true, requiresSecondApproval: true, version: 1, updatedAt: now },
    { id: "SETT-2", key: "external_payment_warning_text", value: "پرداخت خارج از رواج تحت پوشش Refund رواج نیست.", scope: "trust", sensitive: false, requiresSecondApproval: true, version: 3, updatedAt: now },
    { id: "SETT-3", key: "product_review_sla_hours", value: "24", scope: "operations", sensitive: false, requiresSecondApproval: false, version: 2, updatedAt: now },
  ],
  featureFlags: [
    { id: "FF-1", key: "enable_media_review", enabled: true, description: "بررسی مستقل رسانه‌ها", ownerTeam: "Content" },
    { id: "FF-2", key: "enable_campaign_payment", enabled: true, description: "فعال‌سازی پرداخت کمپین منتخب", ownerTeam: "Finance" },
    { id: "FF-3", key: "enable_sensitive_reveal", enabled: true, description: "نمایش داده حساس با دلیل و لاگ", ownerTeam: "Security" },
    { id: "FF-4", key: "enable_mass_communications", enabled: true, description: "ارسال جمعی کنترل‌شده", ownerTeam: "Growth" },
  ],
  events: [
    { id: "EVT-1", eventType: "product.needs_edit", entityType: "product", entityId: "PRD-3003", payload: { reason: "missing price/media" }, createdAt: now },
    { id: "EVT-2", eventType: "payment.reconciliation_needed", entityType: "payment", entityId: "PAY-8003", payload: { status: "amount_mismatch" }, createdAt: now },
  ],
  reports: [
    { id: "RPT-1", title: "درآمد کل رواج", entityType: "finance", columns: ["gross", "net", "refund", "settlement", "recognized"], filters: ["date", "campaign", "creator"], exportFormats: ["csv", "excel", "pdf"], schedule: "daily" },
    { id: "RPT-2", title: "قیف کمپین", entityType: "campaign", columns: ["views", "reward_select", "payment_start", "payment_success", "delivery"], filters: ["campaign", "date", "channel"], exportFormats: ["csv", "excel"] },
  ],
  incidents: [
    { id: "INC-1", title: "افزایش Refund گلدان", status: "monitoring", severity: "SEV2", ownerTeam: "Trust & Finance", immediateAction: "توقف تسویه و بررسی شکایت‌ها", riskLevel: "high", priority: "urgent", createdAt: now, updatedAt: now },
  ],
  stateMachines: [
    { id: "SM-1", entityType: "product", from: "pending_review", to: "approved", trigger: "approve", guard: "checklist complete and cover media approved", sideEffect: "AdminDecision + Audit + optional publish", permission: "products.approve" },
    { id: "SM-2", entityType: "campaign", from: "approved", to: "active", trigger: "activate_payment", guard: "contract active, shaba verified, refund policy visible, second approval", sideEffect: "payment active + Audit + event", permission: "campaigns.activate_payment" },
    { id: "SM-3", entityType: "refund", from: "in_review", to: "approved", trigger: "approve_refund", guard: "amount <= refundable and reward state checked", sideEffect: "ApprovalRequest/Ledger/Audit", permission: "payments.refund" },
    { id: "SM-4", entityType: "comment", from: "flagged", to: "redacted", trigger: "redact_sensitive_info", guard: "before/after and visible notice", sideEffect: "CommentRevision + Audit", permission: "comments.redact" },
  ],
};

export function cloneTemplateDb(): RavajTemplateDb {
  return JSON.parse(JSON.stringify(ravajTemplateDb)) as RavajTemplateDb;
}

export const entityLabels: Partial<Record<EntityKind, { title: string; singular: string; description: string; idField?: string }>> = {
  users: { title: "کاربران", singular: "کاربر", description: "User 360، محدودیت‌ها، پرداخت‌ها، تیکت‌ها، نشان‌ها و عملیات نمایندگی‌شده" },
  organizations: { title: "سازمان‌ها", singular: "سازمان", description: "Workspaceهای شرکتی، اعضا، احراز، حساب تسویه و هویت کسب‌وکار" },
  creators: { title: "پروفایل Legacy", singular: "پروفایل Legacy", description: "فقط برای سازگاری داده‌های قدیمی؛ در پنل مدیریت نمایش داده نمی‌شود." },
  products: { title: "محصولات", singular: "محصول", description: "لیست، Detail، Review، رسانه، پرداخت خارج از رواج، تگ، اتصال و Audit" },
  productEditRequests: { title: "درخواست‌های ویرایش محصول", singular: "درخواست ویرایش", description: "Diff قبل/بعد، اثر عمومی، ریسک تغییر و تصمیم ادمین" },
  mediaAssets: { title: "رسانه‌ها", singular: "رسانه", description: "عکس، ویدیو، دمو، فایل و Evidence با Review مستقل" },
  needs: { title: "نیازها", singular: "نیاز", description: "ثبت، ادغام، سیگنال‌ها، کامنت، اتصال به محصول/ایده و تحلیل داغ" },
  ideas: { title: "ایده‌ها", singular: "ایده", description: "دمو، ماکاپ، مرحله ساخت، ریسک، Milestone و آمادگی کمپین" },
  campaigns: { title: "کمپین‌ها", singular: "کمپین", description: "پاداش، پرداخت، همراهان، Milestone، Refund، تسویه، ریسک و اعتماد" },
  payments: { title: "پرداخت‌ها", singular: "پرداخت", description: "درگاه، وضعیت، Reconciliation، اثر روی کمپین و ریسک مالی" },
  manualPayments: { title: "پرداخت دستی", singular: "پرداخت دستی", description: "کارت‌به‌کارت، رسید، شماره پیگیری، بررسی مالی و اثر روی کمپین" },
  refunds: { title: "Refund و اعتبار", singular: "Refund", description: "کامل/جزئی، اعتبار دستی، دلیل، پاداش مصرف‌شده و اثر مالی" },
  settlements: { title: "تسویه‌ها", singular: "تسویه", description: "Milestone، توقف، پرداخت، برگشت، شبا، قرارداد و Ledger" },
  tickets: { title: "تیکت‌ها", singular: "تیکت", description: "ورودی/خروجی، نیاز به پاسخ، SLA، مدرک و ارتباط با پرونده" },
  complaints: { title: "شکایت و گزارش تخلف", singular: "شکایت", description: "داوری داخلی، Evidence، Enforcement، Refund و توقف تسویه" },
  comments: { title: "کامنت و پاسخ", singular: "کامنت", description: "Approve، Hide، Remove، Redact، Warn، تبدیل به تیکت و Audit" },
  signals: { title: "سیگنال‌ها و واکنش‌ها", singular: "سیگنال", description: "Want، Save، Follow، Tester Intent، حذف اثر جعلی و Anti-abuse" },
  messageThreads: { title: "پیام‌ها و درخواست خرید", singular: "پیام", description: "مشاهده محدود، Redaction، قفل مکالمه و پرداخت خارج از رواج" },
  communicationCampaigns: { title: "ارتباطات و ارسال جمعی", singular: "کمپین ارتباطی", description: "ایمیل، پیامک، اعلان، تیکت جمعی، سگمنت، قالب، زمان‌بندی و گزارش ارسال" },
  badges: { title: "نشان‌ها و اعتبار", singular: "نشان", description: "اعطا، لغو، انقضا، نمایش عمومی، توضیح اعتماد و اثرسنجی" },
  tags: { title: "تگ‌ها", singular: "تگ", description: "تگ زمان‌دار، متناقض، اولویت کارت، گزارش اثر و Audit" },
  banners: { title: "بنرها", singular: "بنر", description: "جایگاه نمایش، CTA، سگمنت، زمان‌بندی، پیش‌نمایش و کلیک" },
  todayItems: { title: "صفحه امروز و لانچ", singular: "آیتم صفحه امروز", description: "انتخاب محصول/نیاز/ایده/کمپین، ترتیب، Preview و گزارش اثر" },
  promotions: { title: "پروموشن", singular: "پروموشن", description: "کد تخفیف/اعتبار، ظرفیت، بازه زمانی، محصول/کمپین مشمول و گزارش مصرف" },
  reviewQueues: { title: "صف‌های کاری", singular: "آیتم صف", description: "Assignment، SLA، Locking، Escalation و کارهای فوری" },
  evidenceVault: { title: "Evidence Vault", singular: "مدرک", description: "رسید، قرارداد، شبا، دمو، شکایت، Milestone و سطح محرمانگی" },
  riskFlags: { title: "Risk Flags", singular: "پرچم ریسک", description: "رفتار مشکوک، پرداخت خارج، رسانه مشکوک، Refund بالا و کاربر یا سازمان پرریسک" },
  approvals: { title: "تأیید دوم", singular: "Approval", description: "Refund بالا، تغییر شبا، فعال‌سازی پرداخت، تسویه و پیام حساس" },
  auditLogs: { title: "Audit Log", singular: "لاگ", description: "قبل/بعد، دلیل، ادمین، IP، زمان، approval و زنجیره hash" },
  sensitiveViewLogs: { title: "Sensitive View Log", singular: "لاگ مشاهده حساس", description: "مشاهده موبایل، شبا، قرارداد، رسید، Evidence و پیام خصوصی" },
  roles: { title: "نقش‌ها و دسترسی‌ها", singular: "نقش", description: "RBAC، Permissionهای ریز، سقف مالی، scopes حساس و denied state" },
  systemSettings: { title: "تنظیمات سیستم", singular: "تنظیم", description: "درگاه، پیامک، ایمیل، سقف‌ها، کارمزدها، قوانین، SLA و Feature Flag" },
  reconciliationCases: { title: "مغایرت مالی", singular: "مغایرت", description: "matched، amount mismatch، duplicate و reconciliation case" },
  ledgerEntries: { title: "Ledger مالی", singular: "رکورد Ledger", description: "gross، fee، refund، hold، release، reverse و درآمد شناسایی‌شده" },
  reports: { title: "گزارش‌ساز", singular: "گزارش", description: "ستون، فیلتر، خروجی CSV/Excel/PDF، زمان‌بندی و دسترسی مالی" },
  incidents: { title: "Incident Response", singular: "حادثه", description: "SEV1 تا SEV4، اقدام فوری، مالک تیم و وضعیت پیگیری" },
};

export const routeToEntity: Record<string, EntityKind> = {
  users: "users",
  organizations: "organizations",
  products: "products",
  "product-edits": "productEditRequests",
  media: "mediaAssets",
  needs: "needs",
  ideas: "ideas",
  campaigns: "campaigns",
  payments: "payments",
  "manual-payments": "manualPayments",
  refunds: "refunds",
  settlements: "settlements",
  tickets: "tickets",
  complaints: "complaints",
  comments: "comments",
  signals: "signals",
  messages: "messageThreads",
  communications: "communicationCampaigns",
  badges: "badges",
  tags: "tags",
  banners: "banners",
  today: "todayItems",
  promotions: "promotions",
  queues: "reviewQueues",
  evidence: "evidenceVault",
  risks: "riskFlags",
  approvals: "approvals",
  audit: "auditLogs",
  "sensitive-logs": "sensitiveViewLogs",
  roles: "roles",
  settings: "systemSettings",
  reconciliation: "reconciliationCases",
  ledger: "ledgerEntries",
  reports: "reports",
  incidents: "incidents",
};

export function entityTitle(kind: EntityKind) {
  return entityLabels[kind]?.title ?? kind;
}

export function riskLabel(risk?: RiskLevel) {
  if (risk === "critical") return "بحرانی";
  if (risk === "high") return "بالا";
  if (risk === "medium") return "متوسط";
  return "پایین";
}
