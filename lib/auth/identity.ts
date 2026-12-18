import { validatePhone } from "@/lib/auth/phone";
import { isValidEmailAddress } from "@/lib/validation/input-validation";

export type AuthChannel = "sms" | "email";

export type ValidAuthIdentity = {
  ok: true;
  channel: AuthChannel;
  identifier: string;
  phone: string | null;
  email: string | null;
};

export type InvalidAuthIdentity = {
  ok: false;
  message: string;
};

export const INVALID_EMAIL_MESSAGE = "این ایمیل نامعتبر است.";

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

/**
 * Logical mailbox check: a real address shape on any public domain.
 * Gmail is not special. Company and work addresses are accepted.
 * Only malformed addresses (missing domain, double dots, bad characters) fail.
 */
function hasLogicalEmailDomain(email: string) {
  const domain = email.slice(email.lastIndexOf("@") + 1);
  const labels = domain.split(".");
  const tld = labels[labels.length - 1] ?? "";
  return /^[a-z]{2,24}$/.test(tld);
}

export function validateEmail(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: false as const, message: "ایمیل را وارد کن." };
  }

  const email = normalizeEmail(value);
  if (!isValidEmailAddress(email) || !hasLogicalEmailDomain(email)) {
    return { ok: false as const, message: INVALID_EMAIL_MESSAGE };
  }

  return { ok: true as const, email };
}

export function validateAuthIdentity(
  value: unknown,
  requestedChannel?: unknown
): ValidAuthIdentity | InvalidAuthIdentity {
  const channel: AuthChannel =
    requestedChannel === "email" ||
    (requestedChannel !== "sms" && typeof value === "string" && value.includes("@"))
      ? "email"
      : "sms";

  if (channel === "email") {
    const result = validateEmail(value);
    if (!result.ok) return result;
    return {
      ok: true,
      channel,
      identifier: result.email,
      phone: null,
      email: result.email,
    };
  }

  const result = validatePhone(value);
  if (!result.ok) return result;
  return {
    ok: true,
    channel,
    identifier: result.phone,
    phone: result.phone,
    email: null,
  };
}
