import type { EntityKind, RavajTemplateDb } from "../_data/ravaj-template-db";

export type AdminRouteConfig = {
  slug: string;
  entity: EntityKind | "blogArticle" | "serviceRequests" | "monitoring";
  title: string;
  singular: string;
  description: string;
  group: "عملیات" | "موجودیت‌ها" | "مالی" | "اعتماد و پشتیبانی" | "رشد" | "سیستم";
  badge?: string;
  primaryAction?: string;
  critical?: boolean;
};

export const adminRoutes: AdminRouteConfig[] = [
  { slug: "backups", entity: "auditLogs", title: "بکاپ و بازیابی", singular: "بکاپ", description: "مدیریت اختصاصی پشتیبان‌گیری رمزگذاری‌شده و کنترل بازیابی", group: "سیستم", badge: "مالک", critical: true },
  { slug: "deletion-archive", entity: "auditLogs", title: "بایگانی حذف‌شده‌ها", singular: "مورد حذف‌شده", description: "بایگانی دو مرحله‌ای با شمارنده دسته‌ها، بازیابی و حذف دائمی کنترل‌شده", group: "سیستم" },
  { slug: "monitoring", entity: "monitoring", title: "مانیتورینگ و هشدار تقلب", singular: "هشدار", description: "ثبت‌نام، ورود، ارسال درخواست و الگوهای مشکوک رأی‌گیری", group: "عملیات" },
  { slug: "system-status", entity: "incidents", title: "وضعیت سرویس‌ها", singular: "سرویس", description: "مانیتورینگ زنده سرویس‌ها، خطاها، Alertها، Jobها و Cronهای عملیاتی", group: "عملیات", badge: "Live", critical: true },
  { slug: "admins", entity: "admins", title: "مدیریت ادمین‌ها", singular: "ادمین", description: "ساخت و مدیریت حساب‌های مستقل پنل، نقش، وضعیت و ورود دومرحله‌ای", group: "سیستم", badge: "فقط سوپرادمین" },
  { slug: "services", entity: "serviceRequests", title: "خدمات", singular: "درخواست خدمات", description: "درخواست‌های ثبت‌شده و زمان‌های مشاوره قابل انتخاب کاربران", group: "عملیات" },
  { slug: "queues", entity: "reviewQueues", title: "صف‌های کاری", singular: "آیتم صف", description: "تخصیص مسئول، مهلت رسیدگی، قفل پرونده، ارجاع و کارهای فوری", group: "عملیات", badge: "P0", primaryAction: "تخصیص آیتم" },
  { slug: "articles", entity: "blogArticle", title: "مقالات مجله", singular: "مقاله", description: "مدیریت نوشته‌های مجله، ویرایش، انتشار و بایگانی بدون خروج از پنل اصلی", group: "رشد", primaryAction: "مقاله جدید" },
  { slug: "products", entity: "products", title: "محصولات", singular: "محصول", description: "بررسی انتشار، رسانه‌ها، پرداخت خارج از رواج، تگ‌ها، اتصال‌ها و سابقه تصمیم‌ها", group: "موجودیت‌ها", badge: "بررسی", primaryAction: "ثبت محصول برای کاربر یا سازمان" },
  { slug: "product-edits", entity: "productEditRequests", title: "درخواست ویرایش محتوا", singular: "درخواست ویرایش", description: "بررسی تغییرات محصولات، نیازها و همراهی‌های منتشرشده پیش از اعمال عمومی", group: "موجودیت‌ها", primaryAction: "بررسی Diff" },
  { slug: "media", entity: "mediaAssets", title: "رسانه‌ها", singular: "رسانه", description: "عکس، ویدیو، دمو، فایل و Evidence با Review مستقل", group: "موجودیت‌ها", primaryAction: "بررسی رسانه" },
  { slug: "needs", entity: "needs", title: "نیازها", singular: "نیاز", description: "مسئله‌های واقعی کاربران، زمینه و تجربه مسئله، راه‌حل‌های فعلی، انتظار از راه‌حل، سیگنال‌ها و اتصال به محصول یا همراهی", group: "موجودیت‌ها", primaryAction: "ثبت نیاز" },
  { slug: "campaigns", entity: "campaigns", title: "همراهی‌ها", singular: "همراهی", description: "پاداش‌ها، پرداخت‌ها، همراهان، نقطه‌های عطف، بازپرداخت، تسویه و وضعیت اعتماد", group: "موجودیت‌ها", badge: "مالی", primaryAction: "ثبت همراهی", critical: true },
  { slug: "users", entity: "users", title: "کاربران", singular: "کاربر", description: "همه افراد رواج؛ هر کاربر می‌تواند محصول، نیاز یا همراهی ایجاد کند و نقش سازنده جداگانه‌ای وجود ندارد.", group: "موجودیت‌ها" },
  { slug: "creator-verifications", entity: "organizations", title: "درخواست‌های احراز و تسویه", singular: "درخواست احراز", description: "بررسی احراز سازنده و حساب تسویه", group: "اعتماد و پشتیبانی", badge: "احراز" },
  { slug: "organizations", entity: "organizations", title: "سازمان‌ها", singular: "سازمان", description: "Workspaceهای شرکتی شامل استارتاپ، شرکت، برند و تیم؛ اعضا، احراز و حساب تسویه در سطح سازمان مدیریت می‌شود.", group: "موجودیت‌ها" },
  { slug: "comments", entity: "comments", title: "کامنت و پاسخ", singular: "کامنت", description: "ثبت، ویرایش، تأیید، پنهان‌سازی، حذف، ویرایش امن، هشدار و تبدیل به تیکت", group: "اعتماد و پشتیبانی", badge: "جدید", primaryAction: "ثبت کامنت" },
  { slug: "signals", entity: "signals", title: "سیگنال‌ها", singular: "سیگنال", description: "علاقه، ذخیره، دنبال‌کردن، تمایل به تست و شناسایی سیگنال‌های غیرواقعی", group: "اعتماد و پشتیبانی" },
  { slug: "messages", entity: "messageThreads", title: "پیام‌ها و درخواست خرید", singular: "پیام", description: "مشاهده محدود، Redaction، قفل مکالمه و پرداخت خارج از رواج", group: "اعتماد و پشتیبانی", critical: true },
  { slug: "tickets", entity: "tickets", title: "تیکت‌ها", singular: "تیکت", description: "ورودی، خروجی، SLA، نیاز به پاسخ، مدرک و پرونده مرتبط", group: "اعتماد و پشتیبانی" },
  { slug: "complaints", entity: "complaints", title: "شکایت و گزارش تخلف", singular: "شکایت", description: "Evidence، داوری داخلی، Enforcement، Refund و توقف تسویه", group: "اعتماد و پشتیبانی", badge: "SLA" },
  { slug: "evidence", entity: "evidenceVault", title: "مخزن مدارک", singular: "مدرک", description: "رسید، قرارداد، شبا، دمو، شکایت، نقطه عطف و سطح محرمانگی", group: "اعتماد و پشتیبانی", critical: true },
  { slug: "risks", entity: "riskFlags", title: "اعتماد و ایمنی", singular: "پرچم ریسک", description: "رفتار مشکوک، پرداخت خارج از رواج، رسانه مشکوک، بازپرداخت بالا و کاربر یا سازمان پرریسک", group: "اعتماد و پشتیبانی", badge: "ریسک" },
  { slug: "payments", entity: "payments", title: "پرداخت‌ها", singular: "پرداخت", description: "درگاه، وضعیت، Reconciliation، اثر روی همراهی و ریسک مالی", group: "مالی", critical: true },
  { slug: "payment-gateways", entity: "systemSettings", title: "درگاه‌های پرداخت", singular: "درگاه", description: "فعال‌سازی Provider، دسترسی کاربران منتخب و ترتیب نمایش در پرداخت", group: "مالی", badge: "جدید", critical: true },
  { slug: "rawag-plus", entity: "systemSettings", title: "رواج پلاس", singular: "تنظیم Plus", description: "قیمت، Feature Flagهای خواندنی، اشتراک‌ها، پرداخت‌های Plus و پرونده‌های هدیه نیازمند بررسی", group: "مالی", badge: "Plus", critical: true },
  { slug: "manual-payments", entity: "manualPayments", title: "پرداخت دستی", singular: "پرداخت دستی", description: "کارت‌به‌کارت، رسید، شماره پیگیری، بررسی مالی و اثر روی همراهی", group: "مالی", badge: "P0", critical: true },
  { slug: "refunds", entity: "refunds", title: "بازپرداخت و اعتبار", singular: "بازپرداخت", description: "بازپرداخت کامل یا جزئی، اعتبار دستی، دلیل، پاداش مصرف‌شده و اثر مالی", group: "مالی", critical: true },
  { slug: "settlements", entity: "settlements", title: "تسویه‌ها", singular: "تسویه", description: "Milestone، توقف، پرداخت، برگشت، شبا، قرارداد و Ledger", group: "مالی", critical: true },
  { slug: "reconciliation", entity: "reconciliationCases", title: "مغایرت مالی", singular: "مغایرت", description: "matched، amount mismatch، duplicate و reconciliation case", group: "مالی", critical: true },
  { slug: "ledger", entity: "ledgerEntries", title: "دفتر مالی", singular: "رکورد مالی", description: "مبلغ ناخالص، کارمزد، بازپرداخت، نگهداشت، آزادسازی، برگشت و درآمد شناسایی‌شده", group: "مالی", critical: true },
  { slug: "communications", entity: "communicationCampaigns", title: "ارتباطات و ارسال جمعی", singular: "کمپین ارتباطی", description: "ایمیل، پیامک، اعلان، تیکت جمعی، سگمنت، قالب و گزارش ارسال", group: "رشد", primaryAction: "ساخت کمپین ارتباطی" },
  { slug: "badges", entity: "badges", title: "نشان‌ها و اعتبار", singular: "نشان", description: "اعطا، لغو، انقضا، توضیح اعتماد، نمایش عمومی و اثرسنجی", group: "رشد" },
  { slug: "tags", entity: "tags", title: "تگ‌ها", singular: "تگ", description: "تگ زمان‌دار، متناقض، اولویت کارت، گزارش اثر و Audit", group: "رشد" },
  { slug: "banners", entity: "banners", title: "بنرها", singular: "بنر", description: "جایگاه نمایش، CTA، سگمنت، زمان‌بندی، پیش‌نمایش و کلیک", group: "رشد" },
  { slug: "today", entity: "todayItems", title: "صفحه امروز و لانچ", singular: "آیتم صفحه امروز", description: "انتخاب محصول، نیاز یا همراهی، ترتیب نمایش، پیش‌نمایش و گزارش اثر", group: "رشد" },
  { slug: "weekly-discovery", entity: "todayItems", title: "جعبه کشف هفتگی", singular: "تنظیم جعبه کشف", description: "کنترل تعداد آیتم‌های قابل نمایش در صفحه عمومی جعبه کشف هفتگی و پیش‌نمایش رتبه‌بندی", group: "رشد", badge: "کنترل نمایش", primaryAction: "ذخیره تنظیم" },
  { slug: "promotions", entity: "promotions", title: "پروموشن", singular: "پروموشن", description: "کد تخفیف/اعتبار، ظرفیت، بازه زمانی، محصول یا همراهی مشمول و گزارش مصرف", group: "رشد" },
  { slug: "approvals", entity: "approvals", title: "تأیید دوم", singular: "درخواست تأیید", description: "بازپرداخت‌های حساس، تغییر شبا، فعال‌سازی پرداخت، تسویه و پیام‌های حساس", group: "سیستم", critical: true },
  { slug: "audit", entity: "auditLogs", title: "گزارش ممیزی", singular: "رویداد ممیزی", description: "وضعیت قبل و بعد، دلیل، ادمین، IP، زمان، تأیید مرتبط و زنجیره صحت", group: "سیستم", critical: true },
  { slug: "sensitive-logs", entity: "sensitiveViewLogs", title: "مشاهده‌های حساس", singular: "لاگ مشاهده حساس", description: "مشاهده موبایل، شبا، قرارداد، رسید، مدارک و پیام‌های خصوصی", group: "سیستم", critical: true },
  { slug: "roles", entity: "roles", title: "نقش‌ها و دسترسی‌ها", singular: "نقش", description: "RBAC، Permissionهای ریز، سقف مالی، scopes حساس و denied state", group: "سیستم" },
  { slug: "settings", entity: "systemSettings", title: "تنظیمات سیستم", singular: "تنظیم", description: "درگاه، پیامک، ایمیل، سقف‌ها، کارمزدها، قوانین، SLA و Feature Flag", group: "سیستم", critical: true },
  { slug: "reports", entity: "reports", title: "گزارش‌ساز", singular: "گزارش", description: "ستون، فیلتر، خروجی CSV/Excel/PDF، زمان‌بندی و دسترسی مالی", group: "سیستم" },
  { slug: "incidents", entity: "incidents", title: "مدیریت رخداد", singular: "حادثه", description: "رخدادهای SEV1 تا SEV4، اقدام فوری، تیم مسئول و وضعیت پیگیری", group: "سیستم", critical: true },
];

