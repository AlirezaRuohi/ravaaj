import { BillingCycle } from "@prisma/client";
import { getPlusV2Plan } from "./plus-v2-contract";

export const RAWAG_FREE_PLAN_KEY = "free" as const;
export const RAWAG_PLUS_PLAN_KEY = "pro" as const;

export type RawagPlanKey = typeof RAWAG_FREE_PLAN_KEY | typeof RAWAG_PLUS_PLAN_KEY;

export const RAWAG_PLAN_DISPLAY_NAMES: Record<RawagPlanKey, string> = {
  free: "رایگان",
  pro: "رواج پلاس",
};

export type RawagPlanLimits = {
  analyticsHistoryDays: number;
  productGalleryImages: number;
  workspaceStorageBytes: number;
  managingMembers: number;
  activeFeedbackFormsPerEntity: number;
  activePerformanceAlertRules: number;
  activeSpecialOffersPerProduct: number;
};

const MEBIBYTE = 1024 * 1024;
const GIBIBYTE = 1024 * MEBIBYTE;

export const RAWAG_PLAN_LIMITS: Record<RawagPlanKey, Readonly<RawagPlanLimits>> = {
  free: Object.freeze({
    analyticsHistoryDays: 30,
    productGalleryImages: 10,
    workspaceStorageBytes: 500 * MEBIBYTE,
    managingMembers: 2,
    activeFeedbackFormsPerEntity: 0,
    activePerformanceAlertRules: 0,
    activeSpecialOffersPerProduct: 1,
  }),
  pro: Object.freeze({
    analyticsHistoryDays: 365,
    productGalleryImages: 20,
    workspaceStorageBytes: 2 * GIBIBYTE,
    managingMembers: 5,
    activeFeedbackFormsPerEntity: 1,
    activePerformanceAlertRules: 5,
    activeSpecialOffersPerProduct: 5,
  }),
};

export type RawagRevenueEnv = Readonly<Record<string, string | undefined>>;

export type RawagRevenueConfig = {
  plusSalesEnabled: boolean;
  giftCampaign: {
    enabled: boolean;
    key: string | null;
    startsAt: Date | null;
    endsAt: Date | null;
    giftDays: number;
    valid: boolean;
  };
};

function parseOptionalDate(value: string | undefined) {
  if (!value?.trim()) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function parsePositiveInt(value: string | undefined, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function getRawagRevenueConfig(env: RawagRevenueEnv = process.env): RawagRevenueConfig {
  const key = env.RAWAG_PLUS_GIFT_CAMPAIGN_KEY?.trim() || null;
  const startsAt = parseOptionalDate(env.RAWAG_PLUS_GIFT_CAMPAIGN_START);
  const endsAt = parseOptionalDate(env.RAWAG_PLUS_GIFT_CAMPAIGN_END);
  const giftDays = parsePositiveInt(env.RAWAG_PLUS_GIFT_DAYS, 30);
  const valid = Boolean(key && startsAt && endsAt && startsAt.getTime() < endsAt.getTime());

  return {
    plusSalesEnabled: env.RAWAG_PLUS_SALES_ENABLED === "true",
    giftCampaign: {
      enabled: env.RAWAG_PLUS_GIFT_ENABLED === "true" && valid,
      key,
      startsAt,
      endsAt,
      giftDays,
      valid,
    },
  };
}

export function isRawagPlusSaleAllowed(input: {
  planKey: string;
  billingCycle: BillingCycle;
  env?: RawagRevenueEnv;
}) {
  const config = getRawagRevenueConfig(input.env);
  return config.plusSalesEnabled
    && input.planKey === RAWAG_PLUS_PLAN_KEY
    && input.billingCycle === BillingCycle.monthly;
}

export function getPlanLimits(planKey: string | null | undefined): Readonly<RawagPlanLimits> {
  if (planKey === RAWAG_PLUS_PLAN_KEY) return RAWAG_PLAN_LIMITS.pro;
  const v2 = getPlusV2Plan(planKey);
  if (!v2 || v2.key === "free") return RAWAG_PLAN_LIMITS.free;
  const workspace = v2.workspace;
  return {
    analyticsHistoryDays: workspace.advancedAnalyticsAndExport ? 365 : 30,
    productGalleryImages: workspace.advancedAnalyticsAndExport ? 20 : 10,
    workspaceStorageBytes: v2.workspaceStorageMiB * MEBIBYTE,
    managingMembers: v2.memberLimit,
    activeFeedbackFormsPerEntity: workspace.customFeedbackText ? 1 : 0,
    activePerformanceAlertRules: workspace.weeklyPerformanceDigest ? 5 : 0,
    activeSpecialOffersPerProduct: workspace.advancedConversationManagement ? 5 : 1,
  };
}

export function isPeriodEffective(
  period: { currentPeriodStart: Date; currentPeriodEnd: Date },
  now = new Date(),
) {
  return period.currentPeriodStart.getTime() <= now.getTime()
    && now.getTime() < period.currentPeriodEnd.getTime();
}

function daysInUtcMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function addUtcCalendarMonths(start: Date, months: number) {
  const sourceYear = start.getUTCFullYear();
  const sourceMonth = start.getUTCMonth();
  const targetMonthIndex = sourceMonth + months;
  const targetYear = sourceYear + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const targetDay = Math.min(start.getUTCDate(), daysInUtcMonth(targetYear, targetMonth));

  return new Date(Date.UTC(
    targetYear,
    targetMonth,
    targetDay,
    start.getUTCHours(),
    start.getUTCMinutes(),
    start.getUTCSeconds(),
    start.getUTCMilliseconds(),
  ));
}

export function addBillingPeriod(start: Date, billingCycle: BillingCycle) {
  return addUtcCalendarMonths(start, billingCycle === BillingCycle.yearly ? 12 : 1);
}


export function resolveSignupGiftEligibility(input: {
  userCreatedAt: Date;
  firstVerifiedAt: Date | null;
  config: RawagRevenueConfig["giftCampaign"];
}) {
  const { config, userCreatedAt, firstVerifiedAt } = input;
  if (!config.enabled || !config.valid || !config.startsAt || !config.endsAt || !firstVerifiedAt) {
    return { eligible: false as const, qualifiedAt: null };
  }
  const start = config.startsAt.getTime();
  const end = config.endsAt.getTime();
  const created = userCreatedAt.getTime();
  const verified = firstVerifiedAt.getTime();

  // Conservative launch policy: legacy accounts are not swept into the gift.
  // Both account creation and the first verified identity must be in [start, end).
  if (created < start || created >= end || verified < start || verified >= end) {
    return { eligible: false as const, qualifiedAt: null };
  }
  return { eligible: true as const, qualifiedAt: firstVerifiedAt };
}

export function addGiftDuration(start: Date, giftDays: number) {
  return new Date(start.getTime() + Math.max(1, Math.trunc(giftDays)) * 86_400_000);
}
