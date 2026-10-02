export const PRODUCT_PUBLICATION_TERMS_VERSION = "2026-10-02";

export const PRODUCT_SUBMISSION_CATEGORIES = [
  "اپلیکیشن موبایل",
  "وب‌سایت و SaaS",
  "ابزار دیجیتال",
  "محصول فیزیکی",
  "خدمات",
  "سخت‌افزار",
] as const;

export const PRODUCT_SUBMISSION_STAGES = [
  "ایده اولیه",
  "در حال ساخت",
  "نسخه آزمایشی",
  "آماده عرضه",
] as const;

export function isProductSubmissionCategory(value: unknown): value is (typeof PRODUCT_SUBMISSION_CATEGORIES)[number] {
  return typeof value === "string" && (PRODUCT_SUBMISSION_CATEGORIES as readonly string[]).includes(value.trim());
}

export function isProductSubmissionStage(value: unknown): value is (typeof PRODUCT_SUBMISSION_STAGES)[number] {
  return typeof value === "string" && (PRODUCT_SUBMISSION_STAGES as readonly string[]).includes(value.trim());
}
