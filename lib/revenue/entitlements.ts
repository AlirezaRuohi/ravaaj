import { SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getPlanLimits } from "@/lib/revenue/plus-contract";

export type WorkspaceEntitlements = Record<string, boolean>;

const FALLBACK_FREE_ENTITLEMENTS: WorkspaceEntitlements = {
  basic_analytics: true,
  products: true,
  needs: true,
  campaigns: true,
};

function normalizeEntitlements(value: unknown): WorkspaceEntitlements {
  if (Array.isArray(value)) {
    return Object.fromEntries(value.filter((item): item is string => typeof item === "string" && item.trim().length > 0).map((item) => [item, true]));
  }
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>)
      .filter(([key]) => key.trim().length > 0)
      .map(([key, enabled]) => [key, enabled === true]),
  );
}

export async function getWorkspaceEntitlementState(workspaceId: string) {
  const now = new Date();
  const [freePlan, subscription] = await Promise.all([
    prisma.plan.findUnique({ where: { key: "free" }, select: { id: true, key: true, name: true, entitlements: true } }),
    prisma.subscription.findFirst({
      where: {
        workspaceId,
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
      },
      include: { plan: { select: { id: true, key: true, name: true, entitlements: true } } },
      orderBy: { currentPeriodEnd: "desc" },
    }),
  ]);

  const base = freePlan ? normalizeEntitlements(freePlan.entitlements) : FALLBACK_FREE_ENTITLEMENTS;
  const paid = subscription ? normalizeEntitlements(subscription.plan.entitlements) : {};
  const entitlements = { ...base, ...paid };

  return {
    plan: subscription?.plan ?? freePlan ?? { id: "fallback-free", key: "free", name: "رایگان", entitlements: FALLBACK_FREE_ENTITLEMENTS },
    subscription,
    entitlements,
    limits: getPlanLimits(subscription?.plan.key ?? freePlan?.key),
  };
}

export async function workspaceHasEntitlement(workspaceId: string, entitlement: string) {
  const state = await getWorkspaceEntitlementState(workspaceId);
  return state.entitlements[entitlement] === true;
}
