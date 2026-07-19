import { normalizeRewardKind, type RewardKind } from "@/lib/campaign-finance";
import { normalizeCampaignType, parseCampaignAmount, type CampaignFundingModel, type CampaignType } from "@/lib/campaign-taxonomy";

export const CAMPAIGN_PAYMENT_MIN = 10_000;
export const CAMPAIGN_PAYMENT_MAX = 1_000_000_000;

export type CampaignRewardDraft = {
  id?: unknown;
  title?: unknown;
  description?: unknown;
  amount?: unknown;
  minAmount?: unknown;
  limit?: unknown;
  kind?: unknown;
  deliveryEstimate?: unknown;
  delivery?: unknown;
  requiresShipping?: unknown;
  addressRequired?: unknown;
  deliveryMethod?: unknown;
  perUserLimit?: unknown;
  shippingCost?: unknown;
  pickupInstructions?: unknown;
};

export type NormalizedCampaignReward = {
  id: string;
  title: string;
  description: string;
  amount: number;
  limit: number | null;
  kind: RewardKind;
  deliveryEstimate: string;
  deliveryMethod: "shipping" | "pickup" | "digital";
  requiresShipping: boolean;
  addressRequired: boolean;
  perUserLimit: number | null;
  shippingCost: number;
  pickupInstructions: string;
};

const ALLOWED_REWARD_KINDS: Record<CampaignType, readonly RewardKind[]> = {
  "pre-access": ["access", "digital"],
  "pre-order": ["physical", "digital", "service", "access"],
  reward: ["physical", "digital", "service", "access"],
  donation: [],
};

export function campaignAllowedRewardKinds(type: unknown): readonly RewardKind[] {
  return ALLOWED_REWARD_KINDS[normalizeCampaignType(type)];
}

export function campaignTypeRequiresProduct(type: unknown) {
  return normalizeCampaignType(type) === "pre-order";
}


export function campaignStageTypeWarning(stage: unknown, type: unknown) {
  const normalizedStage = String(stage ?? "").trim();
  const normalizedType = normalizeCampaignType(type);
  if (normalizedType === "pre-order" && ["idea", "prototype"].includes(normalizedStage)) {
    return "پیش‌خرید در مرحله ایده یا نمونه اولیه ریسک بالایی دارد؛ زمان تحویل، ظرفیت و ریسک‌های ساخت را با جزئیات توضیح بده.";
  }
  if (normalizedType === "pre-access" && normalizedStage === "idea") {
    return "برای پیش‌دسترسی بهتر است حداقل نمونه اولیه یا دموی قابل بررسی داشته باشی.";
  }
  return "";
}
export function defaultFundingModelForCampaignType(type: unknown): CampaignFundingModel {
  return normalizeCampaignType(type) === "pre-order" ? "all-or-nothing" : "keep-what-you-raise";
}

export function campaignFundingPolicyText(model: unknown) {
  return model === "keep-what-you-raise"
    ? "نرسیدن به هدف به‌تنهایی باعث بازپرداخت خودکار نمی‌شود؛ توقف یا عدم تحویل طبق فرایند بررسی و بازپرداخت رواج رسیدگی می‌شود."
    : "اگر همراهی تا پایان به هدف نرسد، پرداخت‌های موفق وارد فرایند بازپرداخت می‌شوند و مبلغی به سازنده تسویه نمی‌شود.";
}

function clean(value: unknown, max = 1000) {
  return String(value ?? "").trim().slice(0, max);
}

function parsePositiveInteger(value: unknown) {
  const amount = parseCampaignAmount(value);
  return amount > 0 ? amount : 0;
}

export function normalizeCampaignRewards(value: unknown, campaignType: unknown): NormalizedCampaignReward[] {
  const rows = Array.isArray(value) ? value : [];
  const allowed = campaignAllowedRewardKinds(campaignType);
  return rows.map((raw, index) => {
    const item = (raw && typeof raw === "object" ? raw : {}) as CampaignRewardDraft;
    const kind = normalizeRewardKind(item.kind);
    const amount = parseCampaignAmount(item.amount ?? item.minAmount);
    const title = clean(item.title, 120);
    const deliveryEstimate = clean(item.deliveryEstimate ?? item.delivery, 160);
    const requestedMethod = clean(item.deliveryMethod, 24);
    const deliveryMethod: NormalizedCampaignReward["deliveryMethod"] = kind !== "physical"
      ? "digital"
      : requestedMethod === "pickup" || item.requiresShipping === false
        ? "pickup"
        : "shipping";
    return {
      id: clean(item.id, 100) || `reward-${index + 1}`,
      title,
      description: clean(item.description, 800),
      amount,
      limit: parsePositiveInteger(item.limit) || null,
      kind,
      deliveryEstimate,
      deliveryMethod,
      requiresShipping: kind === "physical" && deliveryMethod === "shipping",
      addressRequired: kind === "physical" && deliveryMethod === "shipping",
      perUserLimit: parsePositiveInteger(item.perUserLimit) || null,
      shippingCost: kind === "physical" && deliveryMethod === "shipping" ? parseCampaignAmount(item.shippingCost) : 0,
      pickupInstructions: kind === "physical" && deliveryMethod === "pickup" ? clean(item.pickupInstructions, 500) : "",
    };
  }).filter((reward) => reward.title || reward.amount || allowed.includes(reward.kind));
}

