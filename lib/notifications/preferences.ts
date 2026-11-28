import { Prisma, type PrismaClient } from "@prisma/client";
import {
  NOTIFICATION_CHANNELS,
  PRODUCT_DRAFT_PUBLICATION_REQUESTED,
  notificationEventDefinition,
  type NotificationCategory,
  type NotificationChannel,
  type NotificationRecipientType,
} from "@/lib/notifications/catalog";

export type NotificationOverride = "on" | "off" | "inherit";

export type NotificationPreferenceSettings = {
  version: 2;
  channels: Record<NotificationChannel, boolean>;
  categories: Partial<Record<NotificationCategory, Partial<Record<NotificationChannel, NotificationOverride>>>>;
  events: Record<string, Partial<Record<NotificationChannel, NotificationOverride>>>;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: string;
    channels: { email: boolean; push: boolean };
  };
  pushDetailMode: "private" | "title";
};

type DbLike = PrismaClient | Prisma.TransactionClient;
type JsonObject = Record<string, unknown>;

const DEFAULT_QUIET_HOURS = {
  enabled: false,
  start: "22:00",
  end: "08:00",
  timezone: "Asia/Tehran",
  channels: { email: true, push: true },
} as const;

const LEGACY_PRODUCT_NEED_EVENTS = [
  "content.product.review.approved",
  "content.product.published",
  "content.product.review.needs_changes",
  "content.product.review.rejected",
  "content.product.submitted",
  "content.product.resubmitted",
  "content.need.review.approved",
  "content.need.published",
  "content.need.review.needs_changes",
  "content.need.review.rejected",
  "content.need.submitted",
  "content.need.resubmitted",
] as const;

const LEGACY_CAMPAIGN_EVENTS = [
  "content.campaign.review.approved",
  "content.campaign.published",
  "content.campaign.review.needs_changes",
  "content.campaign.review.rejected",
  "content.campaign.submitted",
  "content.campaign.resubmitted",
] as const;

const LEGACY_CAMPAIGN_ACTIVITY_EVENTS = [
  "reward.ready",
  "reward.shipped",
] as const;

const LEGACY_USER_KEYS = ["emailAlerts", "productUpdates", "weeklyDigest", "launchStatus"] as const;

export function defaultNotificationSettings(recipientType: NotificationRecipientType): NotificationPreferenceSettings {
  return {
    version: 2,
    channels: {
      in_app: true,
      email: true,
      push: false,
      sms: false,
    },
    categories: {},
    events: {},
    quietHours: { ...DEFAULT_QUIET_HOURS, channels: { ...DEFAULT_QUIET_HOURS.channels } },
    pushDetailMode: "private",
  };
}

function object(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value) ? value as JsonObject : {};
}

function legacyBoolean(source: JsonObject, key: string, fallback: boolean) {
  return typeof source[key] === "boolean" ? source[key] as boolean : fallback;
}

function setEventOverride(
  settings: NotificationPreferenceSettings,
  eventType: string,
  channel: NotificationChannel,
  value: NotificationOverride,
) {
  settings.events[eventType] = {
    ...(settings.events[eventType] ?? {}),
    [channel]: value,
  };
}

export function hasLegacyNotificationSettings(value: unknown) {
  const source = object(value);
  return LEGACY_USER_KEYS.some((key) => typeof source[key] === "boolean");
}

export function migrateLegacyUserNotificationSettings(value: unknown): NotificationPreferenceSettings {
  const source = object(value);
  const settings = defaultNotificationSettings("USER");
  const emailAlerts = legacyBoolean(source, "emailAlerts", false);
  const productUpdates = legacyBoolean(source, "productUpdates", true);
  const weeklyDigest = legacyBoolean(source, "weeklyDigest", true);
  const launchStatus = legacyBoolean(source, "launchStatus", true);

  settings.channels = {
    in_app: true,
    email: emailAlerts,
    push: false,
    sms: false,
  };

  // Existing accounts never received content-review, subscription/access or
  // weekly-digest emails from the legacy notification pipeline. Keep those
  // newly introduced email classes off until the user explicitly opts in.
  settings.categories.content_review = { email: "off" };
  settings.categories.subscription_access = { email: "off" };
  settings.categories.activity_digest = { email: "off" };

  const productNeedValue: NotificationOverride = productUpdates ? "on" : "off";
  for (const eventType of LEGACY_PRODUCT_NEED_EVENTS) {
    setEventOverride(settings, eventType, "in_app", productNeedValue);
  }

  const campaignValue: NotificationOverride = launchStatus ? "on" : "off";
  for (const eventType of LEGACY_CAMPAIGN_EVENTS) {
    setEventOverride(settings, eventType, "in_app", campaignValue);
  }
  for (const eventType of LEGACY_CAMPAIGN_ACTIVITY_EVENTS) {
    setEventOverride(settings, eventType, "in_app", campaignValue);
    setEventOverride(settings, eventType, "email", "off");
  }

  setEventOverride(settings, "activity.weekly_digest", "in_app", weeklyDigest ? "on" : "off");
  setEventOverride(settings, "activity.weekly_digest", "email", "off");
  return settings;
}

