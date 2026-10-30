export type TextValidationOptions = {
  min?: number;
  max: number;
  multiline?: boolean;
};

export type PublicUrlValidationOptions = {
  max?: number;
  httpsOnly?: boolean;
  allowBareDomain?: boolean;
};

const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;
const SINGLE_LINE_BREAKS = /[\r\n\t]/u;
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function normalizeInputDigits(value: unknown): string {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

export function normalizeInputText(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/gu, " ").trim() : "";
}

export function isValidTextInput(value: unknown, options: TextValidationOptions): boolean {
  if (typeof value !== "string") return false;
  const normalized = value.trim();
  const length = Array.from(normalized).length;
  if (length < (options.min ?? 0) || length > options.max) return false;
  if (CONTROL_CHARACTERS.test(value)) return false;
  if (!options.multiline && SINGLE_LINE_BREAKS.test(value)) return false;
  return true;
}

export function isValidPersonName(value: unknown, options: { min?: number; max?: number } = {}): boolean {
  if (typeof value !== "string") return false;
  const normalized = normalizeInputText(value);
  if (!isValidTextInput(normalized, { min: options.min ?? 2, max: options.max ?? 120 })) return false;
  return /^[\p{L}\p{M}]+(?:[ \u200c'’.-][\p{L}\p{M}]+)*$/u.test(normalized);
}

export function isValidEmailAddress(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const email = value.trim();
  if (!email || email.length > 254 || /\s/u.test(email)) return false;
  const parts = email.split("@");
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || !domain || domain.length > 253) return false;
  if (!/^[A-Z0-9.!#$%&'*+/=?^`{|}~-]+$/i.test(local)) return false;
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) return false;
  const labels = domain.split(".");
  if (labels.length < 2) return false;
  return labels.every((label) => label.length >= 1 && label.length <= 63
    && /^[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?$/i.test(label));
}

export function normalizeIranianPhone(value: unknown): string {
  let phone = normalizeInputDigits(value).replace(/[\s().-]/gu, "");
  if (phone.startsWith("+98")) phone = `0${phone.slice(3)}`;
  else if (phone.startsWith("0098")) phone = `0${phone.slice(4)}`;
  else if (phone.startsWith("98") && phone.length === 12) phone = `0${phone.slice(2)}`;
  return phone;
}

export function isValidIranianPhone(value: unknown): boolean {
  const phone = normalizeIranianPhone(value);
  return /^0\d{10}$/.test(phone);
}

export function isValidIranianMobile(value: unknown): boolean {
  const phone = normalizeIranianPhone(value);
  return /^09\d{9}$/.test(phone);
}

export function isValidIranianPostalCode(value: unknown): boolean {
  return /^\d{10}$/.test(normalizeInputDigits(value).replace(/\s/gu, ""));
}

export function isValidSlug(value: unknown, max = 70): boolean {
  if (typeof value !== "string") return false;
  const slug = value.trim();
  return slug.length > 0 && slug.length <= max
    && /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u.test(slug);
}

function isPrivateIpv4(hostname: string): boolean {
  const parts = hostname.split(".");
  if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part))) return false;
  const [a, b, c] = parts.map(Number);
  if ([a, b, c].some((part) => !Number.isInteger(part) || part < 0 || part > 255)) return true;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254)
    || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;
}

function isUnsafeHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/u, "");
  if (!host || host === "localhost" || host.endsWith(".localhost")
    || host.endsWith(".local") || host.endsWith(".internal")) return true;
  if (isPrivateIpv4(host)) return true;
  const ipv6 = host.replace(/^\[/u, "").replace(/\]$/u, "");
  if (ipv6.includes(":")) {
    const normalized = ipv6.toLowerCase();
    if (normalized === "::" || normalized === "::1" || normalized.startsWith("fc")
      || normalized.startsWith("fd") || /^fe[89ab]/u.test(normalized)) return true;
  }
  return false;
}

export function isValidPublicHttpUrl(value: unknown, options: PublicUrlValidationOptions = {}): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  if (!raw || raw.length > (options.max ?? 500) || /\s/u.test(raw)) return false;
  if (raw.startsWith("/") || raw.startsWith("//")) return false;
  const candidate = options.allowBareDomain && !/^[a-z][a-z\d+.-]*:\/\//iu.test(raw)
    ? `https://${raw}`
    : raw;
  try {
    const url = new URL(candidate);
    if (url.protocol !== "https:" && (options.httpsOnly || url.protocol !== "http:")) return false;
    if (url.username || url.password || isUnsafeHostname(url.hostname)) return false;
    if (!url.hostname.includes(".") && !/^\d{1,3}(?:\.\d{1,3}){3}$/u.test(url.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

export function isValidIsoDateTime(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|([+-])(\d{2}):(\d{2}))?)?$/u.exec(raw);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = match[4] === undefined ? null : Number(match[4]);
  const minute = match[5] === undefined ? null : Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  const offsetHour = match[10] === undefined ? null : Number(match[10]);
  const offsetMinute = match[11] === undefined ? null : Number(match[11]);

  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const calendarDate = new Date(0);
  calendarDate.setUTCFullYear(year, month - 1, day);
  calendarDate.setUTCHours(0, 0, 0, 0);
  if (calendarDate.getUTCFullYear() !== year
    || calendarDate.getUTCMonth() !== month - 1
    || calendarDate.getUTCDate() !== day) return false;

  if (hour !== null && (hour > 23 || minute === null || minute > 59 || second > 59)) return false;
  if (offsetHour !== null && offsetMinute !== null
    && (offsetHour > 14 || offsetMinute > 59 || (offsetHour === 14 && offsetMinute !== 0))) return false;

  return Number.isFinite(Date.parse(raw));
}

export function isValidIntegerInput(value: unknown, options: { min?: number; max?: number } = {}): boolean {
  const normalized = normalizeInputDigits(value).trim();
  if (!/^\d+$/u.test(normalized)) return false;
  const number = Number(normalized);
  return Number.isSafeInteger(number)
    && number >= (options.min ?? 0)
    && number <= (options.max ?? Number.MAX_SAFE_INTEGER);
}
