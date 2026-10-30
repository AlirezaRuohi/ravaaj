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

export function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export function validateEmail(value: unknown) {
  if (typeof value !== "string" || !value.trim()) {
    return { ok: false as const, message: "ایمیل را وارد کن." };
  }

  const email = normalizeEmail(value);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(email)) {
    return { ok: false as const, message: "ایمیل معتبر نیست. نمونه درست: name@example.com" };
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
