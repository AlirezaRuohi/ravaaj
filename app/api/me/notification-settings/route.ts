import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { authenticatedWriteRateLimit } from "@/lib/security/rate-limit";
import {
  NOTIFICATION_EVENT_CATALOG,
  type NotificationCategory,
  type NotificationChannel,
} from "@/lib/notifications/catalog";
import {
  defaultNotificationSettings,
  getNotificationPreference,
  hasLegacyNotificationSettings,
  mergeNotificationPreferenceSettings,
  migrateLegacyUserNotificationSettings,
  upsertNotificationPreference,
  type NotificationOverride,
  type NotificationPreferenceSettings,
} from "@/lib/notifications/preferences";
import { mergeAccountPreferences } from "@/lib/account/preferences";

export const dynamic = "force-dynamic";

const CHANNELS = new Set<NotificationChannel>(["in_app", "email", "push"]);
const OVERRIDES = new Set<NotificationOverride>(["on", "off", "inherit"]);
const CATEGORIES = new Set<NotificationCategory>(
  Object.values(NOTIFICATION_EVENT_CATALOG).map((item) => item.category),
);
const EVENT_TYPES = new Set(Object.keys(NOTIFICATION_EVENT_CATALOG));

function privateJson(data: unknown, init?: ResponseInit) {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(data, { ...init, headers });
}

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function validClock(value: unknown) {
  return typeof value === "string" && /^(?:[01]\\d|2[0-3]):[0-5]\\d$/.test(value);
}

function validTimeZone(value: unknown) {
  if (typeof value !== "string" || value.length > 80) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value }).format(new Date());
    return true;
  } catch {
    return false;
  }
}

function patchFromBody(value: unknown): Partial<NotificationPreferenceSettings> {
  const root = object(value);
  const patch: Partial<NotificationPreferenceSettings> = {};

  if (root.channels !== undefined) {
    const raw = object(root.channels);
    const channels: Partial<Record<NotificationChannel, boolean>> = {};
    for (const [key, val] of Object.entries(raw)) {
      if (!CHANNELS.has(key as NotificationChannel) || typeof val !== "boolean") {
        throw new Error("INVALID_CHANNEL_SETTING");
      }
      channels[key as NotificationChannel] = val;
    }
    patch.channels = channels as NotificationPreferenceSettings["channels"];
  }

  if (root.categories !== undefined) {
    const categories: NotificationPreferenceSettings["categories"] = {};
    for (const [category, rawValue] of Object.entries(object(root.categories))) {
      if (!CATEGORIES.has(category as NotificationCategory)) throw new Error("INVALID_CATEGORY_SETTING");
      const perChannel: Partial<Record<NotificationChannel, NotificationOverride>> = {};
      for (const [channel, rawOverride] of Object.entries(object(rawValue))) {
        if (!CHANNELS.has(channel as NotificationChannel) || !OVERRIDES.has(rawOverride as NotificationOverride)) {
          throw new Error("INVALID_CATEGORY_SETTING");
        }
        perChannel[channel as NotificationChannel] = rawOverride as NotificationOverride;
      }
      categories[category as NotificationCategory] = perChannel;
    }
    patch.categories = categories;
  }

  if (root.events !== undefined) {
    const events: NotificationPreferenceSettings["events"] = {};
    for (const [eventType, rawValue] of Object.entries(object(root.events))) {
      if (!EVENT_TYPES.has(eventType)) throw new Error("INVALID_EVENT_SETTING");
      const perChannel: Partial<Record<NotificationChannel, NotificationOverride>> = {};
      for (const [channel, rawOverride] of Object.entries(object(rawValue))) {
        if (!CHANNELS.has(channel as NotificationChannel) || !OVERRIDES.has(rawOverride as NotificationOverride)) {
          throw new Error("INVALID_EVENT_SETTING");
        }
        perChannel[channel as NotificationChannel] = rawOverride as NotificationOverride;
      }
      events[eventType] = perChannel;
    }
    patch.events = events;
  }

  if (root.quietHours !== undefined) {
    const quiet = object(root.quietHours);
    if (!validClock(quiet.start) || !validClock(quiet.end) || !validTimeZone(quiet.timezone)) {
      throw new Error("INVALID_QUIET_HOURS");
    }
    patch.quietHours = {
      enabled: quiet.enabled === true,
      start: quiet.start as string,
      end: quiet.end as string,
      timezone: quiet.timezone as string,
      channels: {
        email: object(quiet.channels).email !== false,
        push: object(quiet.channels).push !== false,
      },
    };
  }

  if (root.pushDetailMode !== undefined) {
    if (root.pushDetailMode !== "private" && root.pushDetailMode !== "title") {
      throw new Error("INVALID_PUSH_DETAIL_SETTING");
    }
    patch.pushDetailMode = root.pushDetailMode;
  }

  return patch;
}

