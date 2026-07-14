import type { EntityKind } from "../_data/ravaj-template-db";
import type { AnyRecord } from "./admin-config";

// ─────────────────────────────────────────────────────────────────────────────
// رجیستریِ داده‌محورِ عملیاتِ ادمین.
//
// به‌جای «یک فرمِ عمومی برای همه‌چیز» (DecisionDrawer)، هر موجودیت مجموعه‌ای از
// عملیاتِ مخصوصِ خودش دارد و هر عملیات فرمِ مخصوصِ خودش را. افزودنِ عملیاتِ جدید =
// افزودنِ یک شیء به این آرایه + یک handler در `lib/admin/operations.ts`.
// ─────────────────────────────────────────────────────────────────────────────

export type FieldType = "text" | "number" | "amount" | "textarea" | "select";

export type OperationField = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  help?: string;
  options?: { value: string; label: string }[];
  /** مقدار پیش‌فرضِ ثابت */
  default?: string;
  /** کلیدی از رکورد که فیلد با آن پیش‌پر می‌شود */
  prefill?: keyof AnyRecord | string;
};

export type ActionGroup = "finance" | "account" | "content" | "trust" | "growth";
export type ActionTone = "approve" | "reject" | "warn" | "neutral";

export type AdminAction = {
  key: string;
  /** نامِ عملیات در سرویسِ بک‌اند (lib/admin/operations.ts) */
  op: string;
  label: string;
  description: string;
  group: ActionGroup;
  tone: ActionTone;
  /** نامِ آیکنِ lucide (در ActionHub map می‌شود) */
  icon: string;
  fields: OperationField[];
  /** payloadِ پنهان که از خودِ رکورد ساخته می‌شود (مثلاً userId/campaignId) */
  context?: (record: AnyRecord) => Record<string, string>;
  /** متنِ هشدارِ تأیید پیش از اجرا */
  confirm?: string;
  submitLabel?: string;
};

export const ACTION_GROUP_META: Record<ActionGroup, { label: string; icon: string }> = {
  finance: { label: "مالی", icon: "WalletCards" },
  account: { label: "حساب کاربر", icon: "UserCog" },
  content: { label: "محتوا", icon: "FileText" },
  trust: { label: "اعتماد و پشتیبانی", icon: "ShieldAlert" },
  growth: { label: "رشد", icon: "BellRing" },
};

const PAYMENT_METHOD_OPTIONS = [
  { value: "manual_card_to_card", label: "کارت‌به‌کارت" },
  { value: "credit", label: "از اعتبار کاربر" },
];

// ─── عملیاتِ مشترکِ «ثبت دستیِ حمایت» (سناریوی اصلی) ──────────────────────────
// نسخهٔ کاربر: کاربر مشخص است، باید هدف (کمپین/نیاز) را وارد کند.
const registerSupportFromUser: AdminAction = {
  key: "user.registerSupport",
  op: "registerSupport",
  label: "ثبت دستیِ حمایت",
  description: "کاربر پرداخت کرده ولی حمایتش ثبت نشده؟ این‌جا دستی ثبتش کن؛ پیشرفت کمپین/نیاز هم به‌روز می‌شود.",
  group: "finance",
  tone: "approve",
  icon: "CreditCard",
  context: (r) => ({ userId: String(r.id ?? "") }),
  fields: [
    { name: "campaignSlug", label: "slug یا شناسهٔ کمپین/نیاز هدف", type: "text", required: true, placeholder: "مثلاً: ravaj-fund یا CMP-1234" },
    { name: "amount", label: "مبلغ حمایت (تومان)", type: "amount", required: true, placeholder: "مثلاً ۲۵۰۰۰۰" },
    { name: "method", label: "روش پرداخت", type: "select", options: PAYMENT_METHOD_OPTIONS, default: "manual_card_to_card" },
    { name: "reference", label: "شماره مرجع پرداخت بیرونی", type: "text", required: true, placeholder: "شماره پیگیری روی رسید بانکی" },
    { name: "confirmedRealPayment", label: "تأیید سند پرداخت", type: "select", required: true, options: [{ value: "yes", label: "سند واقعی را بررسی کرده‌ام" }] },
    { name: "note", label: "یادداشت/مرجع (اختیاری)", type: "textarea", placeholder: "شماره پیگیری کارت‌به‌کارت، دلیل ثبت دستی و…" },
  ],
  confirm: "این کار یک پرداختِ موفقِ واقعی می‌سازد و مبلغ را به پیشرفتِ هدف اضافه می‌کند.",
  submitLabel: "ثبت حمایت",
};

// نسخهٔ کمپین: کمپین مشخص است، حمایت‌کننده اختیاری.
const registerSupportFromCampaign: AdminAction = {
  key: "campaign.registerSupport",
  op: "registerSupport",
  label: "ثبت دستیِ حمایت",
  description: "افزودنِ یک حمایتِ دستی به این کمپین (مثلاً پرداختی که ثبت نشده). پیشرفت و تعداد همراهان به‌روز می‌شود.",
  group: "finance",
  tone: "approve",
  icon: "CreditCard",
  context: (r) => ({ campaignId: String(r.id ?? "") }),
  fields: [
    { name: "amount", label: "مبلغ حمایت (تومان)", type: "amount", required: true, placeholder: "مثلاً ۲۵۰۰۰۰" },
    { name: "userId", label: "شناسهٔ کاربرِ حمایت‌کننده (اختیاری)", type: "text", placeholder: "اگر کاربر ثبت‌شده است؛ خالی = مهمان" },
    { name: "payerName", label: "نام حمایت‌کننده (اگر مهمان)", type: "text", placeholder: "برای نمایش در رسید" },
    { name: "method", label: "روش پرداخت", type: "select", options: PAYMENT_METHOD_OPTIONS, default: "manual_card_to_card" },
    { name: "reference", label: "شماره مرجع پرداخت بیرونی", type: "text", required: true, placeholder: "شماره پیگیری روی رسید بانکی" },
    { name: "confirmedRealPayment", label: "تأیید سند پرداخت", type: "select", required: true, options: [{ value: "yes", label: "سند واقعی را بررسی کرده‌ام" }] },
    { name: "note", label: "یادداشت/مرجع (اختیاری)", type: "textarea" },
  ],
  confirm: "یک پرداختِ موفقِ واقعی ساخته می‌شود و به currentAmount/supporterCount کمپین اضافه می‌شود.",
  submitLabel: "ثبت حمایت",
};

