import { Prisma, SubscriptionStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ensurePersonalWorkspaceForUser } from "@/lib/workspaces/service";
import { persistPlusStartedNotification } from "@/lib/notifications/phase4-events";
import {
  addGiftDuration,
  getRawagRevenueConfig,
  RAWAG_PLUS_PLAN_KEY,
  resolveSignupGiftEligibility,
} from "@/lib/revenue/plus-contract";

type GiftGrantResult =
  | { status: "disabled" | "not_eligible" | "not_ready" }
  | { status: "already_granted"; grantId: string; subscriptionId: string | null }
  | { status: "granted"; grantId: string; subscriptionId: string; startsAt: Date; endsAt: Date }
  | { status: "needs_review"; reason: "MERGED_GIFT_CONFLICT" | "PAID_TIMELINE_EXISTS"; grantIds?: string[] };

function earliestDate(values: Array<Date | null | undefined>) {
  const dates = values.filter((value): value is Date => value instanceof Date);
  if (!dates.length) return null;
  return dates.reduce((earliest, value) => value.getTime() < earliest.getTime() ? value : earliest);
}

async function resolveCanonicalUser(userId: string, tx: Prisma.TransactionClient) {
  let currentId = userId;
  const visited = new Set<string>();

  for (let depth = 0; depth < 8; depth += 1) {
    if (visited.has(currentId)) throw new Error("ACCOUNT_MERGE_CYCLE");
    visited.add(currentId);
    const user = await tx.user.findUnique({
      where: { id: currentId },
      select: {
        id: true,
        createdAt: true,
        phoneVerifiedAt: true,
        emailVerifiedAt: true,
        mergedIntoUserId: true,
      },
    });
    if (!user) return null;
    if (!user.mergedIntoUserId) return user;
    currentId = user.mergedIntoUserId;
  }

  throw new Error("ACCOUNT_MERGE_CHAIN_TOO_DEEP");
}

async function collectMergedIdentityIds(canonicalUserId: string, tx: Prisma.TransactionClient) {
  const ids = new Set<string>([canonicalUserId]);
  let frontier = [canonicalUserId];

  for (let depth = 0; depth < 8 && frontier.length; depth += 1) {
    const rows = await tx.user.findMany({
      where: { mergedIntoUserId: { in: frontier } },
      select: { id: true },
    });
    const next = rows.map((row) => row.id).filter((id) => !ids.has(id));
    next.forEach((id) => ids.add(id));
    frontier = next;
  }

  return [...ids];
}

