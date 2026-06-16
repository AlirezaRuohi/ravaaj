export type AdminSection =
  | "overview"
  | "my_tasks"
  | "inbox"
  | "review"
  | "products"
  | "media"
  | "needs"
  | "hamrahi"
  | "creators"
  | "comments"
  | "reports"
  | "tickets"
  | "payments"
  | "refunds"
  | "settlements"
  | "risk"
  | "logs"
  | "settings"
  | "users"
  | "roles"
  | "violations"
  | "taxonomy"
  | "landing"
  | "analytics"
  | "shares"
  | "faq"
  | "delays"
  | "arbitration"
  | "contracts"
  | "finance_settings"
  | "exports"
  | "notifications"
  | "versions"
  | "submissions"
  | "files"
  | "message_templates"
  | "sla"
  | "relations"
  | "fraud"
  | "bulk_actions"
  | "merge_needs"
  | "entity_links"
  | "promotions"
  | "creator_finance"
  | "trust_scores"
  | "user_action_center"
  | "manual_users"
  | "manual_orders"
  | "orders"
  | "mvp_analytics";

export type AdminStatus =
  | "pending"
  | "approved"
  | "published"
  | "needs_edit"
  | "paused"
  | "rejected"
  | "resolved"
  | "closed"
  | "answered"
  | "escalated"
  | "paid"
  | "blocked"
  | "partially_refunded"
  | "refunded"
  | "draft";

export type AdminPriority = "critical" | "high" | "medium" | "low";
export type AdminAudience = "user" | "creator" | "public" | "internal" | "finance";
export type AdminChannel = "in_app" | "sms" | "email";
export type AdminDeliveryStatus = "draft" | "queued" | "sent" | "delivered" | "read" | "failed";
export type AdminCommunicationIntent = "support_reply" | "ticket_reply" | "request_reply" | "refund_decision" | "report_result" | "finance_notice" | "violation_notice" | "creator_notice" | "bulk_notice" | "manual_order_notice" | "internal_note";
export type AdminSlaStatus = "healthy" | "near_breach" | "breached" | "paused";
export type AdminEscalationTarget = "support_lead" | "finance" | "content" | "trust" | "arbitration" | "super";

export type MediaStatus = "pending" | "approved" | "rejected" | "needs_real_image" | "suspicious" | "hidden";
export type CommentStatus = "published" | "pending" | "hidden" | "removed" | "reported";
export type ReportStatus = "open" | "in_review" | "resolved" | "rejected";
export type RequestStatus = "new" | "answered" | "waiting_creator" | "ticket_created" | "closed";
export type EvidenceStatus = "pending" | "accepted" | "rejected" | "needs_update";
export type MilestoneStatus = "pending" | "accepted" | "blocked" | "paid" | "needs_evidence";

export type AdminExtendedStatus = "enabled" | "disabled" | "sent" | "failed" | "scheduled" | "safe" | "suspicious" | "limited";

