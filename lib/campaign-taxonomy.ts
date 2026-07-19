import { CONTENT_CATEGORIES, normalizeContentCategory } from "@/lib/content-taxonomy";

export const CAMPAIGN_CATEGORIES = CONTENT_CATEGORIES;

export const CAMPAIGN_STAGE_OPTIONS = [
  { value: "idea", label: "ایده و اعتبارسنجی" },
  { value: "prototype", label: "نمونه اولیه" },
  { value: "demo", label: "دموی آماده" },
  { value: "beta", label: "نسخه بتا" },
  { value: "building", label: "در حال ساخت" },
  { value: "ready", label: "آماده عرضه" },
] as const;

export const CAMPAIGN_TYPE_OPTIONS = [
  { value: "pre-access", label: "پیش‌دسترسی", description: "دسترسی زودتر به نسخه اولیه یا بتا" },
  { value: "pre-order", label: "پیش‌خرید", description: "دریافت محصول یا خدمت پس از آماده‌شدن" },
  { value: "reward", label: "حمایت با هدیه", description: "دریافت هدیه یا اعتبار غیرنقدی مشخص" },
  { value: "donation", label: "حمایت بدون هدیه", description: "حمایت آزاد بدون دریافت محصول یا مزیت اختصاصی" },
] as const;

export const CAMPAIGN_FUNDING_OPTIONS = [
  { value: "all-or-nothing", label: "همه یا هیچ", description: "تسویه با سازنده فقط پس از رسیدن به هدف انجام می‌شود و شرایط بازگشت وجه باید شفاف باشد." },
  { value: "keep-what-you-raise", label: "هر مقدار جمع شد", description: "مبلغ جمع‌شده با تأیید رواج برای اجرای پروژه استفاده می‌شود." },
] as const;

export const CAMPAIGN_DURATION_OPTIONS = [15, 30, 45, 60] as const;

export const CAMPAIGN_GIFT_STATUS_OPTIONS = [
  { value: "pending", label: "در انتظار شروع" },
  { value: "delivering", label: "در حال آماده‌سازی" },
  { value: "delivered", label: "تحویل‌شده" },
] as const;

export type CampaignStage = (typeof CAMPAIGN_STAGE_OPTIONS)[number]["value"];
export type CampaignType = (typeof CAMPAIGN_TYPE_OPTIONS)[number]["value"];
export type CampaignFundingModel = (typeof CAMPAIGN_FUNDING_OPTIONS)[number]["value"];
export type CampaignGiftStatus = (typeof CAMPAIGN_GIFT_STATUS_OPTIONS)[number]["value"];

export function normalizeDigits(value: unknown): string {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export function parseCampaignAmount(value: unknown): number {
  const amount = Number(normalizeDigits(value).replace(/[^0-9]/g, ""));
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
}

export function normalizeCampaignCategory(value: unknown): string {
  return normalizeContentCategory(value);
}

export function normalizeCampaignStage(value: unknown): CampaignStage {
  const raw = String(value ?? "").trim().toLowerCase();
  if ((CAMPAIGN_STAGE_OPTIONS as readonly { value: string }[]).some((item) => item.value === raw)) return raw as CampaignStage;
  if (raw.includes("ایده") || raw.includes("اعتبار")) return "idea";
  if (raw.includes("نمونه")) return "prototype";
  if (raw.includes("دمو")) return "demo";
  if (raw.includes("بتا")) return "beta";
  if (raw.includes("آماده") || raw.includes("عرضه")) return "ready";
  return "building";
}

export function campaignStageLabel(value: unknown): string {
  const normalized = normalizeCampaignStage(value);
  return CAMPAIGN_STAGE_OPTIONS.find((item) => item.value === normalized)?.label ?? "در حال ساخت";
}

export function normalizeCampaignType(value: unknown): CampaignType {
  const raw = String(value ?? "").trim().toLowerCase();
  if (raw === "pre-order" || raw.includes("پیش‌فروش") || raw.includes("پیش خرید") || raw.includes("پیش‌خرید")) return "pre-order";
  if (raw === "donation" || raw.includes("بدون هدیه") || raw.includes("حمایت آزاد")) return "donation";
  if (raw === "reward" || raw.includes("پاداش") || raw.includes("هدیه")) return "reward";
  return "pre-access";
}

export function campaignTypeLabel(value: unknown): string {
  const normalized = normalizeCampaignType(value);
  return CAMPAIGN_TYPE_OPTIONS.find((item) => item.value === normalized)?.label ?? "پیش‌دسترسی";
}

export function normalizeFundingModel(value: unknown): CampaignFundingModel {
  return String(value ?? "").trim() === "keep-what-you-raise" ? "keep-what-you-raise" : "all-or-nothing";
}

export function campaignFundingLabel(value: unknown): string {
  const normalized = normalizeFundingModel(value);
  return CAMPAIGN_FUNDING_OPTIONS.find((item) => item.value === normalized)?.label ?? "همه یا هیچ";
}

export function normalizeGiftStatus(value: unknown): CampaignGiftStatus {
  const raw = String(value ?? "").trim();
  return raw === "delivering" || raw === "delivered" ? raw : "pending";
}

export function campaignGiftStatusLabel(value: unknown): string {
  const normalized = normalizeGiftStatus(value);
  return CAMPAIGN_GIFT_STATUS_OPTIONS.find((item) => item.value === normalized)?.label ?? "در انتظار شروع";
}

export function normalizeCampaignDuration(value: unknown): number {
  const days = Number(normalizeDigits(value).replace(/[^0-9]/g, ""));
  if (!Number.isFinite(days)) return 30;
  return Math.min(90, Math.max(7, Math.round(days)));
}

export function normalizeIranIban(value: unknown): string {
  const compact = normalizeDigits(value).toUpperCase().replace(/[\s-]/g, "");
  if (!compact) return "";
  return compact.startsWith("IR") ? compact : `IR${compact.replace(/^IR/i, "")}`;
}

export function isValidIranIban(value: unknown): boolean {
  const iban = normalizeIranIban(value);
  if (!/^IR\d{24}$/.test(iban)) return false;
  const rearranged = `${iban.slice(4)}${iban.slice(0, 4)}`
    .replace(/[A-Z]/g, (letter) => String(letter.charCodeAt(0) - 55));
  let remainder = 0;
  for (const digit of rearranged) remainder = (remainder * 10 + Number(digit)) % 97;
  return remainder === 1;
}
