import { withPublicDiscoveryMutation } from "@/lib/cache/public-discovery";
import { NextResponse } from "next/server";
import { readBoundedJsonObject } from "@/lib/http/bounded-json";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import {
  assertRevenueFinanceRole,
  requestedRevenueWorkspaceId,
  resolveRevenueSubscriptionUiState,
  resolveRevenueWorkspaceMembership,
} from "@/lib/revenue/revenue-center";
import {
  getRawagRevenueConfig,
  RAWAG_PLAN_DISPLAY_NAMES,
  RAWAG_PLUS_PLAN_KEY,
} from "@/lib/revenue/plus-contract";
import { isGiftReviewStatus } from "@/lib/revenue/operations";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

function errorResponse(error: unknown) {
  if (error instanceof WorkspaceError) {
    return privateJson({ ok: false, code: error.code, message: error.message }, error.httpStatus);
  }
  throw error;
}

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const workspaceId = requestedRevenueWorkspaceId(request);
  try {
    return await withWorkspaceSchemaFallback(
      "me:revenue-subscriptions",
      () => listSubscriptions(userId, workspaceId),
      workspaceSchemaPendingResponse,
    );
  } catch (error) {
    return errorResponse(error);
  }
}

async function listSubscriptions(userId: string, requestedWorkspaceId: string | null) {
  const membership = await resolveRevenueWorkspaceMembership(userId, requestedWorkspaceId);
  assertRevenueFinanceRole(membership.role);
  const workspaceId = membership.workspace.id;
  const now = new Date();

  const [current, upcoming, lastEnded, billingHistory, unresolvedGiftGrants, plusPlan] =
    await Promise.all([
      prisma.subscription.findFirst({
        where: {
          workspaceId,
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodStart: { lte: now },
          currentPeriodEnd: { gt: now },
        },
        include: { plan: { select: { key: true, name: true } } },
        orderBy: [{ currentPeriodEnd: "desc" }, { createdAt: "desc" }],
      }),
      prisma.subscription.findFirst({
        where: {
          workspaceId,
          status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
          currentPeriodStart: { gt: now },
        },
        include: { plan: { select: { key: true, name: true } } },
        orderBy: [{ currentPeriodStart: "asc" }, { createdAt: "asc" }],
      }),
      prisma.subscription.findFirst({
        where: {
          workspaceId,
          currentPeriodEnd: { lte: now },
        },
        include: { plan: { select: { key: true, name: true } } },
        orderBy: [{ currentPeriodEnd: "desc" }, { createdAt: "desc" }],
      }),
      prisma.subscriptionPayment.findMany({
        where: { subscription: { workspaceId } },
        include: {
          payment: {
            select: {
              orderCode: true,
              amount: true,
              status: true,
              gatewayRef: true,
              createdAt: true,
            },
          },
          subscription: {
            select: {
              id: true,
              accessSource: true,
              plan: { select: { key: true, name: true } },
            },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 12,
      }),
      prisma.plusGiftGrant.findMany({
        where: { workspaceId, status: { in: ["needs_review", "merged_duplicate"] } },
        select: {
          id: true,
          status: true,
          adminReason: true,
          eligibleAt: true,
          startsAt: true,
          endsAt: true,
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: 5,
      }),
      prisma.plan.findUnique({
        where: { key: RAWAG_PLUS_PLAN_KEY },
        select: {
          active: true,
          monthlyPrice: true,
          currency: true,
        },
      }),
    ]);

  const config = getRawagRevenueConfig();
  const pricingConfigured = Boolean(plusPlan?.active && (plusPlan?.monthlyPrice ?? 0) > 0);
  const saleReady = Boolean(config.plusSalesEnabled && pricingConfigured);

  const normalizeSubscription = (
    subscription:
      | (NonNullable<typeof current>)
      | (NonNullable<typeof upcoming>)
      | (NonNullable<typeof lastEnded>)
      | null,
  ) => {
    if (!subscription) return null;
    return {
      id: subscription.id,
      status: subscription.status,
      accessSource: subscription.accessSource,
      billingCycle: subscription.billingCycle,
      currentPeriodStart: subscription.currentPeriodStart.toISOString(),
      currentPeriodEnd: subscription.currentPeriodEnd.toISOString(),
      cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
      plan: {
        key: subscription.plan.key,
        name: subscription.plan.key === RAWAG_PLUS_PLAN_KEY
          ? RAWAG_PLAN_DISPLAY_NAMES.pro
          : subscription.plan.name,
      },
    };
  };

  const currentDto = normalizeSubscription(current);
  const upcomingDto = normalizeSubscription(upcoming);
  const lastEndedDto = normalizeSubscription(lastEnded);
  const giftReview = unresolvedGiftGrants
    .filter((grant) => isGiftReviewStatus(grant.status))
    .map((grant) => ({
      id: grant.id,
      status: grant.status,
      reason: grant.adminReason,
      eligibleAt: grant.eligibleAt.toISOString(),
      startsAt: grant.startsAt.toISOString(),
      endsAt: grant.endsAt.toISOString(),
    }));

  return privateJson({
    ok: true,
    workspaceId,
    state: resolveRevenueSubscriptionUiState({
      current: currentDto,
      upcoming: upcomingDto,
      lastEnded: lastEndedDto,
      giftReviewCount: giftReview.length,
    }),
    role: membership.role,
    current: currentDto,
    upcoming: upcomingDto,
    lastEnded: lastEndedDto,
    giftReview,
    sale: {
      enabled: config.plusSalesEnabled,
      pricingConfigured,
      ready: saleReady,
      monthlyPrice: pricingConfigured ? plusPlan!.monthlyPrice : null,
      currency: plusPlan?.currency ?? "IRT",
      billingCycle: "monthly",
    },
    billingHistory: billingHistory.map((row) => ({
      id: row.id,
      periodStart: row.periodStart.toISOString(),
      periodEnd: row.periodEnd.toISOString(),
      subscription: {
        id: row.subscription.id,
        accessSource: row.subscription.accessSource,
        plan: {
          key: row.subscription.plan.key,
          name: row.subscription.plan.key === RAWAG_PLUS_PLAN_KEY
            ? RAWAG_PLAN_DISPLAY_NAMES.pro
            : row.subscription.plan.name,
        },
      },
      payment: {
        ...row.payment,
        createdAt: row.payment.createdAt.toISOString(),
      },
    })),
  });
}

export async function PATCH(request: Request) {
  return withPublicDiscoveryMutation(async () => {
  const userId = await getSessionUserId();
  if (!userId) return privateJson({ ok: false, message: "ابتدا وارد حساب شو." }, 401);
  const bodyResult = await readBoundedJsonObject(request, 16 * 1024);
  if (!bodyResult.ok) return privateJson({ ok: false, message: bodyResult.message }, bodyResult.status);
  const body = bodyResult.value;
  const action = typeof body.action === "string" ? body.action.trim() : "";
  if (action !== "cancel" && action !== "resume") {
    return privateJson({ ok: false, message: "عملیات اشتراک معتبر نیست." }, 400);
  }

  const workspaceId = requestedRevenueWorkspaceId(request);
  try {
    return await withWorkspaceSchemaFallback(
      "me:revenue-subscriptions",
      () => updateSubscriptionRenewal({ userId, requestedWorkspaceId: workspaceId, action }),
      workspaceSchemaPendingResponse,
    );
  } catch (error) {
    return errorResponse(error);
  }

  });
}

async function updateSubscriptionRenewal(input: {
  userId: string;
  requestedWorkspaceId: string | null;
  action: "cancel" | "resume";
}) {
  const membership = await resolveRevenueWorkspaceMembership(input.userId, input.requestedWorkspaceId);
  assertRevenueFinanceRole(membership.role);
  const workspaceId = membership.workspace.id;
  const now = new Date();
  const current = await prisma.subscription.findFirst({
    where: {
      workspaceId,
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: now },
      currentPeriodEnd: { gt: now },
    },
    include: { plan: { select: { key: true, name: true } } },
    orderBy: { currentPeriodEnd: "desc" },
  });
  if (!current) return privateJson({ ok: false, message: "اشتراک فعالی برای این هویت وجود ندارد." }, 404);

  // Rawag Plus does not promise automatic renewal. cancelAtPeriodEnd is kept as
  // existing provider state only; this endpoint never creates a renewal.
  const cancelAtPeriodEnd = input.action === "cancel";
  const updated = await prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.update({
      where: { id: current.id },
      data: { cancelAtPeriodEnd },
      include: { plan: true },
    });
    await tx.analyticsEvent.create({
      data: {
        workspaceId,
        actorUserId: input.userId,
        eventType: cancelAtPeriodEnd ? "SUBSCRIPTION_CANCEL_SCHEDULED" : "SUBSCRIPTION_CANCEL_REVOKED",
        entityType: "subscription",
        entityId: current.id,
        source: "revenue_center",
        metadata: {
          planKey: current.plan.key,
          currentPeriodEnd: current.currentPeriodEnd.toISOString(),
        },
      },
    });
    return subscription;
  });
  return privateJson({ ok: true, workspaceId, current: updated });
}