function override(value: unknown): NotificationOverride | undefined {
  return value === "on" || value === "off" || value === "inherit" ? value : undefined;
}

function time(value: unknown, fallback: string) {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : fallback;
}

export function normalizeNotificationSettings(
  value: unknown,
  recipientType: NotificationRecipientType,
): NotificationPreferenceSettings {
  const base = defaultNotificationSettings(recipientType);
  const root = object(value);
  const rawChannels = object(root.channels);
  for (const channel of NOTIFICATION_CHANNELS) {
    if (typeof rawChannels[channel] === "boolean") base.channels[channel] = rawChannels[channel] as boolean;
  }
  // SMS is intentionally impossible to enable from personal preferences in this release.
  base.channels.sms = false;

  const rawCategories = object(root.categories);
  for (const [category, raw] of Object.entries(rawCategories)) {
    const perChannel = object(raw);
    const next: Partial<Record<NotificationChannel, NotificationOverride>> = {};
    for (const channel of NOTIFICATION_CHANNELS) {
      const value = override(perChannel[channel]);
      if (value) next[channel] = value;
    }
    base.categories[category as NotificationCategory] = next;
  }

  const rawEvents = object(root.events);
  for (const [eventType, raw] of Object.entries(rawEvents)) {
    const perChannel = object(raw);
    const next: Partial<Record<NotificationChannel, NotificationOverride>> = {};
    for (const channel of NOTIFICATION_CHANNELS) {
      const value = override(perChannel[channel]);
      if (value) next[channel] = value;
    }
    base.events[eventType] = next;
  }

  const quiet = object(root.quietHours);
  const quietChannels = object(quiet.channels);
  base.quietHours = {
    enabled: typeof quiet.enabled === "boolean" ? quiet.enabled : false,
    start: time(quiet.start, DEFAULT_QUIET_HOURS.start),
    end: time(quiet.end, DEFAULT_QUIET_HOURS.end),
    timezone: typeof quiet.timezone === "string" && quiet.timezone.length <= 80 ? quiet.timezone : DEFAULT_QUIET_HOURS.timezone,
    channels: {
      email: typeof quietChannels.email === "boolean" ? quietChannels.email : true,
      push: typeof quietChannels.push === "boolean" ? quietChannels.push : true,
    },
  };
  base.pushDetailMode = root.pushDetailMode === "title" ? "title" : "private";
  return base;
}

export function mergeNotificationPreferenceSettings(
  current: NotificationPreferenceSettings,
  patch: Partial<NotificationPreferenceSettings>,
  recipientType: NotificationRecipientType,
) {
  const base = normalizeNotificationSettings(current, recipientType);

  const categories: NotificationPreferenceSettings["categories"] = { ...base.categories };
  for (const [category, values] of Object.entries(patch.categories ?? {})) {
    categories[category as NotificationCategory] = {
      ...(categories[category as NotificationCategory] ?? {}),
      ...(values ?? {}),
    };
  }

  const events: NotificationPreferenceSettings["events"] = { ...base.events };
  for (const [eventType, values] of Object.entries(patch.events ?? {})) {
    events[eventType] = {
      ...(events[eventType] ?? {}),
      ...(values ?? {}),
    };
  }

  return normalizeNotificationSettings({
    ...base,
    ...patch,
    channels: { ...base.channels, ...(patch.channels ?? {}) },
    categories,
    events,
    quietHours: {
      ...base.quietHours,
      ...(patch.quietHours ?? {}),
      channels: {
        ...base.quietHours.channels,
        ...(patch.quietHours?.channels ?? {}),
      },
    },
  }, recipientType);
}

