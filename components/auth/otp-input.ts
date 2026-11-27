import { toEnglishDigits } from "@/lib/auth/phone";

export function applyOtpInput(current: string[], index: number, value: string) {
  const digits = toEnglishDigits(value).replace(/\D/g, "").slice(0, current.length);
  const start = digits.length === current.length ? 0 : index;
  const next = [...current];

  if (!digits) {
    next[index] = "";
  } else {
    for (const [offset, digit] of [...digits].entries()) {
      if (start + offset >= current.length) break;
      next[start + offset] = digit;
    }
  }

  return { next, focusIndex: Math.min(start + digits.length, current.length - 1) };
}
