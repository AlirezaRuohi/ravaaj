export type AuditChange = {
  key: string;
  label: string;
  before: string;
  after: string;
};

const TARGET_LABELS: Record<string, string> = {
  products: "محصول",
  needs: "نیاز",
  campaigns: "همراهی",
  users: "کاربر",
  organizations: "سازمان",
  creators: "پروفایل قدیمی",
  comments: "گفت‌وگو",
  complaints: "شکایت",
  tickets: "تیکت",
  payments: "پرداخت",
  settlements: "تسویه",
  mediaAssets: "رسانه",
  paymentGateways: "درگاه پرداخت",
  campaign_orders: "سفارش همراهی",
  campaignStopRequests: "درخواست توقف همراهی",
  wallet_accounts: "حساب کیف پول",
  mediaRuntimeConfig: "تنظیمات رسانه",
  approvals: "درخواست تأیید دوم",
  productEditRequests: "درخواست ویرایش محصول",
  reviewQueues: "صف کاری",
  refunds: "بازپرداخت",
  riskFlags: "پرچم ریسک",
  sensitiveViewLogs: "مشاهده حساس",
  communicationCampaigns: "کمپین ارتباطی",
  productVoteBurst: "هشدار رأی‌گیری محصول",
  weeklyDiscoverySettings: "تنظیمات کشف هفتگی",
};

const ACTION_LABELS: Record<string, string> = {
  product_engagement_removed: "حذف تعامل محصول",
  product_vote_alert_reviewed: "بررسی هشدار رأی‌گیری",
  product_update: "ویرایش محصول",
  product_create_as_user: "ثبت محصول به نام کاربر",
  product_soft_delete: "حذف نمایشی محصول",
  sensitive_product_update: "ویرایش حساس محصول",
  products_request_edit: "درخواست اصلاح محصول",
  need_update: "ویرایش نیاز",
  need_create_as_user: "ثبت نیاز به نام کاربر",
  need_soft_delete: "حذف نمایشی نیاز",
  sensitive_need_update: "ویرایش حساس نیاز",
  campaign_update: "ویرایش همراهی",
  campaign_create_as_user: "ثبت همراهی به نام کاربر",
  campaign_soft_delete: "حذف نمایشی همراهی",
  sensitive_campaign_update: "ویرایش حساس همراهی",
  campaign_stop_review: "بررسی درخواست توقف همراهی",
  campaign_settlement_process: "پردازش تسویه همراهی",
  campaign_order_fulfillment_update: "به‌روزرسانی تحویل همراهی",
  comment_create: "ثبت گفت‌وگو",
  comment_update: "ویرایش گفت‌وگو",
  comment_delete: "حذف گفت‌وگو",
  comment_remove: "حذف نمایشی گفت‌وگو",
  comments_flagged_view: "مشاهده گفت‌وگوی گزارش‌شده",
  complaint_create: "ثبت شکایت",
  complaint_update: "ویرایش شکایت",
  complaint_soft_delete: "حذف نمایشی شکایت",
  ticket_create: "ثبت تیکت",
  ticket_update: "ویرایش تیکت",
  ticket_message_update: "ویرایش پیام تیکت",
  ticket_message_delete: "حذف پیام تیکت",
  ticket_soft_delete: "حذف نمایشی تیکت",
  user_create_real: "ثبت کاربر",
  user_update_real: "ویرایش کاربر",
  user_soft_delete: "حذف نمایشی کاربر",
  sensitive_user_update: "ویرایش حساس کاربر",
  account_merge: "ادغام حساب‌ها",
  account_merge_completed: "تکمیل ادغام حساب‌ها",
  organization_verified: "تأیید سازمان",
  organization_restricted: "محدود کردن سازمان",
  organization_activated: "فعال‌سازی سازمان",
  organization_payout_verified: "تأیید حساب تسویه سازمان",
  organization_payout_rejected: "رد حساب تسویه سازمان",
  creator_restricted: "محدود کردن پروفایل قدیمی",
  media_update: "ویرایش رسانه",
  media_soft_delete: "حذف نمایشی رسانه",
  media_hard_delete: "حذف دائمی رسانه",
  media_blob_delete_without_record: "حذف فایل رسانه‌ای بدون رکورد",
  media_local_delete_without_record: "حذف محلی رسانه بدون رکورد",
  media_runtime_config_update: "تغییر تنظیمات رسانه",
  payment_gateway_create: "ایجاد درگاه پرداخت",
  payment_gateway_update: "ویرایش درگاه پرداخت",
  payment_gateway_delete: "غیرفعال/حذف کردن درگاه پرداخت",
  adjust_wallet_bonus: "تغییر اعتبار هدیه کیف پول",
  confirm_external_refund: "تأیید بازپرداخت خارج از رواج",
  settlement_settled: "ثبت تسویه نهایی",
  second_approval_requested: "درخواست تأیید دوم",
  second_approval_claimed: "دریافت پرونده تأیید دوم",
  second_approval_executed: "اجرای تأیید دوم",
  second_approval_failed: "شکست تأیید دوم",
  second_approval_rejected: "رد تأیید دوم",
  sensitive_field_view: "مشاهده فیلد حساس",
  send_notification: "ارسال اعلان",
  register_support: "ثبت حمایت",
  useful: "ثبت مفید بودن",
  love: "ثبت علاقه",
  weekly_discovery_settings_update: "تغییر تنظیمات کشف هفتگی",
  admin_record_soft_delete: "حذف نمایشی رکورد ادمین",
  activate_payment: "فعال‌سازی پرداخت",
};

