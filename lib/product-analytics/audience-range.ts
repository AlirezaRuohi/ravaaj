import {
  addCalendarDays,
  localDateString,
  zonedMidnightToUtc,
  type ProductAnalyticsRange,
} from "./time";

const ZONE = "Asia/Tehran" as const;
const DAY_MS = 86_400_000;
const MAX_DAYS = 365;
const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

function validDay(raw: string) {
  const match = DATE_ONLY.exec(raw);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function parseAudiencePage(raw: string | null) {
  if (!raw || !/^\d+$/.test(raw)) return 1;
  const page = Number(raw);
  return Number.isSafeInteger(page) && page >= 1
    ? Math.min(page, 10_000)
    : 1;
}

export function parseAudienceReportRange(
  search: URLSearchParams,
  now = new Date(),
): ProductAnalyticsRange {
  const rawFrom = search.get("from")?.trim() || "";
  const rawTo = search.get("to")?.trim() || "";
  if ((rawFrom && !validDay(rawFrom)) || (rawTo && !validDay(rawTo))) {
    throw new Error("INVALID_DATE_RANGE");
  }

  const endDay = rawTo || localDateString(now, ZONE);
  const startDay = rawFrom || addCalendarDays(endDay, -29);
  const from = zonedMidnightToUtc(startDay, ZONE);
  const to = zonedMidnightToUtc(addCalendarDays(endDay, 1), ZONE);
  const duration = to.getTime() - from.getTime();
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_DAYS * DAY_MS) {
    throw new Error("INVALID_DATE_RANGE");
  }
  return {
    from, to,
    previousFrom: new Date(from.getTime() - duration),
    previousTo: from,
    timezone: ZONE,
  };
}
