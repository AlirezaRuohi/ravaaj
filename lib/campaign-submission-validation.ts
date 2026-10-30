import {
  CAMPAIGN_CATEGORIES,
  CAMPAIGN_DURATION_OPTIONS,
  CAMPAIGN_FUNDING_OPTIONS,
  CAMPAIGN_STAGE_OPTIONS,
  CAMPAIGN_TYPE_OPTIONS,
} from "@/lib/campaign-taxonomy";
import { CAMPAIGN_PAYMENT_MAX, CAMPAIGN_PAYMENT_MIN } from "@/lib/campaign-rules";
import {
  isValidIntegerInput,
  isValidIsoDateTime,
  isValidPublicHttpUrl,
  isValidSlug,
  isValidTextInput,
  normalizeInputDigits,
} from "@/lib/validation/input-validation";

export type CampaignSubmissionValidationIssue = {
  field: string;
  message: string;
};

function isAmountInRange(value: unknown, min: number, max: number): boolean {
  if (typeof value === "number") return Number.isSafeInteger(value) && value >= min && value <= max;
  if (typeof value !== "string") return false;
  const normalized = normalizeInputDigits(value).trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,3}(?:٬\d{3})+)$/u.test(normalized)) return false;
  const amount = Number(normalized.replace(/[,٬]/gu, ""));
  return Number.isSafeInteger(amount) && amount >= min && amount <= max;
}

function allowedOption(value: unknown, options: readonly { value: string; label?: string }[]): boolean {
  if (typeof value !== "string") return false;
  const raw = value.trim();
  return options.some((option) => option.value === raw || option.label === raw);
}

