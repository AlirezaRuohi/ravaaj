import { getWorkspaceEntitlementState, type WorkspaceEntitlements } from "@/lib/revenue/entitlements";
import { prisma } from "@/lib/db/prisma";
import { SubscriptionStatus } from "@prisma/client";
import { getPlusV2Plan } from "@/lib/revenue/plus-v2-contract";
import { getPlanLimits, RAWAG_PLAN_DISPLAY_NAMES, RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";
import {
  addCalendarDays,
  localDateString,
  parseProductAnalyticsRange,
  type ProductAnalyticsRange,
} from "@/lib/product-analytics/time";

export const MAKER_ANALYTICS_TIMEZONE = "Asia/Tehran" as const;

export class MakerAnalyticsRangeError extends Error {
  readonly code = "ANALYTICS_HISTORY_LIMIT_EXCEEDED" as const;

  constructor(
    readonly requestedDays: number,
    readonly maxDays: number,
  ) {
    super(`تاریخچهٔ پلن فعلی حداکثر ${maxDays.toLocaleString("fa-IR")} روز است.`);
    this.name = "MakerAnalyticsRangeError";
  }
}

export function requestedAnalyticsDays(raw: string | null | undefined, fallback = 30) {
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed <= 0) return fallback;
  return Math.min(parsed, 365);
}

export function resolveMakerAnalyticsDays(input: {
  requested: string | null | undefined;
  maxDays: number;
  strict?: boolean;
}) {
  const maxDays = Math.max(1, Math.floor(input.maxDays));
  const requested = requestedAnalyticsDays(input.requested, Math.min(30, maxDays));
  if (input.strict && requested > maxDays) {
    throw new MakerAnalyticsRangeError(requested, maxDays);
  }
  return {
    requested,
    effective: Math.min(requested, maxDays),
    clamped: requested > maxDays,
    maxDays,
  };
}

export function makerAnalyticsRangeForDays(
  days: number,
  now = new Date(),
): ProductAnalyticsRange {
  const safeDays = Math.max(1, Math.min(365, Math.floor(days)));
  const today = localDateString(now, MAKER_ANALYTICS_TIMEZONE);
  // Maker reports use complete calendar days only. The current Tehran day is
  // intentionally excluded until the next midnight, so partial traffic is not
  // compared with complete historical days.
  const to = today;
  const from = addCalendarDays(to, -safeDays);
  return parseProductAnalyticsRange(
    new URLSearchParams({
      timezone: MAKER_ANALYTICS_TIMEZONE,
      from,
      to,
    }),
    now,
    365,
  );
}

export function makerAnalyticsComparisonAvailable(input: {
  selectedDays: number;
  historyDays: number;
}) {
  const selectedDays = Math.max(1, Math.floor(input.selectedDays));
  const historyDays = Math.max(1, Math.floor(input.historyDays));
  return selectedDays * 2 <= historyDays;
}

export type MakerAnalyticsPlanAccess = {
  workspaceId: string | null;
  planKey: string;
  planName: string;
  historyDays: number;
  entitlements: WorkspaceEntitlements;
  basicAnalytics: boolean;
  advancedAnalytics: boolean;
  trafficSources: boolean;
  dataExport: boolean;
};

export async function getMakerAnalyticsPlanAccess(workspaceId: string | null) {
  if (!workspaceId) {
    const limits = getPlanLimits("free");
    return {
      workspaceId: null,
      planKey: "free",
      planName: "رایگان",
      historyDays: limits.analyticsHistoryDays,
      entitlements: { basic_analytics: true },
      basicAnalytics: true,
      advancedAnalytics: false,
      trafficSources: false,
      dataExport: false,
    } satisfies MakerAnalyticsPlanAccess;
  }

  const state = await getWorkspaceEntitlementState(workspaceId);
  if (process.env.RAWAG_PLUS_V2_FEATURES_ENABLED === "true") {
    const now = new Date();
    const grants = await prisma.plusV2Subscription.findMany({
      where: { workspaceId, planKey: { in: ["growth", "peak"] },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
      select: { planKey: true }, take: 10,
    });
    const key = grants.some((grant) => grant.planKey === "peak") ? "peak"
      : grants.some((grant) => grant.planKey === "growth") ? "growth" : null;
    if (key) {
      const plan = getPlusV2Plan(key);
      if (plan?.workspace.advancedAnalyticsAndExport) {
        return {
          workspaceId,
          planKey: key,
          planName: plan.name,
          historyDays: state.limits.analyticsHistoryDays,
          entitlements: { ...state.entitlements, basic_analytics: true,
            advanced_analytics: true, traffic_sources: true, data_export: true },
          basicAnalytics: true,
          advancedAnalytics: true,
          trafficSources: true,
          dataExport: true,
        } satisfies MakerAnalyticsPlanAccess;
      }
    }
  }
  const planKey = state.plan.key === RAWAG_PLUS_PLAN_KEY ? RAWAG_PLUS_PLAN_KEY : "free";
  const advancedAnalytics = state.entitlements.advanced_analytics === true;
  return {
    workspaceId,
    planKey,
    planName: RAWAG_PLAN_DISPLAY_NAMES[planKey],
    historyDays: state.limits.analyticsHistoryDays,
    entitlements: state.entitlements,
    basicAnalytics: state.entitlements.basic_analytics === true,
    advancedAnalytics,
    trafficSources: advancedAnalytics && state.entitlements.traffic_sources === true,
    dataExport: advancedAnalytics && state.entitlements.data_export === true,
  } satisfies MakerAnalyticsPlanAccess;
}