export const routeBySlug = Object.fromEntries(adminRoutes.map((route) => [route.slug, route])) as Record<string, AdminRouteConfig>;

export const routeByEntity = Object.fromEntries(adminRoutes.map((route) => [route.entity, route])) as Partial<Record<EntityKind, AdminRouteConfig>>;

export const menuGroups = ["عملیات", "موجودیت‌ها", "مالی", "اعتماد و پشتیبانی", "رشد", "سیستم"] as const;

export const detailTabs = ["خلاصه", "تصمیم", "اتصالات", "مدارک", "تاریخچه", "ممیزی"] as const;

// Generic admin-record adapters accept legacy JSON with schema-dependent keys.
// The normalized domains use concrete Prisma payloads; this compatibility type
// remains intentionally dynamic until the final AdminRecord migration.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyRecord = Record<string, any>;

export function entityRows(db: RavajTemplateDb, entity: EntityKind): AnyRecord[] {
  const value = db[entity];
  return Array.isArray(value) ? (value as AnyRecord[]) : [];
}

export function entityDisplayName(record: AnyRecord): string {
  return String(record.title ?? record.name ?? record.brandName ?? record.subject ?? record.key ?? record.id ?? "بدون عنوان");
}

export function getStatus(record: AnyRecord): string {
  return String(record.status ?? record.reviewStatus ?? record.moderationStatus ?? record.verificationStatus ?? "active");
}

