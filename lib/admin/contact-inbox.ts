/**
 * Shared, framework-free helpers for the admin contact inbox.
 *
 * Contact form messages live in `contact_messages` and keep their status as a
 * plain string column, so unknown/legacy values must never crash the UI.
 */

export const CONTACT_MESSAGE_STATUSES = [
  "new",
  "read",
  "awaiting_reply",
  "replied",
  "closed",
] as const;

export type ContactMessageStatus = (typeof CONTACT_MESSAGE_STATUSES)[number];

const STATUS_LABELS: Record<string, string> = {
  new: "جدید",
  read: "خوانده‌شده",
  awaiting_reply: "در انتظار پاسخ",
  replied: "پاسخ‌داده‌شده",
  closed: "بسته‌شده",
};

const STATUS_TONES: Record<string, "violet" | "slate" | "amber" | "emerald" | "blue"> = {
  new: "violet",
  read: "slate",
  awaiting_reply: "amber",
  replied: "emerald",
  closed: "blue",
};

export function isContactMessageStatus(value: unknown): value is ContactMessageStatus {
  return typeof value === "string" && (CONTACT_MESSAGE_STATUSES as readonly string[]).includes(value);
}

export function contactMessageStatusLabel(status: unknown): string {
  const key = typeof status === "string" ? status.trim() : "";
  if (!key) return "نامشخص";
  return STATUS_LABELS[key] ?? key;
}

export function contactMessageStatusTone(status: unknown): "violet" | "slate" | "amber" | "emerald" | "blue" {
  const key = typeof status === "string" ? status.trim() : "";
  return STATUS_TONES[key] ?? "slate";
}

/** Returns a normalized status filter: one of the known statuses, or "" for all. */
export function normalizeContactMessageStatusFilter(value: unknown): string {
  const candidate = typeof value === "string" ? value.trim().toLowerCase() : "";
  return isContactMessageStatus(candidate) ? candidate : "";
}

const REPLY_STATUS_LABELS: Record<string, string> = {
  draft: "پیش‌نویس",
  sending: "در حال ارسال",
  sent: "ارسال‌شده",
  failed: "ارسال ناموفق",
};

export function contactReplyStatusLabel(status: unknown): string {
  const key = typeof status === "string" ? status.trim() : "";
  if (!key) return "نامشخص";
  return REPLY_STATUS_LABELS[key] ?? key;
}

const ISO_DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/** Validates a `YYYY-MM-DD` calendar date, rejecting impossible days. */
export function parseIsoDateOnly(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const candidate = value.trim();
  if (!ISO_DATE_ONLY.test(candidate)) return null;
  const [year, month, day] = candidate.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year
    || date.getUTCMonth() !== month - 1
    || date.getUTCDate() !== day
  ) {
    return null;
  }
  return candidate;
}

// Iran observes a fixed +03:30 offset (no DST since 2022), which keeps day
// boundaries stable for admin date filters.
const TEHRAN_OFFSET = "+03:30";

/**
 * Converts an inclusive `YYYY-MM-DD` day into UTC instants for filtering.
 * `end` is exclusive (start of the following day).
 */
export function tehranDayBounds(date: string): { start: Date; end: Date } | null {
  const parsed = parseIsoDateOnly(date);
  if (!parsed) return null;
  const start = new Date(`${parsed}T00:00:00.000${TEHRAN_OFFSET}`);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return null;
  return { start, end };
}

/** Shortens long message bodies for list previews without breaking words. */
export function contactMessageExcerpt(value: unknown, maxLength = 140): string {
  const text = typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
  if (!text) return "";
  const characters = Array.from(text);
  if (characters.length <= maxLength) return text;
  return `${characters.slice(0, maxLength).join("").trimEnd()}…`;
}

/** Contact form stores an arbitrary contact value; only treat clear emails as emailed replies. */
export function isEmailableContact(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (!email || email.length > 254 || /\s/u.test(email)) return false;
  const at = email.indexOf("@");
  return at > 0 && at === email.lastIndexOf("@") && email.indexOf(".", at) > at + 1;
}