export async function grantEligibleSignupPlusGift(userId: string): Promise<GiftGrantResult> {
  const config = getRawagRevenueConfig();
  const campaign = config.giftCampaign;
  if (!campaign.enabled || !campaign.valid || !campaign.key || !campaign.startsAt || !campaign.endsAt) {
    return { status: "disabled" };
  }
  const campaignKey: string = campaign.key;

  const runAttempt = (): Promise<GiftGrantResult> => prisma.$transaction(async (tx): Promise<GiftGrantResult> => {
    const canonical = await resolveCanonicalUser(userId, tx);
    if (!canonical) return { status: "not_eligible" };

    await tx.$queryRaw<Array<{ locked: number }>>(Prisma.sql`
      SELECT 1::int AS "locked"
      FROM pg_advisory_xact_lock(hashtext(${`rawag-plus-gift:${canonical.id}:${campaignKey}`}))
    `);

    const personalWorkspace = await ensurePersonalWorkspaceForUser(canonical.id, tx);
    const identityIds = await collectMergedIdentityIds(canonical.id, tx);
    const existingGrants = await tx.plusGiftGrant.findMany({
      where: {
        campaignKey: campaignKey,
        canonicalUserId: { in: identityIds },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });

    if (existingGrants.length > 1) {
      return {
        status: "needs_review",
        reason: "MERGED_GIFT_CONFLICT",
        grantIds: existingGrants.map((grant) => grant.id),
      };
    }

    if (existingGrants.length === 1) {
      const existing = existingGrants[0];
      if (existing.status === "needs_review" || existing.status === "merged_duplicate") {
        return {
          status: "needs_review",
          reason: existing.status === "merged_duplicate" || existing.adminReason === "MERGED_GIFT_CONFLICT"
            ? "MERGED_GIFT_CONFLICT"
            : "PAID_TIMELINE_EXISTS",
          grantIds: [existing.id],
        };
      }
      if (existing.status === "reviewed" || existing.status === "review_dismissed") {
        return { status: "not_eligible" };
      }
      if (existing.canonicalUserId !== canonical.id || existing.workspaceId !== personalWorkspace.id) {
        await tx.plusGiftGrant.update({
          where: { id: existing.id },
          data: {
            canonicalUserId: canonical.id,
            workspaceId: personalWorkspace.id,
            metadata: {
              normalizedAfterMerge: true,
              previousCanonicalUserId: existing.canonicalUserId,
              previousWorkspaceId: existing.workspaceId,
            } as Prisma.InputJsonValue,
          },
        });
      }
      const existingSubscription = await tx.subscription.findFirst({
        where: { giftGrantId: existing.id },
        select: { id: true },
      });
      return {
        status: "already_granted",
        grantId: existing.id,
        subscriptionId: existingSubscription?.id ?? null,
      };
    }

    const firstVerifiedAt = earliestDate([canonical.phoneVerifiedAt, canonical.emailVerifiedAt]);
    const eligibility = resolveSignupGiftEligibility({
      userCreatedAt: canonical.createdAt,
      firstVerifiedAt,
      config: campaign,
    });
    if (!eligibility.eligible || !eligibility.qualifiedAt) return { status: "not_eligible" };

    const plusPlan = await tx.plan.findUnique({
      where: { key: RAWAG_PLUS_PLAN_KEY },
      select: { id: true },
    });
    if (!plusPlan) return { status: "not_ready" };

    const startsAt = eligibility.qualifiedAt;
    const endsAt = addGiftDuration(startsAt, campaign.giftDays);

    const paidTimeline = await tx.subscription.findFirst({
      where: {
        workspaceId: personalWorkspace.id,
        accessSource: "paid",
        currentPeriodEnd: { gt: startsAt },
      },
      select: { id: true },
    });
    if (paidTimeline) {
      const reviewGrant = await tx.plusGiftGrant.create({
        data: {
          campaignKey,
          canonicalUserId: canonical.id,
          workspaceId: personalWorkspace.id,
          eligibleAt: eligibility.qualifiedAt,
          startsAt,
          endsAt,
          source: "verified_signup",
          status: "needs_review",
          adminReason: "PAID_TIMELINE_EXISTS",
          metadata: {
            policy: "personal_workspace_only",
            conflictSubscriptionId: paidTimeline.id,
            durationHours: campaign.giftDays * 24,
          } as Prisma.InputJsonValue,
        },
      });
      return {
        status: "needs_review",
        reason: "PAID_TIMELINE_EXISTS",
        grantIds: [reviewGrant.id],
      };
    }

    const grant = await tx.plusGiftGrant.create({
      data: {
        campaignKey: campaignKey,
        canonicalUserId: canonical.id,
        workspaceId: personalWorkspace.id,
        eligibleAt: eligibility.qualifiedAt,
        startsAt,
        endsAt,
        source: "verified_signup",
        status: "granted",
        metadata: {
          policy: "personal_workspace_only",
          durationHours: campaign.giftDays * 24,
        } as Prisma.InputJsonValue,
      },
    });

    const subscription = await tx.subscription.create({
      data: {
        workspaceId: personalWorkspace.id,
        planId: plusPlan.id,
        status: SubscriptionStatus.trialing,
        billingCycle: "monthly",
        currentPeriodStart: startsAt,
        currentPeriodEnd: endsAt,
        cancelAtPeriodEnd: true,
        accessSource: "gift",
        giftGrantId: grant.id,
        metadata: {
          giftCampaignKey: campaignKey,
          qualifiedAt: eligibility.qualifiedAt.toISOString(),
        } as Prisma.InputJsonValue,
      },
    });

    await persistPlusStartedNotification(tx, {
      subscriptionId: subscription.id,
      userId: canonical.id,
      startsAt,
      endsAt,
      accessSource: "gift",
    });

    return {
      status: "granted",
      grantId: grant.id,
      subscriptionId: subscription.id,
      startsAt,
      endsAt,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await runAttempt();
    } catch (error) {
      const retryable =
        error instanceof Prisma.PrismaClientKnownRequestError
        && (error.code === "P2034" || error.code === "P2002");
      if (!retryable || attempt === 2) throw error;
    }
  }

  throw new Error("RAWAG_PLUS_GIFT_RETRY_EXHAUSTED");
}
