export const PRODUCT_DRAFT_PUBLICATION_REQUESTED = "content.product.draft.publication_requested";
export const ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED = "admin.content.product.draft.publication_allowed";
export const NOTIFICATION_CHANNELS = ["in_app", "email", "push", "sms"] as const;
export type NotificationChannel = (typeof NOTIFICATION_CHANNELS)[number];
export type NotificationRecipientType = "USER" | "ADMIN";
export type NotificationCategory =
  | "content_review"
  | "payments_rewards"
  | "support"
  | "subscription_access"
  | "account_security"
  | "activity_digest"
  | "admin_operations";

export type NotificationEventDefinition = {
  label: string;
  category: NotificationCategory;
  defaultChannels: Record<NotificationRecipientType, Record<NotificationChannel, boolean>>;
  ttlSeconds: number;
  pushSensitivity: "private" | "title_allowed";
};

const channels = (
  user: Partial<Record<NotificationChannel, boolean>>,
  admin: Partial<Record<NotificationChannel, boolean>> = {},
) => ({
  USER: { in_app: false, email: false, push: false, sms: false, ...user },
  ADMIN: { in_app: false, email: false, push: false, sms: false, ...admin },
});

export const NOTIFICATION_EVENT_CATALOG = {
  [PRODUCT_DRAFT_PUBLICATION_REQUESTED]: { label: "درخواست اجازهٔ انتشار پیش‌نویس", category: "content_review", defaultChannels: channels({ in_app: true, email: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "content.product.review.approved": { label: "تأیید محصول", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.product.published": { label: "انتشار محصول", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.product.review.needs_changes": { label: "اصلاح محصول", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.product.review.rejected": { label: "رد محصول", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.product.submitted": { label: "ارسال محصول برای بررسی", category: "content_review", defaultChannels: channels({ in_app: true }, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },
  "content.product.resubmitted": { label: "ارسال مجدد محصول", category: "content_review", defaultChannels: channels({ in_app: true }, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },

  "content.need.review.approved": { label: "تأیید نیاز", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.need.published": { label: "انتشار نیاز", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.need.review.needs_changes": { label: "اصلاح نیاز", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.need.review.rejected": { label: "رد نیاز", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.need.submitted": { label: "ارسال نیاز برای بررسی", category: "content_review", defaultChannels: channels({ in_app: true }, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },
  "content.need.resubmitted": { label: "ارسال مجدد نیاز", category: "content_review", defaultChannels: channels({ in_app: true }, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },

  "content.campaign.review.approved": { label: "تأیید همراهی", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.campaign.published": { label: "انتشار همراهی", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.campaign.review.needs_changes": { label: "اصلاح همراهی", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.campaign.review.rejected": { label: "رد همراهی", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "title_allowed" },
  "content.campaign.submitted": { label: "ارسال همراهی برای بررسی", category: "content_review", defaultChannels: channels({ in_app: true }, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },
  "content.campaign.resubmitted": { label: "ارسال مجدد همراهی", category: "content_review", defaultChannels: channels({ in_app: true }, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },

  "content.edit.review.approved": { label: "تأیید درخواست ویرایش", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "content.edit.review.rejected": { label: "رد درخواست ویرایش", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "content.edit.review.needs_changes": { label: "اصلاح درخواست ویرایش", category: "content_review", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "identity.creator.review.approved": { label: "تأیید احراز سازنده", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "identity.creator.review.rejected": { label: "رد احراز سازنده", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "identity.creator.review.needs_changes": { label: "اصلاح احراز سازنده", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "identity.settlement.review.approved": { label: "تأیید حساب تسویه", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "identity.settlement.review.rejected": { label: "رد حساب تسویه", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },

  "payment.succeeded": { label: "پرداخت موفق", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "payment.refunded": { label: "بازپرداخت", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "payment.action_required": { label: "پرداخت نیازمند اقدام", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },
  "support.reply": { label: "پاسخ پشتیبانی", category: "support", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "reward.ready": { label: "پاداش آماده", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 14 * 86400, pushSensitivity: "private" },
  "reward.shipped": { label: "پاداش ارسال شد", category: "payments_rewards", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 14 * 86400, pushSensitivity: "private" },
  "account.login.new": { label: "ورود جدید به حساب", category: "account_security", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },
  "account.security.changed": { label: "تغییر امنیت حساب", category: "account_security", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },
  "identity.access.changed": { label: "تغییر دسترسی هویت", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "subscription.plus.started": { label: "شروع پلاس", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "subscription.plus.ending_soon": { label: "پایان نزدیک پلاس", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 4 * 86400, pushSensitivity: "private" },
  "subscription.plus.ended": { label: "پایان پلاس", category: "subscription_access", defaultChannels: channels({ in_app: true, email: true, push: true }), ttlSeconds: 7 * 86400, pushSensitivity: "private" },
  "activity.weekly_digest": { label: "جمع‌بندی هفتگی", category: "activity_digest", defaultChannels: channels({ email: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },

  "admin.user.registered": { label: "ثبت‌نام کاربر", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },
  "admin.content.product.submitted": { label: "محصول آماده بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },
  [ADMIN_PRODUCT_DRAFT_PUBLICATION_ALLOWED]: { label: "اجازهٔ مالک برای انتشار پیش‌نویس محصول", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true }), ttlSeconds: 3 * 86400, pushSensitivity: "private" },
  "admin.content.need.submitted": { label: "نیاز آماده بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },
  "admin.content.campaign.submitted": { label: "همراهی آماده بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: true }), ttlSeconds: 3 * 86400, pushSensitivity: "title_allowed" },
  "admin.content.product.edited": { label: "ویرایش محصول نیازمند بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: false }), ttlSeconds: 3 * 86400, pushSensitivity: "private" },
  "admin.content.need.edited": { label: "ویرایش نیاز نیازمند بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: false }), ttlSeconds: 3 * 86400, pushSensitivity: "private" },
  "admin.content.campaign.edited": { label: "ویرایش همراهی نیازمند بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: false }), ttlSeconds: 3 * 86400, pushSensitivity: "private" },
  "admin.support.needs_attention": { label: "پشتیبانی نیازمند رسیدگی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true, push: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },
  "admin.finance.review_required": { label: "عملیات مالی نیازمند بررسی", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true }), ttlSeconds: 2 * 86400, pushSensitivity: "private" },
  "admin.delivery.degraded": { label: "اختلال پایدار ارسال", category: "admin_operations", defaultChannels: channels({}, { in_app: true, email: true }), ttlSeconds: 86400, pushSensitivity: "private" },
} as const satisfies Record<string, NotificationEventDefinition>;

export type NotificationEventType = keyof typeof NOTIFICATION_EVENT_CATALOG;

export function notificationEventDefinition(type: string): NotificationEventDefinition {
  return NOTIFICATION_EVENT_CATALOG[type as NotificationEventType] ?? {
    label: "اعلان رواج",
    category: "activity_digest",
    defaultChannels: channels({ in_app: true }),
    ttlSeconds: 3 * 86400,
    pushSensitivity: "private",
  };
}

const LEGACY_TYPE_MAP: Record<string, string> = {
  product_status: "content.product.review.approved",
  need_status: "content.need.review.approved",
  campaign_status: "content.campaign.review.approved",
  campaign_published: "content.campaign.published",
  campaign_publication_blocked: "content.campaign.review.needs_changes",
  payment: "payment.succeeded",
  payment_success: "payment.succeeded",
  refund: "payment.refunded",
  support_answer: "support.reply",
  support_reply: "support.reply",
  reward: "reward.ready",
  security: "account.security.changed",
  security_login: "account.login.new",
  weekly_digest: "activity.weekly_digest",
};

export function canonicalNotificationEventType(type: string, entityType?: string | null) {
  const normalized = String(type || "").trim().toLowerCase();
  if (LEGACY_TYPE_MAP[normalized]) return LEGACY_TYPE_MAP[normalized];
  if (normalized === "product" || entityType === "product") return "content.product.review.approved";
  if (normalized === "need" || entityType === "need") return "content.need.review.approved";
  if (normalized === "campaign" || entityType === "campaign") return "content.campaign.review.approved";
  return normalized || "activity.generic";
}