export function validateCampaignSubmission(
  input: Record<string, unknown>,
  options: { requireBase?: boolean } = {},
): CampaignSubmissionValidationIssue[] {
  const issues: CampaignSubmissionValidationIssue[] = [];
  const add = (field: string, message: string) => {
    if (!issues.some((issue) => issue.field === field)) issues.push({ field, message });
  };

  const textRules: Array<[string, string, number, number, boolean?]> = [
    ["title", "عنوان همراهی", 4, 120],
    ["slug", "شناسه همراهی", 0, 70],
    ["subtitle", "زیرعنوان", 0, 120],
    ["description", "شرح همراهی", 30, 2000, true],
    ["summary", "خلاصه همراهی", 0, 2000, true],
    ["risks", "ریسک‌ها و چالش‌ها", 0, 600, true],
    ["refundPolicyNote", "شرایط تکمیلی لغو و عدم تحویل", 0, 800, true],
    ["refundPolicy", "شرایط تکمیلی لغو و عدم تحویل", 0, 800, true],
    ["suitableForDescription", "توضیح مخاطبان هدف", 0, 900, true],
  ];

  for (const [field, label, min, max, multiline] of textRules) {
    const value = input[field];
    if (value === undefined || value === null) continue;
    if (!isValidTextInput(value, { min, max, multiline: multiline === true })) {
      add(field, `${label} باید بین ${min.toLocaleString("fa-IR")} تا ${max.toLocaleString("fa-IR")} نویسه معتبر داشته باشد.`);
    }
  }

  if (options.requireBase) {
    for (const [field, label] of [["title", "عنوان همراهی"], ["description", "شرح همراهی"], ["category", "دسته‌بندی"]] as const) {
      if (typeof input[field] !== "string" || !input[field].trim()) add(field, `${label} را وارد کن.`);
    }
    if (typeof input.title === "string" && input.title.trim().length < 4) add("title", "عنوان همراهی باید حداقل ۴ نویسه داشته باشد.");
    if (typeof input.description === "string" && input.description.trim().length < 30) add("description", "شرح همراهی باید حداقل ۳۰ نویسه داشته باشد.");
  }

  if (input.slug !== undefined && input.slug !== null && input.slug !== "") {
    if (typeof input.slug !== "string" || !isValidSlug(input.slug, 70)) {
      add("slug", "شناسه همراهی فقط می‌تواند شامل حروف، اعداد و خط تیره باشد.");
    }
  }

  if (input.category !== undefined && input.category !== null && input.category !== ""
    && (typeof input.category !== "string" || !CAMPAIGN_CATEGORIES.includes(input.category.trim() as never))) {
    add("category", "دسته‌بندی همراهی را از فهرست مجاز انتخاب کن.");
  }

  if (input.stage !== undefined && input.stage !== null && input.stage !== ""
    && !allowedOption(input.stage, CAMPAIGN_STAGE_OPTIONS)) {
    add("stage", "مرحله ساخت همراهی معتبر نیست.");
  }

  if (input.campaignType !== undefined && input.campaignType !== null
    && !allowedOption(input.campaignType, CAMPAIGN_TYPE_OPTIONS)) {
    add("campaignType", "نوع همراهی را از گزینه‌های مجاز انتخاب کن.");
  }

  if (input.fundingModel !== undefined && input.fundingModel !== null
    && !allowedOption(input.fundingModel, CAMPAIGN_FUNDING_OPTIONS)) {
    add("fundingModel", "مدل تأمین مالی معتبر نیست.");
  }

  if (options.requireBase) {
    if (!allowedOption(input.campaignType, CAMPAIGN_TYPE_OPTIONS)) add("campaignType", "نوع همراهی را انتخاب کن.");
    if (!allowedOption(input.fundingModel, CAMPAIGN_FUNDING_OPTIONS)) add("fundingModel", "مدل تأمین مالی را انتخاب کن.");
  }

  if (input.durationDays !== undefined && input.durationDays !== null && input.durationDays !== "") {
    if (!isValidIntegerInput(input.durationDays, { min: 1, max: 90 })
      || !CAMPAIGN_DURATION_OPTIONS.includes(Number(normalizeInputDigits(input.durationDays)) as never)) {
      add("durationDays", "مدت همراهی باید یکی از گزینه‌های ۱۵، ۳۰، ۴۵ یا ۶۰ روز باشد.");
    }
  } else if (options.requireBase) {
    add("durationDays", "مدت همراهی را انتخاب کن.");
  }

  if (input.targetAmount !== undefined && input.targetAmount !== null && input.targetAmount !== ""
    && !isAmountInRange(input.targetAmount, CAMPAIGN_PAYMENT_MIN, CAMPAIGN_PAYMENT_MAX * 100)) {
    add("targetAmount", "هدف مالی باید عدد صحیح و بین ۱۰ هزار تا ۱۰۰ میلیارد تومان باشد.");
  }

  if (input.allowOpenSupport !== undefined && typeof input.allowOpenSupport !== "boolean") {
    add("allowOpenSupport", "وضعیت حمایت آزاد معتبر نیست.");
  }

  if (input.openSupportMinAmount !== undefined && input.openSupportMinAmount !== null && input.openSupportMinAmount !== ""
    && !isAmountInRange(input.openSupportMinAmount, CAMPAIGN_PAYMENT_MIN, CAMPAIGN_PAYMENT_MAX)) {
    add("openSupportMinAmount", "حداقل حمایت آزاد باید عدد صحیح و بین ۱۰ هزار تا یک میلیارد تومان باشد.");
  }

  if (input.suitableFor !== undefined && input.suitableFor !== null) {
    if (!Array.isArray(input.suitableFor) || input.suitableFor.length > 8
      || input.suitableFor.some((item) => {
        if (typeof item === "string") return !isValidTextInput(item, { min: 1, max: 100 });
        if (!item || typeof item !== "object" || Array.isArray(item)) return true;
        const record = item as Record<string, unknown>;
        return !isValidTextInput(record.title ?? record.label ?? record.name, { min: 1, max: 100 })
          || (record.description !== undefined && record.description !== null
            && !isValidTextInput(record.description, { max: 320, multiline: true }));
      })) {
      add("suitableFor", "حداکثر ۸ مخاطب هدف با عنوان حداکثر ۱۰۰ و توضیح حداکثر ۳۲۰ نویسه مجاز است.");
    }
  }

  if (input.videoUrl !== undefined && input.videoUrl !== null && input.videoUrl !== ""
    && !isValidPublicHttpUrl(input.videoUrl, { max: 500, httpsOnly: true })) {
    add("videoUrl", "لینک ویدیو باید یک آدرس عمومی HTTPS معتبر باشد.");
  }

  for (const field of ["productSlug", "needSlug"] as const) {
    const value = input[field];
    if (value !== undefined && value !== null && value !== "" && !isValidSlug(value, 70)) {
      add(field, "شناسه محصول یا نیاز متصل معتبر نیست.");
    }
  }

  for (const field of ["productId", "needId", "ownerWorkspaceId"] as const) {
    const value = input[field];
    if (value !== undefined && value !== null && value !== ""
      && (typeof value !== "string" || value !== value.trim() || !isValidTextInput(value, { min: 1, max: 100 }))) {
      add(field, "شناسه اتصال یا فضای کاری معتبر نیست.");
    }
  }

  if (input.deliveryDate !== undefined && input.deliveryDate !== null && input.deliveryDate !== "") {
    const value = input.deliveryDate;
    if (typeof value !== "string" || value.length > 40 || !isValidIsoDateTime(value)) {
      add("deliveryDate", "تاریخ تکمیل پروژه معتبر نیست.");
    }
  }

  if (input.rewards !== undefined && input.rewards !== null) {
    if (!Array.isArray(input.rewards) || input.rewards.length > 20
      || input.rewards.some((item) => {
        if (!item || typeof item !== "object" || Array.isArray(item)) return true;
        const reward = item as Record<string, unknown>;
        const kind = reward.kind;
        if (kind !== undefined && !["physical", "digital", "service", "access", "donation"].includes(String(kind))) return true;
        if (!isValidTextInput(reward.title, { min: 1, max: 120 })) return true;
        const rewardAmount = reward.amount ?? reward.minAmount;
        if (!isAmountInRange(rewardAmount, CAMPAIGN_PAYMENT_MIN, CAMPAIGN_PAYMENT_MAX)) return true;
        if (reward.description !== undefined && reward.description !== null
          && !isValidTextInput(reward.description, { max: 800, multiline: true })) return true;
        if (reward.pickupInstructions !== undefined && reward.pickupInstructions !== null
          && !isValidTextInput(reward.pickupInstructions, { max: 500, multiline: true })) return true;
        if (reward.deliveryEstimate !== undefined && reward.deliveryEstimate !== null
          && !isValidTextInput(reward.deliveryEstimate, { max: 160 })) return true;
        if (reward.deliveryDaysAfterEnd !== undefined && reward.deliveryDaysAfterEnd !== null && reward.deliveryDaysAfterEnd !== ""
          && !isValidIntegerInput(reward.deliveryDaysAfterEnd, { min: 1, max: 3650 })) return true;
        if (reward.limit !== undefined && reward.limit !== null && reward.limit !== ""
          && !isValidIntegerInput(reward.limit, { min: 1, max: 1_000_000 })) return true;
        if (reward.perUserLimit !== undefined && reward.perUserLimit !== null && reward.perUserLimit !== ""
          && !isValidIntegerInput(reward.perUserLimit, { min: 1, max: 1_000_000 })) return true;
        if (reward.shippingCost !== undefined && reward.shippingCost !== null && reward.shippingCost !== ""
          && !isAmountInRange(reward.shippingCost, 0, CAMPAIGN_PAYMENT_MAX)) return true;
        if (reward.deliveryMethod !== undefined && !["shipping", "pickup", "digital"].includes(String(reward.deliveryMethod))) return true;
        return false;
      })) {
      add("rewards", "سطح‌های همراهی باید حداکثر ۲۰ مورد با عنوان، مبلغ، ظرفیت و شرایط تحویل معتبر باشند.");
    }
  }

  if (input.acceptPlatformFee !== undefined && typeof input.acceptPlatformFee !== "boolean") {
    add("acceptPlatformFee", "وضعیت پذیرش کارمزد معتبر نیست.");
  }

  return issues;
}
