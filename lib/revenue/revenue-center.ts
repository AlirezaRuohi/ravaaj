import { BillingCycle, WorkspaceMemberRole } from "@prisma/client";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { WorkspaceError } from "@/lib/workspaces/errors";
import {
  canManageWorkspaceContent,
  canManageWorkspaceFinance,
} from "@/lib/workspaces/types";
import {
  getPlanLimits,
  isRawagPlusSaleAllowed,
  RAWAG_FREE_PLAN_KEY,
  RAWAG_PLAN_DISPLAY_NAMES,
  RAWAG_PLUS_PLAN_KEY,
} from "@/lib/revenue/plus-contract";

export const REVENUE_CENTER_ENTITLEMENT_KEYS = [
  "basic_analytics",
  "products",
  "needs",
  "campaigns",
  "advanced_analytics",
  "traffic_sources",
  "data_export",
  "advanced_profile",
  "team_features",
  "priority_support",
] as const;

type RevenueEntitlementKey = (typeof REVENUE_CENTER_ENTITLEMENT_KEYS)[number];

type PlanLike = {
  id: string;
  key: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  currency: string;
  active: boolean;
  entitlements: unknown;
};

export function requestedRevenueWorkspaceId(request: Request) {
  return new URL(request.url).searchParams.get("workspaceId")?.trim() || null;
}

export async function resolveRevenueWorkspaceMembership(
  userId: string,
  requestedWorkspaceId?: string | null,
) {
  if (!requestedWorkspaceId) return getActiveWorkspaceForUser(userId);

  const membership = await getWorkspaceMembership(userId, requestedWorkspaceId);
  if (
    !membership ||
    membership.status !== "active" ||
    membership.workspace.status !== "active"
  ) {
    throw new WorkspaceError(
      "WORKSPACE_REVENUE_FORBIDDEN",
      "به این هویت دسترسی فعال نداری.",
      403,
    );
  }
  return membership;
}

export function revenueRoleSummary(role: WorkspaceMemberRole) {
  return {
    role,
    canManageContent: canManageWorkspaceContent(role),
    canManageFinance: canManageWorkspaceFinance(role),
  };
}

export function assertRevenueFinanceRole(role: WorkspaceMemberRole) {
  if (!canManageWorkspaceFinance(role)) {
    throw new WorkspaceError(
      "WORKSPACE_FINANCE_FORBIDDEN",
      "برای مدیریت مالی این هویت، دسترسی مالک، مدیر یا مسئول مالی لازم است.",
      403,
    );
  }
}

function normalizeEntitlements(value: unknown): Set<string> {
  if (Array.isArray(value)) {
    return new Set(
      value.filter((item): item is string => typeof item === "string" && item.trim().length > 0),
    );
  }
  if (!value || typeof value !== "object") return new Set();
  return new Set(
    Object.entries(value as Record<string, unknown>)
      .filter(([, enabled]) => enabled === true)
      .map(([key]) => key),
  );
}

export function revenueEntitlementAllowlist(value: unknown): RevenueEntitlementKey[] {
  const enabled = normalizeEntitlements(value);
  return REVENUE_CENTER_ENTITLEMENT_KEYS.filter((key) => enabled.has(key));
}

export function buildRevenuePlanCatalog(plans: PlanLike[]) {
  return [RAWAG_FREE_PLAN_KEY, RAWAG_PLUS_PLAN_KEY].map((key) => {
    const plan = plans.find((item) => item.key === key) ?? null;
    return {
      key,
      name: RAWAG_PLAN_DISPLAY_NAMES[key],
      description: plan?.description ?? null,
      active: plan?.active ?? key === RAWAG_FREE_PLAN_KEY,
      monthlyPrice: key === RAWAG_PLUS_PLAN_KEY && (plan?.monthlyPrice ?? 0) > 0
        ? plan!.monthlyPrice
        : null,
      currency: plan?.currency ?? "IRT",
      billingCycle: key === RAWAG_PLUS_PLAN_KEY ? BillingCycle.monthly : null,
      saleAllowed: key === RAWAG_PLUS_PLAN_KEY
        ? Boolean(plan?.active)
          && (plan?.monthlyPrice ?? 0) > 0
          && isRawagPlusSaleAllowed({ planKey: key, billingCycle: BillingCycle.monthly })
        : false,
      features: revenueEntitlementAllowlist(plan?.entitlements),
      limits: getPlanLimits(key),
    };
  });
}


export type RevenueSubscriptionUiState =
  | "free"
  | "active_plus"
  | "active_gift"
  | "future_period"
  | "gift_review"
  | "expired";

export function resolveRevenueSubscriptionUiState(input: {
  current: { accessSource: string } | null;
  upcoming: unknown | null;
  lastEnded: unknown | null;
  giftReviewCount: number;
}): RevenueSubscriptionUiState {
  if (input.current?.accessSource === "gift") return "active_gift";
  if (input.current) return "active_plus";
  if (input.giftReviewCount > 0) return "gift_review";
  if (input.upcoming) return "future_period";
  if (input.lastEnded) return "expired";
  return "free";
}