export interface AdminRevision { id: string; title: string; changedBy: string; createdAt: string; fields: Array<{ field: string; before: string; after: string; risk?: string }>; status: "pending" | "approved" | "rolled_back"; }
export interface AdminNotification { id: string; conversationId?: string; communicationId?: string; messageId?: string; createdAtIso?: string; deliveredAtIso?: string; readAtIso?: string; audience: AdminAudience | "admin"; channel: "in_app" | "sms" | "email" | "system"; title: string; body: string; status: AdminDeliveryStatus; createdAt: string; deliveredTo?: string; publicReason?: string; privateNote?: string; deliveredAt?: string; readAt?: string; unreadByUser?: boolean; }
export interface AdminUserCommunication { id: string; conversationId?: string; messageId?: string; deliveryIds?: string[]; createdAtIso?: string; deliveredAtIso?: string; readAtIso?: string; recipient: string; audience: AdminAudience; channels: AdminChannel[]; subject: string; body: string; status: AdminDeliveryStatus; createdAt: string; sentBy: string; publicReason?: string; privateNote?: string; linkedEntity?: string; templateId?: string; deliveryStatus?: AdminDeliveryStatus; deliveredAt?: string; readAt?: string; unreadByUser?: boolean; intent?: AdminCommunicationIntent; }
export interface AdminRoleRule { id: string; role: string; canView: string[]; canAct: string[]; forbidden: string[]; status: AdminExtendedStatus; }
export interface AdminUserProfile { id: string; name: string; phone: string; email?: string; phoneVerified?: boolean; lastCommunicationAt?: string; unreadCommunications?: number; riskScore: number; status: "active" | "limited" | "blocked"; payments: number; tickets: number; comments: number; needs: number; suspiciousSignals: string[]; }
export interface AdminViolation { id: string; target: string; level: "warning" | "temporary_limit" | "suspended" | "blocked"; reason: string; expiresAt?: string; status: AdminExtendedStatus; }
export interface AdminTaxonomyItem { id: string; group: "product" | "need" | "hamrahi" | "launch"; name: string; tone: string; status: AdminExtendedStatus; usedCount: number; }
export interface AdminLandingSlot { id: string; section: string; title: string; entityId: string; placement: number; status: "active" | "draft" | "paused"; reason: string; }
export interface AdminMetric { id: string; label: string; value: string; change: string; owner: string; action: string; }
export interface AdminShareLink { id: string; entityId: string; owner: string; clicks: number; signups: number; firstActions: number; status: AdminExtendedStatus; abuseFlags: string[]; }
export interface AdminTextTemplate { id: string; title: string; placement: string; body: string; status: "draft" | "active" | "needs_review"; updatedAt: string; }
export interface AdminDelayPlan { id: string; campaignId: string; dueDate: string; graceDays: number; creatorExplanation: string; userOptions: string[]; status: "normal" | "delayed" | "breached" | "arbitration"; }
export interface AdminArbitrationCase { id: string; claimant: string; respondent: string; linkedTicket: string; evidence: string[]; decisionOptions: string[]; status: "open" | "waiting_creator" | "waiting_user" | "decided"; }
export interface AdminContractItem { id: string; creator: string; contractVersion: string; sheba: string; identityStatus: EvidenceStatus; bankStatus: EvidenceStatus; expiresAt: string; restrictions: string[]; }
export interface AdminFinancePolicy { id: string; label: string; value: string; appliesTo: string; editableBy: string; riskNote: string; }
export interface AdminExportJob { id: string; title: string; format: "csv" | "json" | "xlsx"; scope: string; status: "ready" | "scheduled" | "failed"; lastRun: string; }
export interface AdminSubmissionField { id: string; label: string; value: string; status: "complete" | "missing" | "needs_edit" | "approved"; required: boolean; correctionMessage?: string; }
export interface AdminSubmissionForm { id: string; formType: "product" | "need" | "idea" | "hamrahi" | "creator_verification" | "refund" | "ticket"; submittedBy: string; submittedAt: string; status: "draft" | "pending" | "needs_edit" | "approved" | "rejected"; fields: AdminSubmissionField[]; }
export interface AdminFileReview { id: string; title: string; fileType: "image" | "pdf" | "receipt" | "identity" | "contract" | "bank" | "demo" | "attachment"; linkedTo: string; status: EvidenceStatus; size: string; source: string; actions: string[]; }
export interface AdminPreparedTemplate { id: string; title: string; useCase: "product_reject" | "image_correction" | "price_missing" | "refund_reply" | "delay_notice" | "settlement_hold" | "user_warning" | "creator_warning" | "ticket_answer" | "report_result" | "request_reply"; body: string; audience: AdminAudience; status: "active" | "draft" | "needs_legal_review"; subject?: string; channels?: AdminChannel[]; }
export interface AdminSlaRule { id: string; title: string; target: "ticket" | "refund" | "report" | "payment" | "creator_response"; deadline: string; status: "healthy" | "near_breach" | "breached" | "escalated"; escalation: string; }
export interface AdminEntityRelation { id: string; chain: string[]; risk: string; nextAction: string; status: "complete" | "missing_link" | "needs_review"; }
export interface AdminFraudSignal { id: string; actor: string; signal: string; score: number; related: string[]; status: "safe" | "suspicious" | "limited" | "blocked"; recommendedAction: string; }
export interface AdminBulkOperation { id: string; title: string; scope: string; selectedCount: number; action: string; status: "ready" | "queued" | "done" | "blocked"; safetyCheck: string; }
export interface AdminNeedMerge { id: string; primaryNeed: string; duplicateNeeds: string[]; transferredVotes: number; transferredComments: number; status: "suggested" | "merged" | "reverted" | "rejected"; }
export interface AdminManualLink { id: string; source: string; target: string; relationType: "need_to_product" | "need_to_idea" | "idea_to_hamrahi" | "product_to_need"; status: "suggested" | "approved" | "removed"; reason: string; }
export interface AdminPromotionPlacement { id: string; placement: "today_featured" | "weekly_box" | "paid_slot" | "special_launch" | "category_featured"; entity: string; startsAt: string; endsAt: string; label: "منتخب" | "ویژه" | "جایگاه پولی" | "لانچ ویژه"; status: "scheduled" | "active" | "paused" | "expired"; transparencyNote: string; }
export interface AdminCreatorFinanceReport { id: string; creator: string; totalRaised: string; releasable: string; held: string; refunded: string; ravajFee: string; gatewayFee: string; pendingSettlements: number; openComplaints: number; }
export interface AdminTrustScorecard { id: string; creator: string; identity: number; productEvidence: number; responseRate: number; complaintRate: number; deliverySuccess: number; refunds: number; delays: number; violations: number; finalLevel: "سازنده معمولی" | "سازنده تأییدشده" | "سازنده کمپین‌دار" | "سازنده ممتاز" | "سازنده محدودشده"; }
export interface AdminMvpFunnel { id: string; title: string; steps: Array<{ label: string; value: number; drop?: string }>; insight: string; action: string; }