const FIELD_LABELS: Record<string, string> = {
  title: "عنوان",
  slug: "اسلاگ",
  status: "وضعیت",
  lifecycleStatus: "وضعیت چرخه",
  riskLevel: "سطح ریسک",
  authorUserId: "مالک",
  ownerId: "مالک",
  creatorId: "سازنده",
  productId: "محصول مرتبط",
  needId: "نیاز مرتبط",
  targetAmount: "هدف مالی",
  currentAmount: "مبلغ جذب‌شده",
  paymentEnabled: "پرداخت",
  paymentMode: "روش پرداخت",
  targetId: "شناسه هدف",
  reason: "دلیل",
  deleted: "حذف‌شده",
  active: "فعال",
  publishedAt: "زمان انتشار",
  scheduledApprovalAt: "زمان تأیید زمان‌بندی‌شده",
  scheduledPublishAt: "زمان انتشار زمان‌بندی‌شده",
  creatorName: "نام سازنده",
  ownerName: "نام مالک",
  type: "نوع",
  fundingModel: "مدل تأمین مالی",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  pending_review: "در انتظار بررسی",
  pending_finance_review: "در انتظار بررسی مالی",
  needs_edit: "نیازمند اصلاح",
  approved: "تأییدشده",
  published: "منتشرشده",
  active: "فعال",
  paused: "متوقف",
  rejected: "ردشده",
  removed: "حذف‌شده",
  in_review: "در بررسی",
  verified: "تأیید مالی",
  suspicious: "مشکوک",
  completed: "تکمیل‌شده",
  processing: "در حال اجرا",
  settled: "تسویه‌شده",
  true: "بله",
  false: "خیر",
};

export function auditTargetLabel(targetEntity: string): string {
  return TARGET_LABELS[targetEntity] ?? humanizeIdentifier(targetEntity);
}

export function auditActionLabel(actionType: string): string {
  if (ACTION_LABELS[actionType]) return ACTION_LABELS[actionType];
  const normalized = actionType.toLowerCase();
  if (normalized.includes("delete") || normalized.includes("remove")) return `حذف ${auditTargetLabel(inferTarget(actionType))}`;
  if (normalized.includes("update") || normalized.includes("edit")) return `ویرایش ${auditTargetLabel(inferTarget(actionType))}`;
  if (normalized.includes("create") || normalized.includes("register")) return `ثبت ${auditTargetLabel(inferTarget(actionType))}`;
  if (normalized.includes("approve")) return `تأیید ${auditTargetLabel(inferTarget(actionType))}`;
  if (normalized.includes("reject")) return `رد ${auditTargetLabel(inferTarget(actionType))}`;
  if (normalized.includes("pause") || normalized.includes("stop")) return `توقف ${auditTargetLabel(inferTarget(actionType))}`;
  return humanizeIdentifier(actionType);
}

export function auditFieldLabel(key: string): string {
  return FIELD_LABELS[key] ?? humanizeIdentifier(key);
}

