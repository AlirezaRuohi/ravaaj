import type { AdminSession } from "@/lib/auth/admin-auth";
import type { RavajTemplateDb } from "@/app/api/admin/_mock/ravaj-template-db";

export type PermissionMode = "read" | "create" | "update" | "delete" | "sensitive" | "manage";

export type PermissionCheck = {
  ok: boolean;
  status: 403;
  error: string;
  required: string[];
  role?: string;
};

type RoutePolicy = {
  title: string;
  entity: keyof RavajTemplateDb | "serviceRequests" | "monitoring" | "inbox";
  read: string[];
  create?: string[];
  update?: string[];
  delete?: string[];
  sensitive?: string[];
  manage?: string[];
};

const ROLE_DEFAULT_PERMISSIONS: Record<string, string[]> = {
  super_admin: ["*"],
  "super admin": ["*"],
  "سوپر ادمین": ["*"],
  admin: ["queues.view", "view.analytics.products", "view.audience.products", "products.*", "needs.*", "ideas.*", "campaigns.view", "users.view", "users.credentials_reset", "organizations.view", "comments.*", "tickets.manage", "inbox.view", "inbox.manage", "inbox.reply", "services.manage", "complaints.manage", "reports.view", "audit.view", "articles.view", "articles.manage", "articles.publish", "monitoring.view", "monitoring.review"],
  "ادمین عملیات": ["system_status.view", "monitoring.view", "monitoring.view_ip", "monitoring.review", "queues.view", "audit.view", "reports.view"],
  "ادمین محتوا": ["queues.view", "view.analytics.products", "view.audience.products", "products.*", "product_media.*", "media.*", "comments.*", "needs.*", "ideas.*", "campaigns.view", "organizations.view", "reports.view", "articles.view", "articles.manage", "articles.publish"],
  "ادمین کمپین": ["queues.view", "campaigns.*", "products.view", "needs.view", "ideas.view", "organizations.view", "payments.view", "refunds.update", "settlements.view", "reports.view"],
  "ادمین مالی": ["queues.view", "payments.*", "manual_payments.*", "manualPayments.*", "refunds.*", "settlements.*", "reconciliation.*", "ledger.*", "campaigns.view", "users.view", "organizations.view", "organizations.manage_payout", "reports.financial", "audit.view"],
  "ادمین احراز و اعتماد": ["queues.view", "monitoring.view", "monitoring.review", "organizations.*", "evidence.*", "trust.*", "risk.*", "risks.*", "comments.view", "complaints.view", "users.view", "audit.view"],
  "ادمین پشتیبانی": ["queues.view", "tickets.*", "tickets.manage", "inbox.view", "inbox.manage", "inbox.reply", "services.manage", "complaints.*", "comments.view", "comments.hide", "comments.redact", "comments.remove", "users.view", "organizations.view", "users.assisted_action", "communications.send_single", "messages.view_sensitive"],
  "ادمین رشد و لانچ": ["growth.*", "banners.*", "promotions.*", "communications.*", "today.*", "badges.view", "tags.*", "reports.view", "articles.view", "articles.manage"],
  "تحلیل‌گر": ["reports.view", "view.analytics.products", "view.audience.products", "products.view", "needs.view", "ideas.view", "campaigns.view", "users.view", "organizations.view"],
  "ممیز/Auditor": ["audit.*", "audit.view", "audit.view_sensitive", "sensitive_logs.view", "reports.view"],
};