function catalogForClient() {
  const categories = new Map<string, {
    key: string;
    events: Array<{
      type: string;
      label: string;
      defaultChannels: { in_app: boolean; email: boolean; push: boolean };
    }>;
  }>();
  for (const [type, definition] of Object.entries(NOTIFICATION_EVENT_CATALOG)) {
    if (definition.category === "admin_operations") continue;
    const row = categories.get(definition.category) ?? { key: definition.category, events: [] };
    row.events.push({
      type,
      label: definition.label,
      defaultChannels: {
        in_app: definition.defaultChannels.USER.in_app,
        email: definition.defaultChannels.USER.email,
        push: definition.defaultChannels.USER.push,
      },
    });
    categories.set(definition.category, row);
  }
  return Array.from(categories.values());
}

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson({ loggedIn: false }, { status: 401 });
  }

  const [user, preference, activePushDevices] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        email: true,
        phone: true,
        emailVerifiedAt: true,
        phoneVerifiedAt: true,
        notificationSettings: true,
      },
    }),
    getNotificationPreference(prisma, "USER", userId),
    prisma.pushSubscription.count({ where: { userId, status: "active" } }),
  ]);
  if (!user) return privateJson({ loggedIn: false }, { status: 404 });

  const legacy = object(user.notificationSettings);
  const fallbackSettings = hasLegacyNotificationSettings(user.notificationSettings)
    ? migrateLegacyUserNotificationSettings(user.notificationSettings)
    : defaultNotificationSettings("USER");
  const effectiveSettings = preference.row ? preference.settings : fallbackSettings;
  return privateJson({
    loggedIn: true,
    settings: effectiveSettings,
    etag: preference.row?.etag ?? 0,
    catalog: catalogForClient(),
    capabilities: {
      verifiedEmail: Boolean(user.emailVerifiedAt),
      verifiedPhone: Boolean(user.phoneVerifiedAt),
      email: user.emailVerifiedAt ? user.email : null,
      phone: user.phoneVerifiedAt ? user.phone : null,
      activePushDevices,
      pushServerConfigured: Boolean(process.env.WEB_PUSH_VAPID_PUBLIC_KEY && process.env.WEB_PUSH_VAPID_PRIVATE_KEY && process.env.WEB_PUSH_VAPID_SUBJECT),
      smsAvailable: false,
    },
    legacy: {
      publicProfile: legacy.publicProfile !== false,
    },
  });
}

export async function POST(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) {
    return privateJson(
      { ok: false, title: "نیاز به ورود", message: "برای تغییر تنظیمات ابتدا وارد حساب شو." },
      { status: 401 },
    );
  }
  const limited = await authenticatedWriteRateLimit("notification-settings-v2", userId, { limit: 40 });
  if (limited) return limited;

  const bodyResult = await readBoundedJsonObject(request, 32 * 1024);
  if (!bodyResult.ok) return privateJson({ ok: false, title: "درخواست نامعتبر", message: bodyResult.message }, { status: bodyResult.status });
  const body = object(bodyResult.value);
  const expectedEtag = Number.isInteger(body.etag) ? Number(body.etag) : undefined;
  let patch: Partial<NotificationPreferenceSettings>;
  try {
    patch = patchFromBody(body.patch);
  } catch {
    return privateJson(
      { ok: false, title: "تنظیم نامعتبر", message: "یکی از گزینه‌های اعلان معتبر نیست. صفحه را تازه کن و دوباره تلاش کن." },
      { status: 400 },
    );
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { emailVerifiedAt: true, notificationSettings: true },
  });
  if (!user) return privateJson({ ok: false, message: "حساب پیدا نشد." }, { status: 404 });

  const current = await getNotificationPreference(prisma, "USER", userId);
  const legacyFallback = hasLegacyNotificationSettings(user.notificationSettings)
    ? migrateLegacyUserNotificationSettings(user.notificationSettings)
    : defaultNotificationSettings("USER");
  const currentSettings = current.row ? current.settings : legacyFallback;
  const nextPreview = mergeNotificationPreferenceSettings(currentSettings, patch, "USER");
  if (nextPreview.channels.email && !user.emailVerifiedAt) {
    return privateJson(
      {
        ok: false,
        code: "VERIFIED_EMAIL_REQUIRED",
        title: "اول ایمیلت را تأیید کن",
        message: "اعلان ایمیلی فقط به ایمیل تأییدشدهٔ حسابت ارسال می‌شود.",
      },
      { status: 409 },
    );
  }

  try {
    const result = await prisma.$transaction(async (tx) => {
      const updated = await upsertNotificationPreference({
        db: tx,
        recipientType: "USER",
        recipientId: userId,
        patch,
        expectedEtag,
        fallbackSettings: legacyFallback,
        migratedFrom: !current.row && hasLegacyNotificationSettings(user.notificationSettings)
          ? "legacy-user-notificationSettings-runtime"
          : null,
      });
      const legacy = mergeAccountPreferences(user.notificationSettings, {
        emailAlerts: updated.settings.channels.email,
        productUpdates: updated.settings.channels.in_app,
      });
      await tx.user.update({
        where: { id: userId },
        data: { notificationSettings: JSON.parse(JSON.stringify(legacy)) as Prisma.InputJsonValue },
      });
      return updated;
    });
    return privateJson({
      ok: true,
      settings: result.settings,
      etag: result.row.etag,
      message: "تنظیمات اعلان ذخیره شد.",
    });
  } catch (error) {
    if ((error as Error & { code?: string })?.code === "PREFERENCE_CONFLICT") {
      const latest = await getNotificationPreference(prisma, "USER", userId);
      return privateJson(
        {
          ok: false,
          code: "PREFERENCE_CONFLICT",
          settings: latest.settings,
          etag: latest.row?.etag ?? 0,
          title: "تنظیمات از جای دیگری تغییر کرده",
          message: "آخرین تنظیمات حساب را آوردیم. تغییرت را دوباره روی همین نسخه انجام بده.",
        },
        { status: 409 },
      );
    }
    console.error("Notification preference update failed", {
      userId,
      error: error instanceof Error ? error.message : String(error),
    });
    return privateJson(
      {
        ok: false,
        title: "ذخیره انجام نشد",
        message: "تغییرات ذخیره نشد. وضعیت قبلی برگردانده شد؛ دوباره تلاش کن.",
      },
      { status: 500 },
    );
  }
}
