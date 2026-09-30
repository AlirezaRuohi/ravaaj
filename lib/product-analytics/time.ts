export const PRODUCT_ANALYTICS_TIMEZONES = ["Asia/Tehran"] as const;

export type ProductAnalyticsTimezone = (typeof PRODUCT_ANALYTICS_TIMEZONES)[number];

export type ProductAnalyticsRange = {
  from: Date;
  to: Date;
  previousFrom: Date;
  previousTo: Date;
  timezone: ProductAnalyticsTimezone;
};

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function assertTimezone(value: string): ProductAnalyticsTimezone {
  if ((PRODUCT_ANALYTICS_TIMEZONES as readonly string[]).includes(value)) {
    return value as ProductAnalyticsTimezone;
  }
  throw new Error("INVALID_TIMEZONE");
}

function formatter(timezone: string) {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
}

function zonedParts(date: Date, timezone: string) {
  const parts = formatter(timezone).formatToParts(date);
  const read = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  return {
    year: read("year"),
    month: read("month"),
    day: read("day"),
    hour: read("hour"),
    minute: read("minute"),
    second: read("second"),
  };
}

export function localDateString(date: Date, timezone: ProductAnalyticsTimezone) {
  const parts = zonedParts(date, timezone);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function addCalendarDays(value: string, days: number) {
  const match = DATE_ONLY.exec(value);
  if (!match) throw new Error("INVALID_DATE");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  const pad = (item: number) => String(item).padStart(2, "0");
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function zonedMidnightToUtc(value: string, timezone: ProductAnalyticsTimezone) {
  const match = DATE_ONLY.exec(value);
  if (!match) throw new Error("INVALID_DATE");
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const targetAsUtc = Date.UTC(year, month - 1, day, 0, 0, 0);

  let guess = targetAsUtc;
  for (let index = 0; index < 3; index += 1) {
    const parts = zonedParts(new Date(guess), timezone);
    const observedAsUtc = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
    );
    guess += targetAsUtc - observedAsUtc;
  }
  return new Date(guess);
}

function parseBoundary(raw: string, timezone: ProductAnalyticsTimezone) {
  if (DATE_ONLY.test(raw)) return zonedMidnightToUtc(raw, timezone);
  const date = new Date(raw);
  if (!Number.isFinite(date.getTime())) throw new Error("INVALID_RANGE");
  return date;
}

export function parseProductAnalyticsRange(
  search: URLSearchParams,
  now = new Date(),
  maxHistoryDays = 180,
): ProductAnalyticsRange {
  const timezone = assertTimezone(search.get("timezone") || "Asia/Tehran");
  const rawFrom = search.get("from");
  const rawTo = search.get("to");

  let from: Date;
  let to: Date;

  if (rawFrom || rawTo) {
    if (!rawFrom || !rawTo) throw new Error("INCOMPLETE_RANGE");
    from = parseBoundary(rawFrom, timezone);
    to = parseBoundary(rawTo, timezone);
  } else {
    const today = localDateString(now, timezone);
    to = zonedMidnightToUtc(today, timezone);
    from = zonedMidnightToUtc(addCalendarDays(today, -30), timezone);
  }

  if (!Number.isFinite(from.getTime()) || !Number.isFinite(to.getTime()) || from >= to) {
    throw new Error("INVALID_RANGE");
  }

  const duration = to.getTime() - from.getTime();
  const safeMaxHistoryDays = Math.max(1, Math.min(365, Math.floor(maxHistoryDays)));
  if (duration > safeMaxHistoryDays * 86400000) throw new Error("RANGE_TOO_LARGE");

  return {
    from,
    to,
    previousFrom: new Date(from.getTime() - duration),
    previousTo: from,
    timezone,
  };
}
