const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const NATIONAL_CODE_LENGTH = 10;

export type NationalCodeValidationResult =
  | { ok: true; nationalCode: string | null }
  | { ok: false; message: string };

function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(ARABIC_DIGITS.indexOf(digit)));
}

export function normalizeNationalCode(value: unknown) {
  if (value == null) return "";
  return toEnglishDigits(String(value).normalize("NFKC")).replace(/[^0-9]/g, "");
}

export function validateNationalCode(
  value: unknown,
  options: { optional?: boolean } = {},
): NationalCodeValidationResult {
  if (value == null || String(value).trim() === "") {
    return options.optional !== false
      ? { ok: true, nationalCode: null }
      : { ok: false, message: "کد ملی را وارد کنید." };
  }

  const prepared = toEnglishDigits(String(value).normalize("NFKC").trim());
  if (!/^[0-9\s-]+$/.test(prepared)) {
    return { ok: false, message: "کد ملی فقط می‌تواند شامل رقم باشد." };
  }

  const normalized = prepared.replace(/[^0-9]/g, "");
  if (normalized.length !== NATIONAL_CODE_LENGTH) {
    return { ok: false, message: "کد ملی باید دقیقاً ۱۰ رقم باشد." };
  }

  return { ok: true, nationalCode: normalized };
}