export function getRisk(record: AnyRecord): string {
  return String(record.riskLevel ?? record.severity ?? "low");
}

export function formatMoney(value?: number): string {
  if (typeof value !== "number") return "—";
  return `${new Intl.NumberFormat("fa-IR").format(value)} تومان`;
}

export function mapStatusToFa(status: string): string {
  const dict: Record<string, string> = {
    active: "فعال",
    draft: "پیش‌نویس",
    pending_review: "در انتظار بررسی",
    pending_finance_review: "در انتظار مالی",
    needs_edit: "نیازمند اصلاح",
    approved: "تأییدشده",
    published: "منتشرشده",
    paused: "متوقف",
    rejected: "ردشده",
    removed: "حذف نمایشی",
    verified: "تأیید مالی",
    suspicious: "مشکوک",
    success: "موفق",
    failed: "ناموفق",
    in_review: "در بررسی",
    requested: "درخواست‌شده",
    processing: "در حال اجرا",
    eligible: "آماده تسویه",
    settled: "تسویه‌شده",
    recovery_due: "بدهی قابل‌بازیافت از سازنده",
    completed: "انجام‌شده",
    paid: "پرداخت‌شده",
    blocked: "بلوکه",
    open: "باز",
    closed: "بسته",
    escalated: "ارجاع‌شده",
    flagged: "گزارش‌شده",
    hidden: "مخفی",
    redacted: "Redacted",
    pending: "در انتظار",
    sent: "ارسال‌شده",
    scheduled: "زمان‌بندی‌شده",
    critical: "بحرانی",
    high: "بالا",
    medium: "متوسط",
    low: "پایین",
  };
  return dict[status] ?? status;
}