export const ROUTE_POLICIES: Record<string, RoutePolicy> = {
  "deletion-archive": { title: "بایگانی حذف‌شده‌ها", entity: "auditLogs", read: ["products.view", "media.view", "product_media.view", "users.view", "comments.view", "tickets.manage", "complaints.view", "complaints.manage", "needs.view", "ideas.view", "campaigns.view", "growth.manage", "tags.manage"], delete: ["products.delete", "media.delete", "users.delete", "comments.remove", "comments.redact", "tickets.manage", "complaints.decide", "needs.approve", "ideas.approve", "campaigns.manage_status", "growth.manage", "tags.manage"] },
  admins: { title: "مدیریت ادمین‌ها", entity: "admins", read: ["admins.manage"], create: ["admins.manage"], update: ["admins.manage"], delete: ["admins.manage"], sensitive: ["admins.manage"] },
  monitoring: { title: "مانیتورینگ و هشدار تقلب", entity: "monitoring", read: ["monitoring.view"], update: ["monitoring.review"] },
  "system-status": { title: "وضعیت سرویس‌ها", entity: "incidents", read: ["system_status.view"] },
  queues: { title: "صف‌های کاری", entity: "reviewQueues", read: ["queues.view"], update: ["queues.assign", "queues.lock"] },
  // Article permissions are separate from product editing. Entity is a legacy generic-admin typing key.
  articles: { title: "مقالات مجله", entity: "products", read: ["articles.view", "articles.manage"], create: ["articles.manage"], update: ["articles.manage"], delete: ["articles.manage"] },
  products: { title: "محصولات", entity: "products", read: ["products.view"], create: ["products.create_on_behalf", "products.edit_review"], update: ["products.edit_review", "products.approve", "products.reject", "products.pause"], delete: ["products.reject", "products.delete"] },
  "product-edits": { title: "درخواست ویرایش محتوا", entity: "productEditRequests", read: ["products.view", "products.edit_review"], update: ["products.edit_review"] },
  media: { title: "رسانه‌ها", entity: "mediaAssets", read: ["product_media.view", "product_media.approve", "media.view"], create: ["evidence.upload", "product_media.set_cover", "media.upload"], update: ["product_media.approve", "product_media.reject", "product_media.hide"], delete: ["product_media.hide", "media.delete"] },
  needs: { title: "نیازها", entity: "needs", read: ["needs.view"], create: ["needs.approve", "needs.create"], update: ["needs.approve", "needs.merge"], delete: ["needs.remove", "needs.approve"] },
  ideas: { title: "ایده‌ها", entity: "ideas", read: ["ideas.view"], create: ["ideas.approve", "ideas.create"], update: ["ideas.approve", "ideas.convert_campaign"], delete: ["ideas.remove", "ideas.approve"] },
  campaigns: { title: "کمپین‌ها", entity: "campaigns", read: ["campaigns.view"], create: ["campaigns.approve", "campaigns.manage_status"], update: ["campaigns.approve", "campaigns.activate_payment", "campaigns.pause", "campaigns.manage_status"], delete: ["campaigns.pause", "campaigns.delete"] },
  users: { title: "کاربران", entity: "users", read: ["users.view"], create: ["users.edit", "users.create"], update: ["users.edit", "users.suspend", "users.assisted_action"], delete: ["users.delete"] },
  "creator-verifications": { title: "درخواست‌های احراز و تسویه", entity: "organizations", read: ["organizations.verify", "organizations.manage_payout"], update: ["organizations.verify", "organizations.manage_payout"] },
  organizations: { title: "سازمان‌ها", entity: "organizations", read: ["organizations.view"], create: [], update: ["organizations.verify", "organizations.manage_payout", "organizations.restrict"], delete: [] },
  comments: { title: "کامنت و پاسخ", entity: "comments", read: ["comments.view", "comments.hide", "comments.redact"], create: ["comments.create", "comments.hide", "comments.redact"], update: ["comments.hide", "comments.redact", "comments.remove"], delete: ["comments.remove"] },
  signals: { title: "سیگنال‌ها", entity: "signals", read: ["signals.view"], update: ["signals.invalidate"] },
  messages: { title: "پیام‌ها", entity: "messageThreads", read: ["messages.view_sensitive"], update: ["messages.redact", "messages.lock_thread"] },
  services: { title: "خدمات", entity: "serviceRequests", read: ["services.view", "services.manage"], create: ["services.manage"], update: ["services.manage"], manage: ["services.manage"] },
  tickets: { title: "تیکت‌ها", entity: "tickets", read: ["tickets.manage"], create: ["tickets.manage"], update: ["tickets.manage"], delete: ["tickets.manage"] },
  // Admin inbox for public contact-form messages. Read-only for most roles;
  // status changes, notes, drafts and email sends require inbox.manage/reply.
  inbox: { title: "صندوق پیام‌ها", entity: "inbox", read: ["inbox.view", "tickets.manage"], create: ["inbox.manage"], update: ["inbox.manage"], delete: [] },
  complaints: { title: "شکایت‌ها", entity: "complaints", read: ["complaints.view", "complaints.manage"], update: ["complaints.manage", "complaints.decide"], delete: ["complaints.decide"] },
  evidence: { title: "Evidence Vault", entity: "evidenceVault", read: ["evidence.view"], create: ["evidence.upload"], update: ["evidence.upload"], delete: ["evidence.upload"] },
  risks: { title: "Trust & Safety", entity: "riskFlags", read: ["risk.manage", "trust.flag", "trust_badges.manage"], create: ["risk.manage", "trust.flag"], update: ["risk.manage", "trust.flag"], delete: ["risk.manage"] },
  payments: { title: "پرداخت‌ها", entity: "payments", read: ["payments.view"], create: ["payments.manual_create"], update: ["payments.verify", "payments.flag", "payments.refund"], delete: ["payments.flag"] },
  "payment-gateways": { title: "درگاه‌های پرداخت", entity: "systemSettings", read: ["settings.manage"], create: ["settings.manage"], update: ["settings.manage"], delete: ["settings.manage"], sensitive: ["settings.manage"] },
  "rawag-plus": { title: "رواج پلاس", entity: "systemSettings", read: ["settings.manage"], update: ["settings.manage"], sensitive: ["settings.manage"] },
  "manual-payments": { title: "پرداخت دستی", entity: "manualPayments", read: ["payments.view", "manualPayments.view", "manual_payments.view"], create: ["payments.manual_create", "manualPayments.create", "manual_payments.create"], update: ["payments.verify", "payments.flag", "manualPayments.verify", "manual_payments.verify"], delete: ["payments.flag"] },
  refunds: { title: "Refund", entity: "refunds", read: ["payments.view", "refunds.update"], create: ["payments.refund", "refunds.update"], update: ["payments.refund", "refunds.update"], delete: ["refunds.update"] },
  settlements: { title: "تسویه‌ها", entity: "settlements", read: ["settlements.view", "settlements.approve", "settlements.pay"], update: ["settlements.approve", "settlements.pause", "settlements.pay", "settlements.reverse"], delete: ["settlements.reverse"] },
  reconciliation: { title: "مغایرت مالی", entity: "reconciliationCases", read: ["payments.view", "reports.financial", "reconciliation.view"], update: ["payments.verify", "reconciliation.manage"] },
  ledger: { title: "Ledger مالی", entity: "ledgerEntries", read: ["reports.financial", "ledger.view", "payments.view"], update: ["ledger.manage"] },
  communications: { title: "ارتباطات", entity: "communicationCampaigns", read: ["communications.send_single", "communications.send_bulk", "communications.approve_campaign"], create: ["communications.send_bulk"], update: ["communications.approve_campaign", "communications.send_bulk"], delete: ["communications.approve_campaign"] },
  badges: { title: "نشان‌ها", entity: "badges", read: ["badges.grant", "badges.revoke", "trust_badges.manage", "badges.view"], create: ["badges.grant"], update: ["badges.grant", "badges.revoke", "trust_badges.manage"], delete: ["badges.revoke"] },
  tags: { title: "تگ‌ها", entity: "tags", read: ["growth.manage", "tags.manage"], create: ["growth.manage", "tags.manage"], update: ["growth.manage", "tags.manage"], delete: ["growth.manage", "tags.manage"] },
  banners: { title: "بنرها", entity: "banners", read: ["banners.manage", "growth.manage"], create: ["banners.manage"], update: ["banners.manage"], delete: ["banners.manage"] },
  today: { title: "صفحه امروز", entity: "todayItems", read: ["growth.manage", "today.manage"], create: ["growth.manage", "today.manage"], update: ["growth.manage", "today.manage"], delete: ["growth.manage", "today.manage"] },
  "weekly-discovery": { title: "جعبه کشف هفتگی", entity: "todayItems", read: ["growth.manage", "today.manage"], create: ["growth.manage", "today.manage"], update: ["growth.manage", "today.manage"], delete: ["growth.manage", "today.manage"] },
  promotions: { title: "پروموشن", entity: "promotions", read: ["promotions.manage", "growth.manage"], create: ["promotions.manage"], update: ["promotions.manage"], delete: ["promotions.manage"] },
  approvals: { title: "تأیید دوم", entity: "approvals", read: ["roles.manage", "settings.manage", "payments.refund", "settlements.pay", "campaigns.manage_status"], update: ["roles.manage", "settings.manage", "payments.refund", "settlements.pay", "campaigns.manage_status"] },
  audit: { title: "Audit Log", entity: "auditLogs", read: ["audit.view"], sensitive: ["audit.view_sensitive"], delete: ["*"] },
  "sensitive-logs": { title: "Sensitive View Log", entity: "sensitiveViewLogs", read: ["audit.view_sensitive"], sensitive: ["audit.view_sensitive"] },
  roles: { title: "نقش‌ها و دسترسی‌ها", entity: "roles", read: ["roles.manage"], create: ["roles.manage"], update: ["roles.manage"], delete: ["roles.manage"] },
  settings: { title: "تنظیمات", entity: "systemSettings", read: ["settings.manage"], update: ["settings.manage"], sensitive: ["settings.manage"] },
  reports: { title: "گزارش‌ساز", entity: "reports", read: ["reports.view", "reports.financial"], create: ["reports.export"], update: ["reports.export"], sensitive: ["reports.financial"] },
  incidents: { title: "Incident Response", entity: "incidents", read: ["settings.manage", "audit.view", "risk.manage"], create: ["settings.manage", "risk.manage"], update: ["settings.manage", "risk.manage"] },
};

