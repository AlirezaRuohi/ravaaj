/** Iranian-time service consultation availability. Store instants as UTC and dates in the UI as Jalali. */
export const SERVICE_TIME_ZONE = "Asia/Tehran";
export const SERVICE_MIN_NOTICE_MS = 2 * 60 * 60 * 1000;
export const SERVICE_BOOKING_HORIZON_MS = 90 * 24 * 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: SERVICE_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function iranDayTime(date: Date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  return {
    day: [parts.year, parts.month, parts.day].join("-"),
    time: [parts.hour, parts.minute].join(":"),
  };
}

/** Convert a Gregorian day key and 24h wall-clock time in Tehran to an actual UTC instant. */
export function iranLocalToUtc(day: string, time: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const [year, month, date] = day.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const wanted = Date.UTC(year, month - 1, date, hour, minute);
  const normalized = new Date(Date.UTC(year, month - 1, date));
  if (normalized.getUTCFullYear() !== year || normalized.getUTCMonth() !== month - 1 || normalized.getUTCDate() !== date) return null;
  let guess = wanted;
  for (let attempt = 0; attempt < 3; attempt++) {
    const actual = iranDayTime(new Date(guess));
    const [aY, aM, aD] = actual.day.split("-").map(Number);
    const [aH, aMin] = actual.time.split(":").map(Number);
    const wallClock = Date.UTC(aY, aM - 1, aD, aH, aMin);
    guess += wanted - wallClock;
  }
  const result = new Date(guess);
  const verify = iranDayTime(result);
  return verify.day === day && verify.time === time ? result : null;
}

export function permittedSlot(startsAt: Date, now = new Date()) {
  const delta = startsAt.getTime() - now.getTime();
  return delta >= SERVICE_MIN_NOTICE_MS && delta <= SERVICE_BOOKING_HORIZON_MS;
}