export function nextStatusFor(entity: EntityKind, status: string): string {
  const transitions: Partial<Record<EntityKind, Record<string, string>>> = {
    products: { pending_review: "approved", approved: "published", published: "paused", paused: "published", needs_edit: "pending_review" },
    needs: { pending_review: "approved", approved: "published", published: "paused", paused: "published", needs_edit: "pending_review" },
    productEditRequests: { submitted: "in_review", in_review: "approved", approved: "published" },
    mediaAssets: { pending_review: "approved", uploaded: "pending_review", approved: "hidden", hidden: "approved" },
    campaigns: { pending_review: "approved", approved: "active", active: "successful", successful: "in_build", in_build: "delivered", delayed: "dispute" },
    manualPayments: { pending_finance_review: "verified", verified: "linked_to_campaign", suspicious: "pending_finance_review" },
    refunds: { requested: "in_review", in_review: "approved", approved: "processing", processing: "completed" },
    settlements: { pending: "eligible", eligible: "processing", processing: "settled", paused: "pending", blocked: "paused" },
    complaints: { open: "in_review", in_review: "resolved", escalated: "in_review" },
    comments: { flagged: "hidden", pending_review: "published", hidden: "published", published: "flagged" },
    reviewQueues: { open: "assigned", assigned: "in_review", in_review: "resolved", escalated: "in_review" },
    approvals: { pending: "approved" },
  };
  return transitions[entity]?.[status] ?? "in_review";
}