const EXTRA_ENTITY_TO_SLUG: Partial<Record<keyof RavajTemplateDb, string>> = {
  admins: "roles",
  productVersions: "products",
  campaignRewards: "campaigns",
  campaignMilestones: "campaigns",
  supporters: "campaigns",
  commentReports: "comments",
  adminDecisions: "audit",
  entityConnections: "products",
  savedViews: "reports",
  featureFlags: "settings",
  events: "audit",
  stateMachines: "settings",
  messageTemplates: "communications",
};

export const ENTITY_TO_SLUG = {
  ...Object.fromEntries(Object.entries(ROUTE_POLICIES).map(([slug, policy]) => [policy.entity, slug])),
  ...EXTRA_ENTITY_TO_SLUG,
} as Partial<Record<keyof RavajTemplateDb, string>>;

const OPERATION_PERMISSIONS: Record<string, string[]> = {
  registerSupport: ["payments.manual_create", "payments.verify"],
  adjustCredit: ["users.edit"],
  updateUserProfile: ["users.edit", "users.assisted_action"],
  sendNotification: ["communications.send_single", "tickets.manage"],
  confirmExternalRefund: ["payments.refund"],
};

type EntityActionPermission = { required: string[]; mode: "any" | "all" };

const ENTITY_ACTION_PERMISSIONS: Partial<Record<keyof RavajTemplateDb, Record<string, EntityActionPermission>>> = {
  payments: {
    refund: { required: ["payments.refund"], mode: "all" },
    fail: { required: ["payments.flag"], mode: "all" },
  },
  manualPayments: {
    verify: { required: ["payments.verify"], mode: "all" },
    link: { required: ["payments.verify"], mode: "all" },
    suspicious: { required: ["payments.flag"], mode: "all" },
  },
  refunds: {
    review: { required: ["refunds.update"], mode: "all" },
    approve: { required: ["payments.refund"], mode: "all" },
    complete: { required: ["payments.refund"], mode: "all" },
    reject: { required: ["refunds.update"], mode: "all" },
  },
  reconciliationCases: {
    match: { required: ["reconciliation.manage"], mode: "all" },
    investigate: { required: ["reconciliation.manage"], mode: "all" },
    close: { required: ["reconciliation.manage"], mode: "all" },
  },
  ledgerEntries: {
    post: { required: ["ledger.manage"], mode: "all" },
    void: { required: ["ledger.manage"], mode: "all" },
  },
  users: {
    activate: { required: ["users.edit"], mode: "all" },
    suspend: { required: ["users.suspend"], mode: "all" },
    ban: { required: ["users.suspend"], mode: "all" },
  },
  organizations: {
    verify: { required: ["organizations.verify"], mode: "all" },
    verify_settlement: { required: ["organizations.manage_payout"], mode: "all" },
    reject_settlement: { required: ["organizations.manage_payout"], mode: "all" },
    restrict: { required: ["organizations.restrict"], mode: "all" },
    activate: { required: ["organizations.restrict"], mode: "all" },
  },
};

