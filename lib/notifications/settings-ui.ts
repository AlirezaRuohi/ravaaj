import type { NotificationOverride } from "@/lib/notifications/preferences";

export type NotificationSettingsTab = "channels" | "devices" | "topics" | "privacy";
export type NotificationEditableChannel = "in_app" | "email" | "push";

export const NOTIFICATION_SETTINGS_TABS: NotificationSettingsTab[] = [
  "channels",
  "devices",
  "topics",
  "privacy",
];

export function normalizeNotificationSettingsTab(value: string | null | undefined): NotificationSettingsTab {
  return NOTIFICATION_SETTINGS_TABS.includes(value as NotificationSettingsTab)
    ? value as NotificationSettingsTab
    : "channels";
}

export function normalizeNotificationSettingsTabParams(input: URLSearchParams) {
  const params = new URLSearchParams(input);
  const raw = params.get("notificationTab");
  const tab = normalizeNotificationSettingsTab(raw);
  if (raw && raw !== tab) params.delete("notificationTab");
  return { tab, params, invalid: Boolean(raw && raw !== tab) };
}

export function explicitOverrideCount(
  values: Partial<Record<NotificationEditableChannel, NotificationOverride>> | undefined,
) {
  return (["in_app", "email", "push"] as const)
    .filter((channel) => values?.[channel] === "on" || values?.[channel] === "off")
    .length;
}

export function effectiveNotificationSelection(input: {
  channelEnabled: boolean;
  eventOverride?: NotificationOverride;
  categoryOverride?: NotificationOverride;
  defaultEnabled: boolean;
}) {
  if (!input.channelEnabled) {
    return { enabled: false, source: "channel" as const };
  }
  if (input.eventOverride === "on") return { enabled: true, source: "event" as const };
  if (input.eventOverride === "off") return { enabled: false, source: "event" as const };
  if (input.categoryOverride === "on") return { enabled: true, source: "category" as const };
  if (input.categoryOverride === "off") return { enabled: false, source: "category" as const };
  return { enabled: input.defaultEnabled, source: "default" as const };
}

export function contentEventGroup(eventType: string) {
  if (eventType.startsWith("content.product.")) return "product" as const;
  if (eventType.startsWith("content.need.")) return "need" as const;
  if (eventType.startsWith("content.campaign.")) return "campaign" as const;
  return "other" as const;
}

export function quietHoursSummary(input: {
  enabled: boolean;
  start: string;
  end: string;
  timezone: string;
}) {
  const [startHour, startMinute] = input.start.split(":").map(Number);
  const [endHour, endMinute] = input.end.split(":").map(Number);
  const crossesMidnight = (endHour * 60 + endMinute) <= (startHour * 60 + startMinute);
  const zoneLabel = input.timezone === "Asia/Tehran" ? "تهران" : input.timezone;
  return `از ${input.start} تا ${input.end}${crossesMidnight ? " روز بعد" : ""}، به‌وقت ${zoneLabel}`;
}
