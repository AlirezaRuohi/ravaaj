export const ACCOUNT_SETTINGS_TAB_STORAGE_KEY = "rawag-dashboard-account-settings-tab";

export type AccountSettingsTab = "profile" | "supplementary" | "security" | "activity";

const ACCOUNT_SETTINGS_TABS = new Set<AccountSettingsTab>(["profile", "supplementary", "security", "activity"]);

export function isAccountSettingsTab(value: string | null | undefined): value is AccountSettingsTab {
  return typeof value === "string" && ACCOUNT_SETTINGS_TABS.has(value as AccountSettingsTab);
}

export function normalizeAccountSettingsTab(value: string | null | undefined): AccountSettingsTab {
  return isAccountSettingsTab(value) ? value : "profile";
}

export function normalizeLegacyNotificationSettingsParams(input: URLSearchParams) {
  const params = new URLSearchParams(input);
  const legacy = params.get("view") === "account" && params.get("accountTab") === "notifications";
  if (legacy) {
    params.set("view", "notification-settings");
    params.delete("accountTab");
  }
  return { params, redirected: legacy };
}