export interface AdminUserDelegateAction { id: string; userId: string; userName: string; action: "register_user" | "create_product" | "create_need" | "create_hamrahi" | "create_ticket" | "place_order" | "checkout" | "request_refund" | "update_profile"; target: string; requiredPermission: string; consentStatus: "not_required" | "user_requested" | "admin_override"; status: "ready" | "draft" | "done" | "blocked"; auditReason: string; }
export interface AdminManualUserRegistration { id: string; name: string; phone: string; email?: string; role: "user" | "creator" | "supporter"; source: "phone_call" | "support_ticket" | "admin_created" | "creator_request"; status: "draft" | "registered" | "needs_verification" | "blocked"; missingFields: string[]; nextAction: string; }
export interface AdminManualOrder { id: string; userId: string; userName: string; productId: string; productTitle: string; orderType: "product" | "hamrahi_gift" | "service" | "custom"; quantity: number; amount: string; paymentMethod: "manual_receipt" | "gateway" | "cash_on_delivery" | "admin_credit"; paymentStatus: "unpaid" | "receipt_uploaded" | "paid" | "failed" | "waived"; orderStatus: "draft" | "submitted" | "approved" | "rejected" | "fulfilled" | "cancelled"; deliveryInfo: string; adminReason: string; }
export interface AdminOrderApproval { id: string; orderId: string; user: string; product: string; creator: string; amount: string; paymentStatus: "unpaid" | "receipt_uploaded" | "paid" | "failed" | "waived"; riskFlags: string[]; requestedAt: string; status: "waiting_admin" | "approved" | "rejected" | "needs_payment_check" | "fulfilled"; nextAction: string; }

export type DecisionAction =
  | "approve"
  | "publish"
  | "needs_edit"
  | "pause"
  | "reject"
  | "resolve"
  | "close"
  | "escalate"
  | "refund_full"
  | "refund_partial"
  | "settlement_release"
  | "settlement_hold"
  | "request_creator_response"
  | "warn_user"
  | "media"
  | "comment"
  | "report"
  | "request"
  | "evidence"
  | "milestone"
  | "reply"
  | "manual_register"
  | "manual_order"
  | "order_approve"
  | "delegate_user_action"
  | "bulk_update"
  | "export_data"
  | "note";


