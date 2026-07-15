export type AccountPreferences = {
  productUpdates: boolean;
  weeklyDigest: boolean;
  launchStatus: boolean;
  emailAlerts: boolean;
  twoFactor: boolean;
  publicProfile: boolean;
};

export const DEFAULT_ACCOUNT_PREFERENCES: AccountPreferences = {
  productUpdates: true,
  weeklyDigest: true,
  launchStatus: true,
  emailAlerts: false,
  twoFactor: false,
  publicProfile: true,
};

const PREFERENCE_KEYS = Object.keys(
  DEFAULT_ACCOUNT_PREFERENCES,
) as Array<keyof AccountPreferences>;

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function normalizeAccountPreferences(value: unknown): AccountPreferences {
  const source = isObject(value) ? value : {};
  const next = { ...DEFAULT_ACCOUNT_PREFERENCES };
  for (const key of PREFERENCE_KEYS) {
    if (typeof source[key] === "boolean") next[key] = source[key];
  }
  return next;
}

export function mergeAccountPreferences(
  current: unknown,
  patch: unknown,
): AccountPreferences {
  const next = normalizeAccountPreferences(current);
  if (!isObject(patch)) return next;
  for (const key of PREFERENCE_KEYS) {
    if (typeof patch[key] === "boolean") next[key] = patch[key];
  }
  return next;
}

export type NotificationPreferenceKey =
  | "productUpdates"
  | "weeklyDigest"
  | "launchStatus";

const PRODUCT_NOTIFICATION_TYPES = new Set([
  "product",
  "product_update",
  "product_status",
  "need",
  "need_update",
  "need_status",
]);

const CAMPAIGN_NOTIFICATION_TYPES = new Set([
  "campaign",
  "campaign_update",
  "campaign_status",
  "campaign_order",
  "campaign_stop",
  "reward",
  "fulfillment",
  "launch",
  "launch_status",
]);

export function notificationPreferenceKey(input: {
  type?: string | null;
  entityType?: string | null;
}): NotificationPreferenceKey | null {
  const type = String(input.type ?? "").trim().toLowerCase();
  const entityType = String(input.entityType ?? "").trim().toLowerCase();

  if (["payment", "payment_success", "payment_failed", "refund", "settlement", "invoice", "security", "security_login"].includes(type)) {
    return null;
  }
  if (type === "weekly_digest") return "weeklyDigest";
  if (entityType === "product" || entityType === "need" || PRODUCT_NOTIFICATION_TYPES.has(type)) {
    return "productUpdates";
  }
  if (entityType === "campaign" || CAMPAIGN_NOTIFICATION_TYPES.has(type)) {
    return "launchStatus";
  }
  return null;
}

export function notificationAllowed(
  settings: AccountPreferences,
  input: { type?: string | null; entityType?: string | null },
) {
  const key = notificationPreferenceKey(input);
  return key ? settings[key] : true;
}

const EMAIL_ALERT_TYPES = new Set([
  "security_login",
  "security",
  "payment",
  "payment_success",
  "payment_failed",
  "refund",
  "settlement",
  "invoice",
  "support_answer",
  "support_reply",
]);

export function shouldEmailNotification(type?: string | null) {
  return EMAIL_ALERT_TYPES.has(String(type ?? "").trim().toLowerCase());
}