export function recipientKey(type: NotificationRecipientType, id: string) {
  return `${type}:${id}`;
}

export async function getNotificationPreference(
  db: DbLike,
  type: NotificationRecipientType,
  id: string,
) {
  const row = await db.notificationPreference.findUnique({
    where: { recipientKey: recipientKey(type, id) },
  });
  return {
    row,
    settings: normalizeNotificationSettings(row?.settings, type),
  };
}

export function notificationPreferenceAllows(
  settings: NotificationPreferenceSettings,
  recipientType: NotificationRecipientType,
  eventType: string,
  channel: NotificationChannel,
) {
  // An approval request requires an explicit response from the owner.
  if (eventType === PRODUCT_DRAFT_PUBLICATION_REQUESTED) {
    return recipientType === "USER" && (channel === "email" || channel === "in_app");
  }
  if (channel === "sms" || !settings.channels[channel]) return false;
  const definition = notificationEventDefinition(eventType);
  const eventOverride = settings.events[eventType]?.[channel];
  if (eventOverride === "on") return true;
  if (eventOverride === "off") return false;
  const categoryOverride = settings.categories[definition.category]?.[channel];
  if (categoryOverride === "on") return true;
  if (categoryOverride === "off") return false;
  return definition.defaultChannels[recipientType][channel];
}

export async function upsertNotificationPreference(input: {
  db: DbLike;
  recipientType: NotificationRecipientType;
  recipientId: string;
  patch: Partial<NotificationPreferenceSettings>;
  expectedEtag?: number;
  fallbackSettings?: NotificationPreferenceSettings;
  migratedFrom?: string | null;
}) {
  const key = recipientKey(input.recipientType, input.recipientId);
  const current = await input.db.notificationPreference.findUnique({ where: { recipientKey: key } });
  if (input.expectedEtag !== undefined && current && current.etag !== input.expectedEtag) {
    const error = new Error("notification_preference_conflict");
    (error as Error & { code?: string }).code = "PREFERENCE_CONFLICT";
    throw error;
  }
  const currentSettings = current
    ? normalizeNotificationSettings(current.settings, input.recipientType)
    : normalizeNotificationSettings(
        input.fallbackSettings ?? defaultNotificationSettings(input.recipientType),
        input.recipientType,
      );
  const merged = mergeNotificationPreferenceSettings(currentSettings, input.patch, input.recipientType);

  const data = {
    recipientKey: key,
    recipientType: input.recipientType,
    userId: input.recipientType === "USER" ? input.recipientId : null,
    adminId: input.recipientType === "ADMIN" ? input.recipientId : null,
    version: 2,
    settings: merged as unknown as Prisma.InputJsonValue,
    migratedFrom: current?.migratedFrom ?? input.migratedFrom ?? null,
  };
  const row = current
    ? await input.db.notificationPreference.update({
        where: { id: current.id },
        data: { settings: data.settings, version: 2, etag: { increment: 1 } },
      })
    : await input.db.notificationPreference.create({ data });
  return { row, settings: merged };
}

export async function notificationPolicyDecision(
  db: DbLike,
  eventType: string,
  channel: NotificationChannel,
) {
  if (channel === "sms" && process.env.NOTIFICATION_SMS_ENABLED !== "true") {
    return { allowed: false as const, reason: "channel_disabled" as const };
  }
  const [globalPolicy, eventPolicy] = await Promise.all([
    db.notificationPolicy.findUnique({ where: { eventType_channel: { eventType: "*", channel } } }),
    db.notificationPolicy.findUnique({ where: { eventType_channel: { eventType, channel } } }),
  ]);
  if (globalPolicy && !globalPolicy.enabled) {
    return { allowed: false as const, reason: "channel_disabled" as const };
  }
  if (eventPolicy && !eventPolicy.enabled) {
    return { allowed: false as const, reason: "event_disabled" as const };
  }
  return { allowed: true as const, reason: null };
}

export async function notificationPolicyAllows(
  db: DbLike,
  eventType: string,
  channel: NotificationChannel,
) {
  return (await notificationPolicyDecision(db, eventType, channel)).allowed;
}
