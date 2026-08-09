import { validateCampaignFinancialTerms } from "@/lib/campaign-rules";

export type CampaignPublicReward = {
  title?: unknown;
  description?: unknown;
  amount?: unknown;
  minAmount?: unknown;
  kind?: unknown;
  deliveryEstimate?: unknown;
  deliveryDaysAfterEnd?: unknown;
  requiresShipping?: unknown;
  addressRequired?: unknown;
  deliveryMethod?: unknown;
  perUserLimit?: unknown;
  shippingCost?: unknown;
  pickupInstructions?: unknown;
};

export type CampaignPublicContentInput = {
  title: unknown;
  summary?: unknown;
  description: unknown;
  category?: unknown;
  image?: unknown;
  mediaCount?: number;
  suitableFor?: unknown;
  suitableForDescription?: unknown;
  risks?: unknown;
  refundPolicy?: unknown;
  campaignType?: unknown;
  fundingModel?: unknown;
  targetAmount?: unknown;
  allowOpenSupport?: unknown;
  openSupportMinAmount?: unknown;
  rewards?: unknown;
  hasProduct?: boolean;
};

export type CampaignPublicContentValidation = {
  ok: boolean;
  errors: string[];
};

const DEFAULT_FORM_COPY = [
  "چه چیزی می‌خواهی بسازی و حمایت اولیه دقیقاً چطور به ساخت آن کمک می‌کند",
  "مثلاً فریلنسرهایی که می‌خواهند سریع‌تر پروژه تحویل دهند",
  "اختیاری؛ توضیح بده چرا این همراهی برای این گروه مناسب است",
  "چه ریسک‌هایی وجود دارد و چطور مدیریت می‌شوند",
  "حامی دقیقاً چه چیزی دریافت می‌کند",
  "مثلاً دسترسی زودهنگام",
  "شرایط بازگشت وجه",
];

const GENERIC_EXACT_VALUES = new Set([
  "test",
  "testing",
  "gift",
  "demo",
  "sample",
  "lorem ipsum",
  "تست",
  "آزمایشی",
  "نمونه",
  "عنوان",
  "توضیح",
  "توضیحات",
  "هدیه",
  "متن",
]);

function clean(value: unknown, max = 10_000) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function normalized(value: unknown) {
  return clean(value).toLocaleLowerCase("fa-IR");
}

function containsPlaceholderText(value: unknown) {
  const text = normalized(value);
  if (!text) return false;
  if (GENERIC_EXACT_VALUES.has(text)) return true;
  if (DEFAULT_FORM_COPY.some((sample) => text.includes(sample))) return true;
  if (/\b(?:test|testing|gift|lorem(?:\s+ipsum)?|example)\b/i.test(text)) return true;
  if (/\b(?:test|example|te)\.(?:com|org|net|ir)\b/i.test(text)) return true;
  if (/(.)\1{5,}/u.test(text.replace(/\s/g, ""))) return true;
  const words = text.split(/\s+/).filter(Boolean);
  for (let index = 2; index < words.length; index += 1) {
    if (words[index] === words[index - 1] && words[index] === words[index - 2]) return true;
  }
  return false;
}

function pushContentError(errors: string[], value: unknown, label: string, minLength: number) {
  const text = clean(value);
  if (text.length < minLength) {
    errors.push(`${label} باید کامل‌تر و قابل‌فهم باشد.`);
    return;
  }
  if (containsPlaceholderText(text)) errors.push(`${label} شامل متن آزمایشی یا راهنمای فرم است.`);
}

export function validateCampaignPublicContent(
  input: CampaignPublicContentInput,
): CampaignPublicContentValidation {
  const errors: string[] = [];
  const title = clean(input.title, 160);
  const description = clean(input.description);
  const summary = clean(input.summary, 400);
  const category = clean(input.category, 120);
  const image = clean(input.image, 2_000);
  const refundPolicy = clean(input.refundPolicy, 3_000);
  const rewards = Array.isArray(input.rewards) ? input.rewards as CampaignPublicReward[] : [];

  pushContentError(errors, title, "عنوان همراهی", 6);
  pushContentError(errors, description, "معرفی همراهی", 80);
  if (summary && containsPlaceholderText(summary)) errors.push("خلاصه همراهی شامل متن آزمایشی است.");
  if (!category) errors.push("دسته‌بندی همراهی مشخص نشده است.");
  if (!image && (input.mediaCount ?? 0) < 1) errors.push("برای همراهی یک تصویر کاور معتبر بارگذاری کن.");
  if (clean(input.suitableForDescription) && containsPlaceholderText(input.suitableForDescription)) errors.push("توضیح مخاطبان همراهی شامل متن آزمایشی است.");
  const suitableFor = Array.isArray(input.suitableFor) ? input.suitableFor : [];
  for (const [index, raw] of suitableFor.entries()) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const audienceTitle = clean(item.title, 120);
    const audienceDescription = clean(item.description, 500);
    if (audienceTitle && containsPlaceholderText(audienceTitle)) errors.push(`عنوان مخاطب ${index + 1} آزمایشی یا نامعتبر است.`);
    if (audienceDescription && containsPlaceholderText(audienceDescription)) errors.push(`توضیح مخاطب «${audienceTitle || index + 1}» آزمایشی یا نامعتبر است.`);
  }
  if (clean(input.risks) && containsPlaceholderText(input.risks)) errors.push("بخش ریسک‌ها شامل متن آزمایشی است.");
  if (!refundPolicy || containsPlaceholderText(refundPolicy)) errors.push("شرایط بازگشت وجه باید روشن و غیرآزمایشی باشد.");

  for (const [index, reward] of rewards.entries()) {
    const rewardTitle = clean(reward?.title, 160);
    const rewardDescription = clean(reward?.description, 1_000);
    if (containsPlaceholderText(rewardTitle)) {
      errors.push(`عنوان سطح همراهی ${index + 1} آزمایشی یا نامعتبر است.`);
    }
    if (rewardDescription && containsPlaceholderText(rewardDescription)) {
      errors.push(`توضیح سطح همراهی «${rewardTitle || index + 1}» آزمایشی یا نامعتبر است.`);
    }
  }

  const financial = validateCampaignFinancialTerms({
    campaignType: input.campaignType,
    fundingModel: input.fundingModel,
    targetAmount: input.targetAmount,
    allowOpenSupport: input.allowOpenSupport,
    openSupportMinAmount: input.openSupportMinAmount,
    rewards,
    hasProduct: input.hasProduct,
  });
  errors.push(...financial.errors);

  return { ok: errors.length === 0, errors: [...new Set(errors)] };
}

export class CampaignPublicationValidationError extends Error {
  readonly errors: string[];

  constructor(errors: string[]) {
    super(errors[0] || "محتوای همراهی برای انتشار آماده نیست.");
    this.name = "CampaignPublicationValidationError";
    this.errors = errors;
  }
}
