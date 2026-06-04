export function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function normalizeIranPhone(value: string) {
  const digits = toEnglishDigits(value).replace(/\D/g, "");

  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98")) return `0${digits.slice(2)}`;
  if (digits.startsWith("9")) return `0${digits}`;

  return digits;
}

export function validatePhone(value: unknown) {
  if (typeof value !== "string") {
    return {
      ok: false as const,
      message: "شماره موبایل را وارد کن.",
    };
  }

  const rawValue = value.trim();

  if (!rawValue) {
    return {
      ok: false as const,
      message: "شماره موبایل را وارد کن.",
    };
  }

  const englishValue = toEnglishDigits(rawValue);

  if (/[^0-9+\s-]/.test(englishValue)) {
    return {
      ok: false as const,
      message: "شماره موبایل فقط باید عدد باشد.",
    };
  }

  const phone = normalizeIranPhone(englishValue);

  if (!/^09\d{9}$/.test(phone)) {
    return {
      ok: false as const,
      message: "شماره موبایل معتبر نیست. نمونه درست: 09123456789",
    };
  }

  return {
    ok: true as const,
    phone,
  };
}

export function validateOtpCode(value: unknown) {
  if (typeof value !== "string") {
    return {
      ok: false as const,
      message: "کد تایید را وارد کن.",
    };
  }

  const code = toEnglishDigits(value).trim();

  if (!code) {
    return {
      ok: false as const,
      message: "کد تایید را وارد کن.",
    };
  }

  if (/\D/.test(code)) {
    return {
      ok: false as const,
      message: "کد تایید فقط باید عدد باشد.",
    };
  }

  if (!/^\d{5}$/.test(code)) {
    return {
      ok: false as const,
      message: "کد تایید باید ۵ رقم باشد.",
    };
  }

  return {
    ok: true as const,
    code,
  };
}