export interface AdminConversationDelivery {
  id: string;
  messageId: string;
  channel: AdminChannel;
  recipient: string;
  recipientPhone?: string;
  recipientEmail?: string;
  status: AdminDeliveryStatus;
  queuedAt: string;
  queuedAtIso?: string;
  sentAt?: string;
  sentAtIso?: string;
  deliveredAt?: string;
  deliveredAtIso?: string;
  readAt?: string;
  readAtIso?: string;
  failedReason?: string;
}

export interface AdminConversationMessage {
  id: string;
  conversationId?: string;
  communicationId?: string;
  deliveryIds?: string[];
  createdAtIso?: string;
  readAt?: string;
  readAtIso?: string;
  author: string;
  role: "user" | "creator" | "admin" | "system" | "finance";
  audience: AdminAudience;
  intent: AdminCommunicationIntent;
  subject: string;
  body: string;
  publicReason?: string;
  privateNote?: string;
  createdAt: string;
  channels: AdminChannel[];
  deliveryStatus: AdminDeliveryStatus;
  unreadByAdmin?: boolean;
  unreadByUser?: boolean;
}

export interface AdminConversation {
  id: string;
  recordId: string;
  userName: string;
  userPhone?: string;
  userEmail?: string;
  topic: string;
  type: "ticket" | "request" | "report" | "refund" | "order" | "general";
  status: "open" | "answered" | "waiting_user" | "waiting_team" | "escalated" | "closed";
  assignedTo: string;
  escalationTarget?: AdminEscalationTarget;
  lastUserMessageAt?: string;
  lastAdminReplyAt?: string;
  lastAdminReplyAtIso?: string;
  unreadByAdmin: boolean;
  unreadByUser: boolean;
  needsAdminReply: boolean;
  slaDueAt?: string;
  slaStatus: AdminSlaStatus;
  responsePriority: AdminPriority;
  messages: AdminConversationMessage[];
  deliveries: AdminConversationDelivery[];
}

export interface AdminMessage {
  id: string;
  conversationId?: string;
  communicationId?: string;
  createdAtIso?: string;
  deliveredAtIso?: string;
  readAtIso?: string;
  author: string;
  role: "user" | "creator" | "admin" | "system" | "finance";
  body: string;
  createdAt: string;
  attachments?: string[];
  internal?: boolean;
  deliveredToUser?: boolean;
  channels?: AdminChannel[];
  publicReason?: string;
  deliveryStatus?: AdminDeliveryStatus;
  deliveredAt?: string;
  readAt?: string;
  unreadByUser?: boolean;
  unreadByAdmin?: boolean;
}

export interface AdminMedia {
  id: string;
  title: string;
  kind: "cover" | "gallery" | "banner" | "og" | "demo" | "receipt" | "contract";
  url: string;
  status: MediaStatus;
  source: string;
  reportedCount: number;
  riskFlags: string[];
  note: string;
}

export interface AdminComment {
  id: string;
  entityId: string;
  entityTitle: string;
  author: string;
  body: string;
  status: CommentStatus;
  reports: number;
  createdAt: string;
  riskFlags: string[];
}

export interface AdminReport {
  id: string;
  type: string;
  reporter: string;
  targetId: string;
  targetTitle: string;
  body: string;
  status: ReportStatus;
  priority: AdminPriority;
  createdAt: string;
  lastUserReplyAt?: string;
  lastAdminReplyAt?: string;
  unreadByAdmin?: boolean;
  unreadByUser?: boolean;
  publicResponse?: string;
}

export interface UserRequest {
  id: string;
  type: "buy" | "info" | "price" | "shipping" | "support" | "callback" | "refund";
  user: string;
  body: string;
  status: RequestStatus;
  createdAt: string;
  assignedTo?: string;
  lastUserReplyAt?: string;
  lastAdminReplyAt?: string;
  unreadByAdmin?: boolean;
  unreadByUser?: boolean;
  publicResponse?: string;
}

export interface EvidenceItem {
  id: string;
  title: string;
  kind: "image" | "receipt" | "contract" | "identity" | "bank" | "demo" | "milestone" | "shipping";
  status: EvidenceStatus;
  note: string;
}