const GENERIC_ADMIN_ACTION_ENTITIES = new Set<keyof RavajTemplateDb>([
  "reviewQueues", "products", "productEditRequests", "mediaAssets", "needs", "ideas",
  "campaigns", "users", "organizations", "comments", "signals", "messageThreads", "tickets",
  "complaints", "evidenceVault", "riskFlags", "payments", "manualPayments", "refunds",
  "reconciliationCases", "ledgerEntries", "communicationCampaigns", "badges", "tags",
  "banners", "todayItems", "promotions", "incidents",
]);

function roleKey(role?: string | null) {
  return String(role ?? "").trim();
}

export function isSuperAdmin(
  session: Pick<AdminSession, "role"> | null | undefined,
): boolean {
  const normalizedRole = roleKey(session?.role)
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return normalizedRole === "super_admin" || normalizedRole === "سوپر_ادمین";
}

function unique(values: string[]) {
  return Array.from(new Set(values.filter(Boolean)));
}

const DENY_PERMISSION = "__admin_route_not_allowed__";

export function permissionsForSession(session: Pick<AdminSession, "role" | "permissions"> | null | undefined): string[] {
  if (!session) return [];
  const role = roleKey(session.role);
  const normalized = role.toLowerCase().replace(/[\s_]+/g, "_");
  return unique([...(ROLE_DEFAULT_PERMISSIONS[role] ?? ROLE_DEFAULT_PERMISSIONS[normalized] ?? []), ...(session.permissions ?? [])]);
}

