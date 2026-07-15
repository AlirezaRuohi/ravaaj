export type WeeklyPeriod = {
  key: string;
  label: string;
  dateRange: string;
};

type DateParts = {
  year: number;
  month: number;
  day: number;
};

const TEHRAN_TIME_ZONE = "Asia/Tehran";

function localGregorianParts(date: Date): DateParts {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TEHRAN_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const valueOf = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  return {
    year: valueOf("year"),
    month: valueOf("month"),
    day: valueOf("day"),
  };
}

function utcDateFromParts(parts: DateParts) {
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

function addUtcDays(date: Date, days: number) {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function isoDateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function persianDateParts(date: Date) {
  const parts = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    day: "numeric",
  }).formatToParts(date);

  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? "";

  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
  };
}

function formatPersianWeekRange(start: Date, end: Date) {
  const startParts = persianDateParts(start);
  const endParts = persianDateParts(end);

  if (startParts.year === endParts.year && startParts.month === endParts.month) {
    return `${startParts.day} تا ${endParts.day} ${endParts.month} ${endParts.year}`;
  }

  if (startParts.year === endParts.year) {
    return `${startParts.day} ${startParts.month} تا ${endParts.day} ${endParts.month} ${endParts.year}`;
  }

  return `${startParts.day} ${startParts.month} ${startParts.year} تا ${endParts.day} ${endParts.month} ${endParts.year}`;
}

export function getCurrentWeeklyPeriod(now = new Date()): WeeklyPeriod {
  const localDate = utcDateFromParts(localGregorianParts(now));
  const dayOfWeek = localDate.getUTCDay();
  const daysSinceSaturday = (dayOfWeek + 1) % 7;
  const start = addUtcDays(localDate, -daysSinceSaturday);
  const end = addUtcDays(start, 6);

  return {
    key: isoDateKey(start),
    label: "هفته جاری",
    dateRange: formatPersianWeekRange(start, end),
  };
}