// ─── عملیاتِ کاربر ────────────────────────────────────────────────────────────
const adjustCredit: AdminAction = {
  key: "user.adjustCredit",
  op: "adjustCredit",
  label: "تنظیم اعتبار",
  description: "افزایش یا کاهش فوری اعتبار داخلی کاربر؛ نتیجه در پروفایل، اعلان و Audit ثبت می‌شود.",
  group: "finance",
  tone: "neutral",
  icon: "WalletCards",
  context: (r) => ({ userId: String(r.id ?? "") }),
  fields: [
    { name: "direction", label: "نوع", type: "select", options: [{ value: "increase", label: "افزایش اعتبار" }, { value: "decrease", label: "کاهش اعتبار" }], default: "increase" },
    { name: "amount", label: "مبلغ (تومان)", type: "amount", required: true },
    { name: "reason", label: "دلیل", type: "textarea", required: true, placeholder: "این دلیل در اعلانِ کاربر و Audit ثبت می‌شود." },
  ],
  confirm: "اعتبار داخلی قابل برداشت نقدی نیست، اما می‌تواند در پرداخت‌های داخل رواج مصرف شود. مبلغ و دلیل را دقیق بررسی کن.",
  submitLabel: "اعمال فوری تغییر اعتبار",
};

const updateUserProfile: AdminAction = {
  key: "user.updateProfile",
  op: "updateUserProfile",
  label: "ویرایش پروفایل",
  description: "ویرایشِ نام، نام کاربری، ایمیل، شهر و بیوی کاربر به‌نمایندگی از او.",
  group: "account",
  tone: "neutral",
  icon: "UserCog",
  context: (r) => ({ userId: String(r.id ?? "") }),
  fields: [
    { name: "name", label: "نام", type: "text", prefill: "name" },
    { name: "username", label: "نام کاربری", type: "text", prefill: "username", help: "یکتا؛ اگر تکراری باشد خطا می‌دهد." },
    { name: "email", label: "ایمیل", type: "text", prefill: "email" },
    { name: "city", label: "شهر", type: "text", prefill: "city" },
    { name: "bio", label: "بیو", type: "textarea", prefill: "bio" },
  ],
  submitLabel: "ذخیرهٔ پروفایل",
};

const sendNotification: AdminAction = {
  key: "user.sendNotification",
  op: "sendNotification",
  label: "ارسال اعلان",
  description: "ارسالِ یک پیام/اعلانِ مستقیم که در زنگولهٔ داشبوردِ کاربر دیده می‌شود.",
  group: "trust",
  tone: "neutral",
  icon: "BellRing",
  context: (r) => ({ userId: String(r.id ?? "") }),
  fields: [
    { name: "title", label: "عنوان", type: "text", required: true, placeholder: "مثلاً: پیگیری تیکت شما" },
    { name: "body", label: "متن", type: "textarea", placeholder: "متن کاملِ پیام (اختیاری)" },
  ],
  submitLabel: "ارسال اعلان",
};

const confirmExternalRefund: AdminAction = {
  key: "payment.confirmExternalRefund",
  op: "confirmExternalRefund",
  label: "ثبت بازپرداخت بیرونی",
  description: "فقط پس از انجام واقعی بازپرداخت بانکی/دستی، مرجع آن را ثبت و اثر پرداخت را از نیاز یا همراهی برگردان.",
  group: "finance",
  tone: "reject",
  icon: "ReceiptText",
  context: (r) => ({ paymentId: String(r.id ?? "") }),
  fields: [
    { name: "reference", label: "شماره مرجع بازپرداخت", type: "text", required: true, placeholder: "شماره پیگیری بانکی یا سند بازپرداخت" },
    { name: "reason", label: "دلیل بازپرداخت", type: "textarea", required: true },
    { name: "confirmedExternalRefund", label: "تأیید انجام بازپرداخت", type: "select", required: true, options: [{ value: "yes", label: "وجه واقعاً بیرون از رواج بازگردانده شده است" }] },
  ],
  confirm: "این عملیات فقط ثبت نیست؛ اثر مالی پرداخت را از آمار نیاز/همراهی، سفارش و ظرفیت هدیه برمی‌گرداند و به تأیید ادمین دوم نیاز دارد.",
  submitLabel: "ثبت بازپرداخت تأییدشده",
};

// ─── نگاشتِ موجودیت → عملیات ──────────────────────────────────────────────────
const ACTIONS_BY_ENTITY: Partial<Record<EntityKind, AdminAction[]>> = {
  users: [registerSupportFromUser, adjustCredit, updateUserProfile, sendNotification],
  campaigns: [registerSupportFromCampaign],
  payments: [confirmExternalRefund],
};

export function actionsFor(entity: EntityKind): AdminAction[] {
  return ACTIONS_BY_ENTITY[entity] ?? [];
}

export function hasActions(entity: EntityKind): boolean {
  return (ACTIONS_BY_ENTITY[entity]?.length ?? 0) > 0;
}