export function hasPermission(session: Pick<AdminSession, "role" | "permissions"> | null | undefined, required: string | string[]): boolean {
  const requirements = (Array.isArray(required) ? required : [required]).map((value) => value.trim()).filter(Boolean);
  // Permission checks must fail closed. An empty requirement list usually means
  // a route/entity was not mapped, not that every admin should be allowed.
  if (!requirements.length || requirements.includes(DENY_PERMISSION)) return false;
  const permissions = permissionsForSession(session);
  if (permissions.includes("*")) return true;
  return requirements.some((need) => {
    if (permissions.includes(need)) return true;
    const [scope] = need.split(".");
    if (permissions.includes(`${scope}.*`)) return true;
    return permissions.some((perm) => {
      if (!perm.endsWith(".*")) return false;
      const prefix = perm.slice(0, -2);
      return need === prefix || need.startsWith(`${prefix}.`);
    });
  });
}

export function hasEveryPermission(
  session: Pick<AdminSession, "role" | "permissions"> | null | undefined,
  required: string[],
): boolean {
  return required.length > 0 && required.every((permission) => hasPermission(session, permission));
}

export function requiredPermissionsForSlug(slug: string | undefined, mode: PermissionMode = "read"): string[] {
  if (!slug) return [DENY_PERMISSION];
  const policy = ROUTE_POLICIES[slug];
  if (!policy) return [DENY_PERMISSION];
  const permissions = policy[mode] ?? policy.read;
  return permissions.length ? permissions : [DENY_PERMISSION];
}

