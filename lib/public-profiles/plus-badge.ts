import { SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { isEffectivePlusSubscription } from "@/lib/public-profiles/plus-badge-policy";
import { logServerError } from "@/lib/observability/safe-log";

/**
 * Public Plus badge resolver. Only a boolean leaves this server-side boundary.
 * Subscription/payment details stay private, and failures fail closed.
 */
export async function resolveWorkspacePlusBadges(
  workspaceIds: readonly string[],
  now = new Date(),
): Promise<Map<string, boolean>> {
  const ids = [...new Set(workspaceIds.filter((id) => typeof id === "string" && id.length > 0))];
  const result = new Map<string, boolean>(ids.map((id) => [id, false]));
  if (!ids.length) return result;

  try {
    const subscriptions = await prisma.subscription.findMany({
      where: {
        workspaceId: { in: ids },
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      },
      select: {
        workspaceId: true,
        status: true,
        currentPeriodStart: true,
        currentPeriodEnd: true,
        plan: { select: { key: true } },
      },
    });

    for (const subscription of subscriptions) {
      if (isEffectivePlusSubscription({
        planKey: subscription.plan.key,
        status: subscription.status,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
      }, now)) result.set(subscription.workspaceId, true);
    }
    if (process.env.RAWAG_PLUS_V2_FEATURES_ENABLED === "true") {
      const v2 = await prisma.plusV2Subscription.findMany({
        where: { workspaceId: { in: ids }, planKey: { in: ["growth", "peak"] },
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodStart: { lte: now }, currentPeriodEnd: { gt: now } },
        select: { workspaceId: true },
      });
      for (const row of v2) if (row.workspaceId) result.set(row.workspaceId, true);
    }
  } catch (error) {
    logServerError("public_plus_badge_resolver_failed", error, { workspaceCount: ids.length });
  }

  return result;
}

export async function resolveWorkspacePlusBadge(workspaceId: string, now = new Date()) {
  const badges = await resolveWorkspacePlusBadges([workspaceId], now);
  return badges.get(workspaceId) === true;
}

/**
 * Resolve the Plus state of people from their personal workspace only.
 * Organization/team subscriptions must never leak onto an individual's avatar.
 */
export async function resolvePersonalUserPlusBadges(
  userIds: readonly string[],
  now = new Date(),
): Promise<Map<string, boolean>> {
  const ids = [...new Set(userIds.filter((id) => typeof id === "string" && id.length > 0))];
  const result = new Map<string, boolean>(ids.map((id) => [id, false]));
  if (!ids.length) return result;

  try {
    const memberships = await prisma.workspaceMember.findMany({
      where: {
        userId: { in: ids },
        status: "active",
        workspace: { type: "personal", status: "active" },
      },
      select: { userId: true, workspaceId: true },
    });
    if (!memberships.length) return result;

    const workspaceBadges = await resolveWorkspacePlusBadges(
      memberships.map((membership) => membership.workspaceId),
      now,
    );
    for (const membership of memberships) {
      if (workspaceBadges.get(membership.workspaceId) === true) {
        result.set(membership.userId, true);
      }
    }
  } catch (error) {
    logServerError("personal_plus_badge_resolver_failed", error, { userCount: ids.length });
  }

  return result;
}

export async function resolvePersonalUserPlusBadge(userId: string, now = new Date()) {
  const badges = await resolvePersonalUserPlusBadges([userId], now);
  return badges.get(userId) === true;
}
