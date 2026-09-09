export type AccountPreferences = {
  productUpdates: boolean;
  weeklyDigest: boolean;
  launchStatus: boolean;
  emailAlerts: boolean;
  publicProfile: boolean;
};

export const DEFAULT_ACCOUNT_PREFERENCES: AccountPreferences = {
  productUpdates: true,
  weeklyDigest: true,
  launchStatus: true,
  emailAlerts: false,
  publicProfile: true,
};

export type MakerFollowNotificationPreferences = {
  newProducts: boolean;
  newCampaigns: boolean;
  updates: boolean;
  importantActivity: boolean;
};

export const DEFAULT_MAKER_FOLLOW_NOTIFICATION_PREFERENCES: MakerFollowNotificationPreferences = {
  newProducts: true,
  newCampaigns: true,
  updates: true,
  importantActivity: true,
};

const MAKER_FOLLOW_SETTINGS_KEY = "makerFollowNotifications";

const PREFERENCE_KEYS = Object.keys(
  DEFAULT_ACCOUNT_PREFERENCES,
) as Array<keyof AccountPreferences>;

const MAKER_FOLLOW_PREFERENCE_KEYS = Object.keys(
  DEFAULT_MAKER_FOLLOW_NOTIFICATION_PREFERENCES,
) as Array<keyof MakerFollowNotificationPreferences>;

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

/**
 * Account preference writes intentionally preserve notification sub-settings
 * owned by other features (for example per-Maker follow preferences).
 */
export function mergeAccountPreferences(
  current: unknown,
  patch: unknown,
): AccountPreferences & Record<string, unknown> {
  const source = isObject(current) ? current : {};
  const next: Record<string, unknown> = {
    ...source,
    ...normalizeAccountPreferences(current),
  };
  if (isObject(patch)) {
    for (const key of PREFERENCE_KEYS) {
      if (typeof patch[key] === "boolean") next[key] = patch[key];
    }
  }
  return next as AccountPreferences & Record<string, unknown>;
}

export function normalizeMakerFollowNotificationPreferences(
  value: unknown,
): MakerFollowNotificationPreferences {
  const source = isObject(value) ? value : {};
  const next = { ...DEFAULT_MAKER_FOLLOW_NOTIFICATION_PREFERENCES };
  for (const key of MAKER_FOLLOW_PREFERENCE_KEYS) {
    if (typeof source[key] === "boolean") next[key] = source[key];
  }
  return next;
}

export function getMakerFollowNotificationPreferences(
  settings: unknown,
  workspaceId: string,
): MakerFollowNotificationPreferences {
  const root = isObject(settings) ? settings : {};
  const makerSettings = isObject(root[MAKER_FOLLOW_SETTINGS_KEY])
    ? root[MAKER_FOLLOW_SETTINGS_KEY] as Record<string, unknown>
    : {};
  return normalizeMakerFollowNotificationPreferences(makerSettings[workspaceId]);
}

export function mergeMakerFollowNotificationPreferences(
  settings: unknown,
  workspaceId: string,
  patch: unknown,
): Record<string, unknown> {
  const root = isObject(settings) ? { ...settings } : {};
  const currentMakerSettings = isObject(root[MAKER_FOLLOW_SETTINGS_KEY])
    ? { ...(root[MAKER_FOLLOW_SETTINGS_KEY] as Record<string, unknown>) }
    : {};
  const current = normalizeMakerFollowNotificationPreferences(currentMakerSettings[workspaceId]);
  const sourcePatch = isObject(patch) ? patch : {};
  const next = { ...current };
  for (const key of MAKER_FOLLOW_PREFERENCE_KEYS) {
    if (typeof sourcePatch[key] === "boolean") next[key] = sourcePatch[key];
  }
  currentMakerSettings[workspaceId] = next;
  root[MAKER_FOLLOW_SETTINGS_KEY] = currentMakerSettings;
  return root;
}

export function removeMakerFollowNotificationPreferences(
  settings: unknown,
  workspaceId: string,
): Record<string, unknown> {
  const root = isObject(settings) ? { ...settings } : {};
  if (!isObject(root[MAKER_FOLLOW_SETTINGS_KEY])) return root;
  const currentMakerSettings = { ...(root[MAKER_FOLLOW_SETTINGS_KEY] as Record<string, unknown>) };
  delete currentMakerSettings[workspaceId];
  if (Object.keys(currentMakerSettings).length) {
    root[MAKER_FOLLOW_SETTINGS_KEY] = currentMakerSettings;
  } else {
    delete root[MAKER_FOLLOW_SETTINGS_KEY];
  }
  return root;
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
