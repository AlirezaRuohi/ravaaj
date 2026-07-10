export const CONTENT_CATEGORIES = [
  "اپلیکیشن موبایل",
  "وب‌سایت و SaaS",
  "ابزار دیجیتال",
  "خدمات",
  "آموزش و محتوا",
  "سلامت",
  "مالی",
  "فروش و بازاریابی",
  "بهره‌وری",
  "سایر",
] as const;

export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export function normalizeContentCategory(value: unknown): ContentCategory {
  const raw = typeof value === "string" ? value.trim() : "";
  if ((CONTENT_CATEGORIES as readonly string[]).includes(raw)) return raw as ContentCategory;

  const compact = raw.toLowerCase().replace(/[‌\s_-]+/g, " ").trim();
  if (["اپلیکیشن", "اپ", "موبایل", "اپلیکیشن موبایل"].includes(compact)) return "اپلیکیشن موبایل";
  if (["وب سایت", "وبسایت", "وب", "saas", "وب سایت و saas"].includes(compact)) return "وب‌سایت و SaaS";
  if (["ابزار", "ابزار دیجیتال", "فناوری", "تکنولوژی"].includes(compact)) return "ابزار دیجیتال";
  if (["کسب و کار", "کسب وکار", "سرویس", "خدمت", "خدمات"].includes(compact)) return "خدمات";
  if (["آموزش", "محتوا", "آموزش و محتوا"].includes(compact)) return "آموزش و محتوا";
  if (["فروش", "بازاریابی", "فروش و بازاریابی"].includes(compact)) return "فروش و بازاریابی";
  if (["بهره وری", "بهره‌وری", "productivity"].includes(compact)) return "بهره‌وری";
  if (compact === "سلامت") return "سلامت";
  if (compact === "مالی") return "مالی";
  return "سایر";
}


export const NEED_TAG_SUGGESTIONS = [
  "نیاز فوری",
  "نیاز پرتکرار",
  "بازار واضح",
  "مناسب سازنده‌ها",
  "بدون راه‌حل",
  "آماده اعتبارسنجی",
] as const;

export const NEED_URGENCY_OPTIONS = [
  { value: "low", label: "کم" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "بالا (فوری)" },
] as const;

export type NeedUrgency = (typeof NEED_URGENCY_OPTIONS)[number]["value"];

export const NEED_SOLUTION_STATUS = {
  none: "بدون راه‌حل",
  building: "در حال ساخت",
  product: "محصول مرتبط دارد",
} as const;

export type NeedSolutionStatus = (typeof NEED_SOLUTION_STATUS)[keyof typeof NEED_SOLUTION_STATUS];

export function normalizeNeedUrgency(value: unknown): NeedUrgency {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (["high", "بالا", "فوری", "زیاد"].includes(raw)) return "high";
  if (["low", "کم", "پایین"].includes(raw)) return "low";
  return "medium";
}

export function needUrgencyLabel(value: unknown): string {
  const normalized = normalizeNeedUrgency(value);
  return NEED_URGENCY_OPTIONS.find((item) => item.value === normalized)?.label ?? "متوسط";
}