export function validateCampaignFinancialTerms(input: {
  campaignType: unknown;
  fundingModel: unknown;
  targetAmount: unknown;
  allowOpenSupport: unknown;
  openSupportMinAmount: unknown;
  rewards: unknown;
  hasProduct?: boolean;
  requireRewards?: boolean;
}) {
  const campaignType = normalizeCampaignType(input.campaignType);
  const targetAmount = parseCampaignAmount(input.targetAmount);
  const allowOpenSupport = Boolean(input.allowOpenSupport) || campaignType === "donation";
  const openSupportMinAmount = allowOpenSupport ? parseCampaignAmount(input.openSupportMinAmount) : 0;
  const rewards = normalizeCampaignRewards(input.rewards, campaignType);
  const allowedKinds = campaignAllowedRewardKinds(campaignType);
  const errors: string[] = [];

  if (targetAmount < CAMPAIGN_PAYMENT_MIN) errors.push("هدف مالی باید حداقل ۱۰ هزار تومان باشد.");
  if (targetAmount > CAMPAIGN_PAYMENT_MAX * 100) errors.push("هدف مالی بیش از حد مجاز است.");
  if (campaignTypeRequiresProduct(campaignType) && !input.hasProduct) errors.push("برای پیش‌خرید باید یک محصول مرتبط انتخاب شود.");
  if (input.requireRewards !== false && !allowOpenSupport && rewards.length === 0) errors.push("حداقل یک سطح همراهی تعریف کن یا حمایت بدون هدیه را فعال کن.");
  if (allowOpenSupport && (openSupportMinAmount < CAMPAIGN_PAYMENT_MIN || openSupportMinAmount > CAMPAIGN_PAYMENT_MAX)) {
    errors.push("حداقل حمایت آزاد باید بین ۱۰ هزار تا یک میلیارد تومان باشد.");
  }
  if (openSupportMinAmount > targetAmount) errors.push("حداقل حمایت آزاد نمی‌تواند از هدف مالی بیشتر باشد.");

  const seenAmounts = new Set<number>();
  for (const reward of rewards) {
    if (!reward.title) errors.push("عنوان همه سطح‌های همراهی را وارد کن.");
    if (reward.amount < CAMPAIGN_PAYMENT_MIN || reward.amount > CAMPAIGN_PAYMENT_MAX) {
      errors.push(`مبلغ سطح «${reward.title || "بدون عنوان"}» باید بین ۱۰ هزار تا یک میلیارد تومان باشد.`);
    }
    if (reward.amount > targetAmount) errors.push(`مبلغ سطح «${reward.title || "بدون عنوان"}» از هدف مالی بیشتر است.`);
    if (seenAmounts.has(reward.amount)) errors.push("مبلغ سطح‌های همراهی نباید تکراری باشد.");
    seenAmounts.add(reward.amount);
    if (!allowedKinds.includes(reward.kind)) errors.push(`نوع مزیت «${reward.title || "بدون عنوان"}» با نوع همراهی سازگار نیست.`);
    if (reward.kind === "donation" && campaignType !== "donation") errors.push("همراهی بدون هدیه باید از گزینه حمایت آزاد استفاده کند، نه یک سطح هدیه.");
    if (reward.kind !== "donation" && !reward.deliveryEstimate) errors.push(`زمان تحویل سطح «${reward.title || "بدون عنوان"}» را وارد کن.`);
    if (reward.limit != null && reward.perUserLimit != null && reward.perUserLimit > reward.limit) {
      errors.push(`محدودیت هر کاربر در سطح «${reward.title || "بدون عنوان"}» نمی‌تواند از ظرفیت کل بیشتر باشد.`);
    }
    if (reward.perUserLimit != null && reward.perUserLimit < 1) errors.push(`محدودیت هر کاربر در سطح «${reward.title || "بدون عنوان"}» معتبر نیست.`);
    if (reward.shippingCost < 0 || reward.shippingCost > CAMPAIGN_PAYMENT_MAX) errors.push(`هزینه ارسال سطح «${reward.title || "بدون عنوان"}» معتبر نیست.`);
    if (reward.amount + reward.shippingCost > CAMPAIGN_PAYMENT_MAX) errors.push(`مجموع مبلغ سطح و هزینه ارسال «${reward.title || "بدون عنوان"}» از سقف هر پرداخت بیشتر است.`);
    if (reward.kind === "physical" && reward.deliveryMethod === "pickup" && !reward.pickupInstructions) {
      errors.push(`محل و توضیحات تحویل حضوری سطح «${reward.title || "بدون عنوان"}» را وارد کن.`);
    }
  }

  const allLimited = rewards.length > 0 && rewards.every((reward) => reward.limit != null);
  const maximumFromRewards = allLimited
    ? rewards.reduce((sum, reward) => sum + reward.amount * (reward.limit ?? 0), 0)
    : null;
  if (input.fundingModel === "all-or-nothing" && !allowOpenSupport && maximumFromRewards != null && maximumFromRewards < targetAmount) {
    errors.push("مجموع ظرفیت سطح‌ها از هدف مالی کمتر است؛ هدف یا ظرفیت‌ها را اصلاح کن.");
  }

  return {
    ok: errors.length === 0,
    errors: [...new Set(errors)],
    campaignType,
    targetAmount,
    allowOpenSupport,
    openSupportMinAmount,
    rewards: [...rewards].sort((left, right) => left.amount - right.amount),
    maximumFromRewards,
  };
}
