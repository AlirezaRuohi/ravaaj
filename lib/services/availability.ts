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


/**
 * Default availability when there are no future admin-defined consultation slots.
 * Slots are virtual until booked, so opening the calendar never creates database rows.
 */
export const SERVICE_AUTOMATIC_SLOT_PREFIX = "auto-";
export const SERVICE_AUTOMATIC_SLOT_MINUTES = 30;

export type AutomaticConsultationSlot = {
  id: string;
  day: string;
  time: string;
  startsAt: Date;
  endsAt: Date;
};

function dateKeyPlusDays(day: string, offset: number): string {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date + offset)).toISOString().slice(0, 10);
}

export function automaticSlotForDayTime(
  day: string, time: string, now = new Date()
): AutomaticConsultationSlot | null {
  if (!/^([01]\d|2[0-3]):(00|30)$/.test(time)) return null;
  const startsAt = iranLocalToUtc(day, time);
  if (!startsAt || !permittedSlot(startsAt, now)) return null;
  const endsAt = new Date(startsAt.getTime() + SERVICE_AUTOMATIC_SLOT_MINUTES * 60_000);
  return {
    id: SERVICE_AUTOMATIC_SLOT_PREFIX + day + "-" + time,
    day, time, startsAt, endsAt,
  };
}

export function automaticSlotFromId(id: string, now = new Date()): AutomaticConsultationSlot | null {
  const match = /^auto-(\d{4}-\d{2}-\d{2})-([01]\d|2[0-3]):(00|30)$/.exec(id);
  if (!match) return null;
  return automaticSlotForDayTime(match[1], match[2] + ":" + match[3], now);
}

export function automaticSlotsForDay(day: string, now = new Date()): AutomaticConsultationSlot[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return [];
  const slots: AutomaticConsultationSlot[] = [];
  for (let h = 0; h < 24; h++) {
    for (const minute of ["00", "30"]) {
      const time = String(h).padStart(2, "0") + ":" + minute;
      const candidate = automaticSlotForDayTime(day, time, now);
      if (candidate) slots.push(candidate);
    }
  }
  return slots;
}

export function automaticAvailableDays(now = new Date()): string[] {
  const today = iranDayTime(now).day;
  const days: string[] = [];
  for (let offset = 0; offset <= 90; offset++) {
    const day = dateKeyPlusDays(today, offset);
    // No need to construct all 48 intervals just to know if a day has eligible hours.
    const first = iranLocalToUtc(day, "00:00");
    const last = iranLocalToUtc(day, "23:30");
    if (!first || !last) continue;
    const earliest = now.getTime() + SERVICE_MIN_NOTICE_MS;
    const latest = now.getTime() + SERVICE_BOOKING_HORIZON_MS;
    if (last.getTime() >= earliest && first.getTime() <= latest) days.push(day);
  }
  return days;
}
