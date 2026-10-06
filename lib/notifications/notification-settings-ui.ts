export type NotificationSettingsTab = "channels" | "devices" | "topics" | "privacy";
export type NotificationOverride = "on" | "off" | "inherit";
export type EditableNotificationChannel = "in_app" | "email" | "push";

export const NOTIFICATION_SETTINGS_TABS: Array<{
  id: NotificationSettingsTab;
  label: string;
}> = [
  { id: "channels", label: "روش‌های دریافت" },
  { id: "devices", label: "دستگاه‌ها" },
  { id: "topics", label: "موضوع‌ها" },
  { id: "privacy", label: "زمان و حریم خصوصی" },
];

export function normalizeNotificationSettingsTab(value: string | null | undefined): NotificationSettingsTab {
  return NOTIFICATION_SETTINGS_TABS.some((tab) => tab.id === value)
    ? value as NotificationSettingsTab
    : "channels";
}

export type EffectiveNotificationSetting = {
  enabled: boolean;
  source: "channel" | "event" | "category" | "catalog";
};

export function effectiveNotificationSetting(input: {
  globalEnabled: boolean;
  eventOverride?: NotificationOverride;
  categoryOverride?: NotificationOverride;
  catalogDefault: boolean;
}): EffectiveNotificationSetting {
  if (!input.globalEnabled) return { enabled: false, source: "channel" };
  if (input.eventOverride === "on") return { enabled: true, source: "event" };
  if (input.eventOverride === "off") return { enabled: false, source: "event" };
  if (input.categoryOverride === "on") return { enabled: true, source: "category" };
  if (input.categoryOverride === "off") return { enabled: false, source: "category" };
  return { enabled: input.catalogDefault, source: "catalog" };
}

export type ContentReviewGroup = "all" | "product" | "need" | "campaign";

export function contentReviewGroup(type: string): Exclude<ContentReviewGroup, "all"> | null {
  if (type.includes(".product.")) return "product";
  if (type.includes(".need.")) return "need";
  if (type.includes(".campaign.")) return "campaign";
  return null;
}

const PERSIAN_DIGITS = ["۰","۱","۲","۳","۴","۵","۶","۷","۸","۹"];

export function faDigits(value: string) {
  return value.replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function quietHoursSummary(input: {
  start: string;
  end: string;
  timezone: string;
}) {
  const start = faDigits(input.start);
  const end = faDigits(input.end);
  const crossesMidnight = input.start >= input.end;
  const timezone = input.timezone === "Asia/Tehran"
    ? "به‌وقت تهران"
    : `به‌وقت ${input.timezone || "منطقه زمانی انتخاب‌شده"}`;
  return `از ${start} تا ${end}${crossesMidnight ? " روز بعد" : ""}، ${timezone}`;
}