export interface HamrahiGift {
  id: string;
  title: string;
  amount: string;
  capacity: string;
  delivered: number;
  status: "active" | "draft" | "paused" | "fulfilled";
}

export interface MilestoneItem {
  id: string;
  title: string;
  percent: number;
  status: MilestoneStatus;
  evidence: string;
}

export interface RelatedItem {
  id: string;
  section: AdminSection;
  title: string;
  status: AdminStatus;
}

export interface AdminRecord {
  id: string;
  section: AdminSection;
  type: string;
  title: string;
  summary: string;
  description: string;
  status: AdminStatus;
  priority: AdminPriority;
  riskLevel: "کم" | "متوسط" | "زیاد" | "بحرانی";
  owner: string;
  assignee: string;
  category: string;
  amount?: string;
  progress?: number;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  riskFlags: string[];
  nextStep: string;
  content: Record<string, string | number>;
  media: AdminMedia[];
  comments: AdminComment[];
  reports: AdminReport[];
  requests: UserRequest[];
  messages: AdminMessage[];
  evidence: EvidenceItem[];
  gifts: HamrahiGift[];
  milestones: MilestoneItem[];
  related: RelatedItem[];
  internalNotes: string[];
  publicResponseTemplate: string;
  lastUserReplyAt?: string;
  lastAdminReplyAt?: string;
  unreadByAdmin?: boolean;
  unreadByUser?: boolean;
  needsAdminReply?: boolean;
  slaDueAt?: string;
  responsePriority?: AdminPriority;
  revisions?: AdminRevision[];
  notifications?: AdminNotification[];
  communications?: AdminUserCommunication[];
  roleRules?: AdminRoleRule[];
  userProfiles?: AdminUserProfile[];
  violations?: AdminViolation[];
  taxonomy?: AdminTaxonomyItem[];
  landingSlots?: AdminLandingSlot[];
  metrics?: AdminMetric[];
  shares?: AdminShareLink[];
  textTemplates?: AdminTextTemplate[];
  delayPlans?: AdminDelayPlan[];
  arbitrationCases?: AdminArbitrationCase[];
  contracts?: AdminContractItem[];
  financePolicies?: AdminFinancePolicy[];
  exportJobs?: AdminExportJob[];
  submissionForms?: AdminSubmissionForm[];
  fileReviews?: AdminFileReview[];
  preparedTemplates?: AdminPreparedTemplate[];
  slaRules?: AdminSlaRule[];
  entityRelations?: AdminEntityRelation[];
  fraudSignals?: AdminFraudSignal[];
  bulkOperations?: AdminBulkOperation[];
  needMerges?: AdminNeedMerge[];
  manualLinks?: AdminManualLink[];
  promotionPlacements?: AdminPromotionPlacement[];
  creatorFinanceReports?: AdminCreatorFinanceReport[];
  trustScorecards?: AdminTrustScorecard[];
  userDelegateActions?: AdminUserDelegateAction[];
  manualRegistrations?: AdminManualUserRegistration[];
  manualOrders?: AdminManualOrder[];
  orderApprovals?: AdminOrderApproval[];
  mvpFunnels?: AdminMvpFunnel[];
  conversations?: AdminConversation[];
  lastUserMessageAt?: string;
  slaStatus?: AdminSlaStatus;
  escalationTarget?: AdminEscalationTarget;
  userPhone?: string;
  userEmail?: string;
  lastAdminReplyAtIso?: string;
}

export interface AdminDecisionLog {
  id: string;
  recordId: string;
  recordTitle: string;
  section: AdminSection;
  actor: string;
  action: DecisionAction;
  from?: string;
  to?: string;
  reason: string;
  createdAt: string;
  createdAtIso?: string;
  audience: AdminAudience;
  publicReason?: string;
  privateReason?: string;
  channels?: string[];
}

export interface AdminKpi {
  label: string;
  value: string;
  helper: string;
  tone: "purple" | "amber" | "green" | "blue" | "rose" | "slate";
}

export interface AdminSectionConfig {
  id: AdminSection;
  label: string;
  labelEn: string;
  group: string;
  icon: string;
}

export interface AdminStore {
  records: AdminRecord[];
  logs: AdminDecisionLog[];
}