export function auditValueLabel(value: unknown, key?: string): string {
  if (key && isSensitiveKey(key)) return "مقدار حساس (نمایش داده نمی‌شود)";
  if (value === null || value === undefined || value === "") return "خالی";
  if (typeof value === "boolean") return value ? "بله" : "خیر";
  if (key === "status" || key === "lifecycleStatus" || key === "riskLevel") {
    return STATUS_LABELS[String(value)] ?? humanizeIdentifier(String(value));
  }
  if (typeof value === "number") return new Intl.NumberFormat("fa-IR").format(value);
  if (typeof value === "string") return value.length > 140 ? `${value.slice(0, 137)}…` : value;
  if (Array.isArray(value)) return value.length ? `${value.length.toLocaleString("fa-IR")} مورد` : "خالی";
  return "اطلاعات جزئیات";
}

export function summarizeAuditChanges(before: unknown, after: unknown, max = 5): AuditChange[] {
  const b = asRecord(before);
  const a = asRecord(after);
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)])).filter((key) => !IGNORED_KEYS.has(key));
  const changes: AuditChange[] = [];
  for (const key of keys) {
    if (JSON.stringify(b[key]) === JSON.stringify(a[key])) continue;
    changes.push({
      key,
      label: auditFieldLabel(key),
      before: auditValueLabel(b[key], key),
      after: auditValueLabel(a[key], key),
    });
    if (changes.length >= max) break;
  }
  return changes;
}

export function auditSubjectTitle(targetId: string, before: unknown, after: unknown): string {
  const b = asRecord(before);
  const a = asRecord(after);
  const title = a.title ?? b.title ?? a.name ?? b.name ?? a.subject ?? b.subject ?? a.slug ?? b.slug;
  return title ? String(title) : `شناسه ${targetId}`;
}

export function auditSummary(input: { actionType: string; targetEntity: string; targetId: string; before?: unknown; after?: unknown; actorEmail?: string | null }): string {
  const action = auditActionLabel(input.actionType);
  const target = auditTargetLabel(input.targetEntity);
  const subject = auditSubjectTitle(input.targetId, input.before, input.after);
  const actor = input.actorEmail ? `ادمین ${input.actorEmail}` : "ادمین سیستم";
  const verb = actionVerb(action);
  if (verb) return `${actor}، ${target} «${subject}» را ${verb} کرد.`;
  return `${actor}، عملیات «${action}» را روی ${target} «${subject}» انجام داد.`;
}


function actionVerb(action: string): string | null {
  if (action.startsWith("ویرایش حساس ")) return "ویرایش حساس";
  if (action.startsWith("ویرایش ")) return "ویرایش";
  if (action.startsWith("ثبت ")) return "ثبت";
  if (action.startsWith("حذف نمایشی ")) return "به حذف نمایشی منتقل";
  if (action.startsWith("حذف ")) return "حذف";
  if (action.startsWith("تأیید ")) return "تأیید";
  if (action.startsWith("رد ")) return "رد";
  if (action.startsWith("توقف ")) return "متوقف";
  if (action.startsWith("فعال‌سازی ")) return "فعال";
  if (action.startsWith("مشاهده ")) return "مشاهده";
  if (action.startsWith("درخواست اصلاح ")) return "برای اصلاح علامت‌گذاری";
  if (action.startsWith("ارسال ")) return "ارسال";
  return null;
}

function inferTarget(actionType: string): string {
  if (actionType.startsWith("product")) return "products";
  if (actionType.startsWith("need")) return "needs";
  if (actionType.startsWith("campaign")) return "campaigns";
  if (actionType.startsWith("comment")) return "comments";
  if (actionType.startsWith("ticket")) return "tickets";
  if (actionType.startsWith("user") || actionType.includes("account")) return "users";
  if (actionType.startsWith("media")) return "mediaAssets";
  if (actionType.startsWith("settlement")) return "settlements";
  return "record";
}

function humanizeIdentifier(value: string): string {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[._-]+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase()) || "رویداد";
}

function isSensitiveKey(key: string): boolean {
  return /(password|token|secret|api.?key|private.?key|card.?number|cvv|iban|shaba|authorization|cookie)/i.test(key);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

const IGNORED_KEYS = new Set(["id", "createdAt", "updatedAt", "metadata", "gallery", "rewards", "milestones"]);
