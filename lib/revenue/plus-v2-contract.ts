export const PLUS_V2_PLAN_KEYS = ["free", "discover", "growth", "peak"] as const;

export const PLUS_V2_MONTHLY_PRICES_TOMAN = Object.freeze({ discover: 198_000, growth: 890_000, peak: 1_790_000 });
export const PLUS_V2_AD_FREE_ADDON_MONTHLY_TOMAN = 108_000;
export const PLUS_V2_PER_PURCHASE_SERVICES = ["content-boost", "linkedin-introduction", "article-with-link", "launch-growth-review-session"] as const;

export type PlusV2PlanKey = (typeof PLUS_V2_PLAN_KEYS)[number];
export type PaidPlusV2PlanKey = Exclude<PlusV2PlanKey, "free">;

export type PlusV2AccountBenefits = Readonly<{
  earlyPrivateMessages: boolean;
  partnerOffers: boolean;
  productSelectionRequestsPerMonth: number;
  personalNotifications: boolean;
  adFree: boolean;
  prioritySupport: boolean;
}>;

export type PlusV2WorkspaceBenefits = Readonly<{
  customReactionsPerContent: number;
  customFeedbackText: boolean;
  advancedConversationManagement: boolean;
  advancedAnalyticsAndExport: boolean;
  premiumProfileDesigns: boolean;
  weeklyPerformanceDigest: boolean;
  sevenDayBoostsPerMonth: number;
  linkedinPostsPerMonth: number;
  articlesPerPeriod: number;
  articlePeriodMonths: number;
  articleMinConsecutiveMonths: number;
  followerCampaignsPerMonth: number;
  followerRecipientsPerMonth: number;
  consultationMinutesPerMonth: number;
}>;

export type PlusV2PlanDefinition = Readonly<{
  key: PlusV2PlanKey;
  name: string;
  audience: string;
  description: string;
  workspaceCount: 1;
  memberLimit: number;
  mediaMiBPerContent: number;
  workspaceStorageMiB: number;
  account: PlusV2AccountBenefits;
  workspace: PlusV2WorkspaceBenefits;
}>;

const noAccountBenefits: PlusV2AccountBenefits = {
  earlyPrivateMessages: false,
  partnerOffers: false,
  productSelectionRequestsPerMonth: 0,
  personalNotifications: false,
  adFree: false,
  prioritySupport: false,
};

const discoverAccountBenefits: PlusV2AccountBenefits = {
  earlyPrivateMessages: true,
  partnerOffers: true,
  productSelectionRequestsPerMonth: 1,
  personalNotifications: true,
  adFree: false,
  prioritySupport: true,
};

const noWorkspaceBenefits: PlusV2WorkspaceBenefits = {
  customReactionsPerContent: 0,
  customFeedbackText: false,
  advancedConversationManagement: false,
  advancedAnalyticsAndExport: false,
  premiumProfileDesigns: false,
  weeklyPerformanceDigest: false,
  sevenDayBoostsPerMonth: 0,
  linkedinPostsPerMonth: 0,
  articlesPerPeriod: 0,
  articlePeriodMonths: 0,
  articleMinConsecutiveMonths: 0,
  followerCampaignsPerMonth: 0,
  followerRecipientsPerMonth: 0,
  consultationMinutesPerMonth: 0,
};

const growthWorkspaceBenefits: PlusV2WorkspaceBenefits = {
  customReactionsPerContent: 4,
  customFeedbackText: true,
  advancedConversationManagement: true,
  advancedAnalyticsAndExport: true,
  premiumProfileDesigns: true,
  weeklyPerformanceDigest: false,
  sevenDayBoostsPerMonth: 1,
  linkedinPostsPerMonth: 1,
  articlesPerPeriod: 1,
  articlePeriodMonths: 1,
  articleMinConsecutiveMonths: 1,
  followerCampaignsPerMonth: 2,
  followerRecipientsPerMonth: 500,
  consultationMinutesPerMonth: 20,
};

const peakWorkspaceBenefits: PlusV2WorkspaceBenefits = {
  ...growthWorkspaceBenefits,
  weeklyPerformanceDigest: true,
  sevenDayBoostsPerMonth: 3,
  linkedinPostsPerMonth: 2,
  articlesPerPeriod: 1,
  articlePeriodMonths: 1,
  articleMinConsecutiveMonths: 1,
  followerCampaignsPerMonth: 6,
  followerRecipientsPerMonth: 2000,
  consultationMinutesPerMonth: 45,
};

export const PLUS_V2_PLANS: Readonly<Record<PlusV2PlanKey, PlusV2PlanDefinition>> = {
  free: {
    key: "free",
    name: "رایگان",
    audience: "همه کاربران",
    description: "کشف و معرفی محصول و تعاملات پایه، بدون نیاز به اشتراک.",
    workspaceCount: 1,
    memberLimit: 1,
    mediaMiBPerContent: 30,
    workspaceStorageMiB: 500,
    account: noAccountBenefits,
    workspace: noWorkspaceBenefits,
  },
  discover: {
    key: "discover",
    name: "کشف",
    audience: "علاقه‌مندان و خریداران محصولات",
    description: "دسترسی زودهنگام، پیشنهادهای اختصاصی و کمک به انتخاب محصول.",
    workspaceCount: 1,
    memberLimit: 1,
    mediaMiBPerContent: 30,
    workspaceStorageMiB: 500,
    account: discoverAccountBenefits,
    workspace: noWorkspaceBenefits,
  },
  growth: {
    key: "growth",
    name: "رشد",
    audience: "سازندگان و تیم‌های کوچک",
    description: "مدیریت تیم، شناخت مخاطب و خدمات برنامه‌ریزی‌شده معرفی.",
    workspaceCount: 1,
    memberLimit: 3,
    mediaMiBPerContent: 60,
    workspaceStorageMiB: 1024,
    account: { ...noAccountBenefits, prioritySupport: true },
    workspace: growthWorkspaceBenefits,
  },
  peak: {
    key: "peak",
    name: "اوج",
    audience: "سازندگان با فعالیت بیشتر",
    description: "تمام امکانات کشف و رشد با ظرفیت بیشتر برای یک فضای کاری.",
    workspaceCount: 1,
    memberLimit: 5,
    mediaMiBPerContent: 90,
    workspaceStorageMiB: 2048,
    account: { ...discoverAccountBenefits, adFree: true },
    workspace: peakWorkspaceBenefits,
  },
};

export function getPlusV2Plan(key: string | null | undefined): PlusV2PlanDefinition | null {
  if (!key || !Object.prototype.hasOwnProperty.call(PLUS_V2_PLANS, key)) return null;
  return PLUS_V2_PLANS[key as PlusV2PlanKey];
}

export function isPaidPlusV2PlanKey(key: string): key is PaidPlusV2PlanKey {
  return key === "discover" || key === "growth" || key === "peak";
}