export function canAccessAdminRoute(session: AdminSession | null | undefined, slug?: string, mode: PermissionMode = "read") {
  if (!slug) return Boolean(session);
  const required = requiredPermissionsForSlug(slug, mode);
  return hasPermission(session, required);
}

export function allowedAdminSlugs(session: AdminSession | null | undefined): string[] {
  if (!session) return [];
  return Object.keys(ROUTE_POLICIES).filter((slug) => canAccessAdminRoute(session, slug, "read"));
}

export function denied(required: string[], session?: AdminSession | null): PermissionCheck {
  return {
    ok: false,
    status: 403,
    error: "دسترسی این عملیات برای نقش فعلی شما مجاز نیست.",
    required,
    role: session?.role,
  };
}

export function checkSlugAccess(session: AdminSession | null | undefined, slug: string | undefined, mode: PermissionMode = "read"): true | PermissionCheck {
  const required = requiredPermissionsForSlug(slug, mode);
  if (hasPermission(session, required)) return true;
  return denied(required, session ?? null);
}

export function modeForHttp(method: string): PermissionMode {
  if (method === "POST") return "create";
  if (method === "PATCH" || method === "PUT") return "update";
  if (method === "DELETE") return "delete";
  return "read";
}

export function requiredForOperation(op: string): string[] {
  return OPERATION_PERMISSIONS[op] ?? ["settings.manage"];
}

export function checkOperationAccess(session: AdminSession | null | undefined, op: string): true | PermissionCheck {
  const required = requiredForOperation(op);
  if (hasPermission(session, required)) return true;
  return denied(required, session ?? null);
}

export function isKnownAdminEntity(entity: unknown): entity is keyof RavajTemplateDb {
  return typeof entity === "string" && Object.prototype.hasOwnProperty.call(ENTITY_TO_SLUG, entity);
}

export function isGenericAdminActionEntity(entity: unknown): entity is keyof RavajTemplateDb {
  return isKnownAdminEntity(entity) && GENERIC_ADMIN_ACTION_ENTITIES.has(entity);
}

export function permissionRequirementForEntityAction(
  entity: keyof RavajTemplateDb | string | undefined,
  decisionType?: string,
): EntityActionPermission {
  if (!isGenericAdminActionEntity(entity)) return { required: [DENY_PERMISSION], mode: "all" };
  const decision = String(decisionType ?? "").trim().toLowerCase();
  const specialized = ENTITY_ACTION_PERMISSIONS[entity]?.[decision];
  if (specialized) return specialized;
  const slug = ENTITY_TO_SLUG[entity];
  const destructive = decision.includes("delete") || decision.includes("remove");
  return { required: requiredPermissionsForSlug(slug, destructive ? "delete" : "update"), mode: "any" };
}

export function checkEntityActionAccess(session: AdminSession | null | undefined, entity: keyof RavajTemplateDb | string | undefined, decisionType?: string): true | PermissionCheck {
  const requirement = permissionRequirementForEntityAction(entity, decisionType);
  const allowed = requirement.mode === "all"
    ? hasEveryPermission(session, requirement.required)
    : hasPermission(session, requirement.required);
  return allowed ? true : denied(requirement.required, session ?? null);
}

export function filterDbByPermissions<T extends Partial<RavajTemplateDb>>(db: T, session: AdminSession): Partial<T> {
  if (hasPermission(session, "*")) return db;
  const filtered: Partial<T> = {};
  for (const [key, value] of Object.entries(db) as Array<[keyof T, unknown]>) {
    const slug = ENTITY_TO_SLUG[key as keyof RavajTemplateDb];
    if (slug && canAccessAdminRoute(session, slug, "read")) {
      (filtered as Record<string, unknown>)[String(key)] = value;
    }
  }
  return filtered;
}

export function accessSummary(session: AdminSession) {
  return {
    admin: {
      id: session.adminId,
      name: session.name,
      email: session.email,
      role: session.role,
    },
    permissions: permissionsForSession(session),
    allowedSlugs: allowedAdminSlugs(session),
  };
}
