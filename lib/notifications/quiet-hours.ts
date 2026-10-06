import type { NotificationChannel } from "@/lib/notifications/catalog";
import type { NotificationPreferenceSettings } from "@/lib/notifications/preferences";

type LocalParts = { year: number; month: number; day: number; hour: number; minute: number };

function parseClock(value: string) {
  const match = /^(\d{2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function localParts(date: Date, timeZone: string): LocalParts | null {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
    return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour"), minute: value("minute") };
  } catch {
    return null;
  }
}

function addLocalDays(parts: LocalParts, days: number): LocalParts {
  const shifted = new Date(Date.UTC(parts.year, parts.month - 1, parts.day + days, parts.hour, parts.minute));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: parts.hour,
    minute: parts.minute,
  };
}

function wallTimeToUtc(parts: LocalParts, timeZone: string) {
  const wall = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  let guess = wall;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const observed = localParts(new Date(guess), timeZone);
    if (!observed) return null;
    const observedWall = Date.UTC(observed.year, observed.month - 1, observed.day, observed.hour, observed.minute);
    const correction = wall - observedWall;
    if (correction === 0) break;
    guess += correction;
  }
  return new Date(guess);
}

function isQuietMinute(minute: number, start: number, end: number) {
  if (start === end) return true;
  return start < end ? minute >= start && minute < end : minute >= start || minute < end;
}

export function notificationQuietHoursUntil(
  settings: NotificationPreferenceSettings,
  channel: NotificationChannel,
  now = new Date(),
) {
  if (!settings.quietHours.enabled || (channel !== "email" && channel !== "push")) return null;
  if (!settings.quietHours.channels[channel]) return null;

  const start = parseClock(settings.quietHours.start);
  const end = parseClock(settings.quietHours.end);
  if (start === null || end === null) return null;

  const local = localParts(now, settings.quietHours.timezone);
  if (!local) return null;
  const minute = local.hour * 60 + local.minute;
  if (!isQuietMinute(minute, start, end)) return null;

  const endHour = Math.floor(end / 60);
  const endMinute = end % 60;
  const overnight = start >= end;
  const endTomorrow = overnight && minute >= start;
  const targetDate = endTomorrow ? addLocalDays(local, 1) : local;
  const candidate = wallTimeToUtc(
    { ...targetDate, hour: endHour, minute: endMinute },
    settings.quietHours.timezone,
  );
  if (!candidate) return null;

  let safe = candidate;
  for (let attempt = 0; attempt < 8 && safe.getTime() <= now.getTime(); attempt += 1) {
    safe = new Date(safe.getTime() + 30 * 60_000);
  }
  return safe.getTime() > now.getTime() ? safe : null;
}
