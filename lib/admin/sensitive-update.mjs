export const BOOLEAN_USER_UPDATE_FIELDS = new Set([
  "verified",
  "profileCompleted",
  "phoneVerified",
  "emailVerified",
  "twoFactorEnabled",
]);

function comparable(value) {
  if (value == null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  try { return JSON.stringify(value); } catch { return String(value); }
}

function booleanValue(value) {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value !== 0;
  return ["true", "1", "yes", "on", "بله", "تایید", "تأیید"].includes(String(value ?? "").trim().toLowerCase());
}

function normalizePhone(value) {
  const digits = String(value ?? "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98")) return `0${digits.slice(2)}`;
  if (digits.startsWith("9")) return `0${digits}`;
  return digits;
}

function normalizedRestrictions(value) {
  const values = Array.isArray(value)
    ? value.map((item) => String(item).trim()).filter(Boolean)
    : String(value ?? "").split(/[،,\n]/).map((item) => item.trim()).filter(Boolean);
  return JSON.stringify([...new Set(values)].sort());
}

export function comparableUserUpdateField(field, value) {
  if (BOOLEAN_USER_UPDATE_FIELDS.has(field)) return booleanValue(value);
  if (field === "phone") return normalizePhone(value);
  if (field === "email") return String(value ?? "").trim().toLowerCase();
  if (field === "restrictions") return normalizedRestrictions(value);
  return comparable(value);
}

function currentUserFieldValue(field, current) {
  if (!current) return undefined;
  if (field === "verified" || field === "profileCompleted") {
    return current.verified ?? current.profileCompleted;
  }
  if (field === "phoneVerified") {
    return current.phoneVerified ?? Boolean(current.phoneVerifiedAt);
  }
  if (field === "emailVerified") {
    return current.emailVerified ?? Boolean(current.emailVerifiedAt);
  }
  return current[field];
}

export function changedSensitiveFields(body, current, fields) {
  return Object.keys(body).filter((field) =>
    fields.has(field) && comparable(body[field]) !== comparable(current?.[field]),
  );
}

export function changedUserSensitiveFields(body, current, fields) {
  return Object.keys(body).filter((field) =>
    fields.has(field)
      && comparableUserUpdateField(field, body[field]) !== comparableUserUpdateField(field, currentUserFieldValue(field, current)),
  );
}
