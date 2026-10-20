const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toLatinDigits(value: string): string {
  return value.replace(/[۰-۹٠-٩]/g, (digit) => {
    const fa = PERSIAN_DIGITS.indexOf(digit);
    if (fa !== -1) return String(fa);
    const ar = ARABIC_DIGITS.indexOf(digit);
    return ar !== -1 ? String(ar) : digit;
  });
}

export function moneyInputDigits(value: string | number | null | undefined): string {
  return toLatinDigits(String(value ?? "")).replace(/[^0-9]/g, "");
}

export function formatMoneyInput(value: string | number | null | undefined): string {
  const source = String(value ?? "");
  if (!source) return "";
  const normalized = toLatinDigits(source);
  if (!/^[0-9\s,٬،]+$/.test(normalized)) return source;
  const digits = moneyInputDigits(normalized);
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}
