export type WeeklyPeriod = {
  key: string;
  label: string;
  dateRange: string;
};

export type WeeklyWindow = WeeklyPeriod & {
  startAt: Date;
  endAtExclusive: Date;
  previousStartAt: Date;
  previousEndAtExclusive: Date;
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

function datePartsFromUtcCalendar(date: Date): DateParts {
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
  };
}

function zonedOffsetMs(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);

  const valueOf = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);

  const representedAsUtc = Date.UTC(
    valueOf("year"),
    valueOf("month") - 1,
    valueOf("day"),
    valueOf("hour"),
    valueOf("minute"),
    valueOf("second"),
  );

  return representedAsUtc - date.getTime();
}

// Convert a Tehran calendar date at 00:00 to its exact UTC instant. The
// two-pass offset calculation keeps this correct even if timezone rules change.
function tehranMidnightUtc(parts: DateParts) {
  const localWallClockAsUtc = Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0);
  let instantMs = localWallClockAsUtc;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const offset = zonedOffsetMs(new Date(instantMs), TEHRAN_TIME_ZONE);
    instantMs = localWallClockAsUtc - offset;
  }

  return new Date(instantMs);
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

export function getCurrentWeeklyWindow(now = new Date()): WeeklyWindow {
  const localDate = utcDateFromParts(localGregorianParts(now));
  const dayOfWeek = localDate.getUTCDay();
  const daysSinceSaturday = (dayOfWeek + 1) % 7;
  const startCalendar = addUtcDays(localDate, -daysSinceSaturday);
  const endCalendar = addUtcDays(startCalendar, 6);
  const nextStartCalendar = addUtcDays(startCalendar, 7);
  const previousStartCalendar = addUtcDays(startCalendar, -7);

  return {
    key: isoDateKey(startCalendar),
    label: "هفته جاری",
    dateRange: formatPersianWeekRange(startCalendar, endCalendar),
    startAt: tehranMidnightUtc(datePartsFromUtcCalendar(startCalendar)),
    endAtExclusive: tehranMidnightUtc(datePartsFromUtcCalendar(nextStartCalendar)),
    previousStartAt: tehranMidnightUtc(datePartsFromUtcCalendar(previousStartCalendar)),
    previousEndAtExclusive: tehranMidnightUtc(datePartsFromUtcCalendar(startCalendar)),
  };
}

export function getCurrentWeeklyPeriod(now = new Date()): WeeklyPeriod {
  const window = getCurrentWeeklyWindow(now);
  return {
    key: window.key,
    label: window.label,
    dateRange: window.dateRange,
  };
}
