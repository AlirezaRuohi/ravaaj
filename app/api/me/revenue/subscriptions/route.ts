import { NextResponse } from "next/server";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";
import { getRawagRevenueConfig, RAWAG_FREE_PLAN_KEY, RAWAG_PLAN_DISPLAY_NAMES, RAWAG_PLUS_PLAN_KEY } from "@/lib/revenue/plus-contract";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  return withWorkspaceSchemaFallback("me:revenue-subscriptions", () => listSubscriptions(userId), workspaceSchemaPendingResponse);
}

async function listSubscriptions(userId: string) {
  const membership = await getActiveWorkspaceForUser(userId);
  const now = new Date();
  const canViewBillingHistory = canManageWorkspaceFinance(membership.role);
  const [plans, current, upcoming, billingHistory] = await Promise.all([
    prisma.plan.findMany({
      where: { key: { in: [RAWAG_FREE_PLAN_KEY, RAWAG_PLUS_PLAN_KEY] } },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.subscription.findFirst({
      where: {
        workspaceId: membership.workspace.id,
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { lte: now },
        currentPeriodEnd: { gt: now },
      },
      include: { plan: true },
      orderBy: [{ currentPeriodEnd: "desc" }, { createdAt: "desc" }],
    }),
    prisma.subscription.findFirst({
      where: {
        workspaceId: membership.workspace.id,
        status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
        currentPeriodStart: { gt: now },
      },
      include: { plan: true },
      orderBy: [{ currentPeriodStart: "asc" }, { createdAt: "asc" }],
    }),
    canViewBillingHistory
      ? prisma.subscriptionPayment.findMany({
          where: { subscription: { workspaceId: membership.workspace.id } },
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
        })
      : Promise.resolve([]),
  ]);
  const config = getRawagRevenueConfig();
  const publicPlans = plans.map((plan) => ({
    ...plan,
    name: plan.key === RAWAG_PLUS_PLAN_KEY ? RAWAG_PLAN_DISPLAY_NAMES.pro : RAWAG_PLAN_DISPLAY_NAMES.free,
  }));
  const normalizeSubscription = <T extends { plan: { key: string; name: string } } | null>(subscription: T) => {
    if (!subscription) return subscription;
    return {
      ...subscription,
      plan: {
        ...subscription.plan,
        name: subscription.plan.key === RAWAG_PLUS_PLAN_KEY ? RAWAG_PLAN_DISPLAY_NAMES.pro : subscription.plan.name,
      },
    };
  };
  const plusPlan = plans.find((plan) => plan.key === RAWAG_PLUS_PLAN_KEY);
  return NextResponse.json({
    ok: true,
    canPurchase: canViewBillingHistory,
    canViewBillingHistory,
    pricingConfigured: Boolean(config.plusSalesEnabled && plusPlan?.active && (plusPlan.monthlyPrice ?? 0) > 0),
    salesEnabled: config.plusSalesEnabled,
    plans: publicPlans,
    current: normalizeSubscription(current),
    upcoming: normalizeSubscription(upcoming),
    billingHistory: billingHistory.map((row) => ({
      id: row.id,
      periodStart: row.periodStart.toISOString(),
      periodEnd: row.periodEnd.toISOString(),
      subscription: {
        id: row.subscription.id,
        accessSource: row.subscription.accessSource,
        plan: {
          ...row.subscription.plan,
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
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const body = await request.json().catch(() => ({})) as { action?: string };
  const action = String(body.action ?? "").trim();
  if (action !== "cancel" && action !== "resume") {
    return NextResponse.json({ ok: false, message: "عملیات اشتراک معتبر نیست." }, { status: 400 });
  }
  return withWorkspaceSchemaFallback(
    "me:revenue-subscriptions",
    () => updateSubscriptionRenewal({ userId, action }),
    workspaceSchemaPendingResponse,
  );
}

async function updateSubscriptionRenewal({ userId, action }: { userId: string; action: "cancel" | "resume" }) {
  const membership = await getActiveWorkspaceForUser(userId);
  if (!canManageWorkspaceFinance(membership.role)) {
    return NextResponse.json({ ok: false, message: "در این حساب دسترسی مالی نداری." }, { status: 403 });
  }
  const current = await prisma.subscription.findFirst({
    where: {
      workspaceId: membership.workspace.id,
      status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] },
      currentPeriodStart: { lte: new Date() },
      currentPeriodEnd: { gt: new Date() },
    },
    include: { plan: { select: { key: true, name: true } } },
    orderBy: { currentPeriodEnd: "desc" },
  });
  if (!current) return NextResponse.json({ ok: false, message: "اشتراک فعالی برای این حساب وجود ندارد." }, { status: 404 });

  const cancelAtPeriodEnd = action === "cancel";
  const updated = await prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.update({
      where: { id: current.id },
      data: { cancelAtPeriodEnd },
      include: { plan: true },
    });
    await tx.analyticsEvent.create({
      data: {
        workspaceId: membership.workspace.id,
        actorUserId: userId,
        eventType: cancelAtPeriodEnd ? "SUBSCRIPTION_CANCEL_SCHEDULED" : "SUBSCRIPTION_CANCEL_REVOKED",
        entityType: "subscription",
        entityId: current.id,
        source: "revenue_center",
        metadata: { planKey: current.plan.key, currentPeriodEnd: current.currentPeriodEnd.toISOString() },
      },
    });
    return subscription;
  });
  return NextResponse.json({ ok: true, current: updated });
}