export function isSensitiveEntity(entity: EntityKind): boolean {
  return ["payments", "manualPayments", "refunds", "settlements", "organizations", "evidenceVault", "messageThreads", "systemSettings", "approvals", "auditLogs", "sensitiveViewLogs"].includes(entity);
}

// ─── عملیاتِ اختصاصیِ هر بخش (نه یک اکشن عمومی برای همه) ──────────────────────
export type AdminOperation = {
  key: string;
  label: string;
  nextStatus?: string;
  tone?: "approve" | "reject" | "warn" | "neutral";
  needsReason?: boolean;
  destructive?: boolean;
};

const REVIEW_OPS: AdminOperation[] = [
  { key: "approve", label: "تأیید", nextStatus: "approved", tone: "approve" },
  { key: "publish", label: "انتشار", nextStatus: "published", tone: "approve" },
  { key: "request_edit", label: "نیازمند اصلاح", nextStatus: "needs_edit", tone: "warn", needsReason: true },
  { key: "pause", label: "توقف انتشار", nextStatus: "paused", tone: "neutral" },
  { key: "reject", label: "رد", nextStatus: "rejected", tone: "reject", needsReason: true },
  { key: "delete", label: "حذف", tone: "reject", needsReason: true, destructive: true },
];

export const entityOperations: Partial<Record<EntityKind, AdminOperation[]>> = {
  products: REVIEW_OPS,
  needs: REVIEW_OPS,
  ideas: REVIEW_OPS,
  campaigns: [
    { key: "approve", label: "تأیید همراهی", nextStatus: "approved", tone: "approve" },
    { key: "publish", label: "انتشار و فعال‌سازی", nextStatus: "published", tone: "approve" },
    { key: "pause", label: "توقف همراهی", nextStatus: "paused", tone: "warn" },
    { key: "reject", label: "رد", nextStatus: "rejected", tone: "reject", needsReason: true },
    { key: "delete", label: "حذف", tone: "reject", needsReason: true, destructive: true },
  ],
  payments: [
    { key: "refund", label: "بازگشت وجه (Refund)", nextStatus: "refunded", tone: "reject", needsReason: true },
    { key: "fail", label: "علامت‌گذاری ناموفق", nextStatus: "failed", tone: "warn" },
  ],
  users: [
    { key: "activate", label: "فعال‌سازی حساب", nextStatus: "active", tone: "approve" },
    { key: "suspend", label: "تعلیق موقت", nextStatus: "suspended", tone: "warn", needsReason: true },
    { key: "ban", label: "مسدودسازی", nextStatus: "banned", tone: "reject", needsReason: true },
  ],
  organizations: [
    { key: "verify", label: "تأیید هویت سازمان", nextStatus: "verified", tone: "approve" },
    { key: "verify_settlement", label: "تأیید حساب تسویه", nextStatus: "verified", tone: "approve" },
    { key: "reject_settlement", label: "رد حساب تسویه", nextStatus: "rejected", tone: "reject", needsReason: true },
    { key: "restrict", label: "تعلیق سازمان", nextStatus: "suspended", tone: "warn", needsReason: true },
    { key: "activate", label: "فعال‌سازی سازمان", nextStatus: "active", tone: "approve" },
  ],
  refunds: [
    { key: "review", label: "شروع بررسی", nextStatus: "in_review", tone: "neutral" },
    { key: "approve", label: "تأیید Refund", nextStatus: "approved", tone: "approve", needsReason: true },
    { key: "complete", label: "تکمیل و واریز", nextStatus: "completed", tone: "approve" },
    { key: "reject", label: "رد درخواست", nextStatus: "rejected", tone: "reject", needsReason: true },
  ],
  settlements: [
    { key: "process", label: "شروع پردازش", nextStatus: "processing", tone: "neutral", needsReason: true },
    { key: "settle", label: "ثبت تسویه نهایی", nextStatus: "settled", tone: "approve", needsReason: true },
    { key: "reject", label: "رد تسویه", nextStatus: "rejected", tone: "reject", needsReason: true },
  ],
  manualPayments: [
    { key: "verify", label: "تأیید مالی", nextStatus: "verified", tone: "approve", needsReason: true },
    { key: "link", label: "اتصال به همراهی", nextStatus: "linked_to_campaign", tone: "approve" },
    { key: "suspicious", label: "علامت مشکوک", nextStatus: "suspicious", tone: "reject", needsReason: true },
  ],
  reconciliationCases: [
    { key: "match", label: "تطبیق", nextStatus: "matched", tone: "approve" },
    { key: "investigate", label: "بررسی مغایرت", nextStatus: "open", tone: "warn", needsReason: true },
    { key: "close", label: "بستن پرونده", nextStatus: "closed", tone: "neutral" },
  ],
  ledgerEntries: [
    { key: "post", label: "ثبت نهایی", nextStatus: "posted", tone: "approve" },
    { key: "void", label: "ابطال", nextStatus: "void", tone: "reject", needsReason: true },
  ],
  tickets: [
    { key: "review", label: "شروع رسیدگی", nextStatus: "in_review", tone: "neutral" },
    { key: "reply", label: "پاسخ داده شد", nextStatus: "answered", tone: "approve", needsReason: true },
    { key: "wait_user", label: "منتظر کاربر", nextStatus: "waiting_user", tone: "warn" },
    { key: "escalate", label: "ارجاع به بالادست", nextStatus: "escalated", tone: "warn" },
    { key: "close", label: "بستن تیکت", nextStatus: "closed", tone: "approve", needsReason: true },
    { key: "delete", label: "حذف", tone: "reject", needsReason: true, destructive: true },
  ],
  complaints: [
    { key: "review", label: "شروع بررسی", nextStatus: "in_review", tone: "neutral" },
    { key: "resolve", label: "حل‌شده", nextStatus: "resolved", tone: "approve" },
    { key: "escalate", label: "ارجاع به بالادست", nextStatus: "escalated", tone: "warn" },
    { key: "reject", label: "رد شکایت", nextStatus: "rejected", tone: "reject", needsReason: true },
  ],
  comments: [
    { key: "publish", label: "انتشار", nextStatus: "published", tone: "approve" },
    { key: "hide", label: "پنهان‌سازی", nextStatus: "hidden", tone: "warn", needsReason: true },
    { key: "flag", label: "علامت تخلف", nextStatus: "flagged", tone: "reject" },
    { key: "delete", label: "حذف", tone: "reject", needsReason: true, destructive: true },
  ],
  reviewQueues: [
    { key: "assign", label: "تخصیص به من", nextStatus: "assigned", tone: "neutral" },
    { key: "start", label: "شروع بررسی", nextStatus: "in_review", tone: "approve" },
    { key: "resolve", label: "بستن آیتم", nextStatus: "resolved", tone: "approve" },
    { key: "escalate", label: "Escalate", nextStatus: "escalated", tone: "warn" },
  ],
  mediaAssets: [
    { key: "approve", label: "تأیید رسانه", nextStatus: "approved", tone: "approve" },
    { key: "hide", label: "پنهان‌سازی", nextStatus: "hidden", tone: "warn" },
    { key: "needs_replacement", label: "نیازمند جایگزینی", nextStatus: "needs_replacement", tone: "warn", needsReason: true },
    { key: "delete", label: "حذف رسانه", tone: "reject", needsReason: true, destructive: true },
  ],
  productEditRequests: [
    { key: "review", label: "بررسی Diff", nextStatus: "in_review", tone: "neutral" },
    { key: "approve", label: "تأیید و انتشار نسخه", nextStatus: "published", tone: "approve" },
    { key: "reject", label: "رد تغییرات", nextStatus: "rejected", tone: "reject", needsReason: true },
  ],
  riskFlags: [
    { key: "review", label: "بررسی", nextStatus: "in_review", tone: "neutral" },
    { key: "clear", label: "رفع پرچم", nextStatus: "cleared", tone: "approve", needsReason: true },
    { key: "escalate", label: "Escalate", nextStatus: "escalated", tone: "reject", needsReason: true },
  ],
  approvals: [
    { key: "approve", label: "تأیید نهایی", nextStatus: "approved", tone: "approve", needsReason: true },
    { key: "reject", label: "رد", nextStatus: "rejected", tone: "reject", needsReason: true },
  ],
};

const DEFAULT_OPERATIONS: AdminOperation[] = [
  { key: "review", label: "بررسی", nextStatus: "in_review", tone: "neutral" },
  { key: "approve", label: "تأیید", nextStatus: "approved", tone: "approve" },
  { key: "reject", label: "رد", nextStatus: "rejected", tone: "reject", needsReason: true },
  { key: "note", label: "ثبت یادداشت", tone: "neutral" },
];

export function operationsFor(entity: EntityKind): AdminOperation[] {
  return entityOperations[entity] ?? DEFAULT_OPERATIONS;
}
