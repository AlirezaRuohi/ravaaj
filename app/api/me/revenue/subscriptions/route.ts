import { NextResponse } from "next/server";
import { SubscriptionStatus } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  return withWorkspaceSchemaFallback("me:revenue-subscriptions", () => listSubscriptions(userId), workspaceSchemaPendingResponse);
}

async function listSubscriptions(userId: string) {
  const membership = await getActiveWorkspaceForUser(userId);
  const [plans, current] = await Promise.all([
    prisma.plan.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
    prisma.subscription.findFirst({
      where: { workspaceId: membership.workspace.id, status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] }, currentPeriodEnd: { gt: new Date() } },
      include: { plan: true },
      orderBy: { currentPeriodEnd: "desc" },
    }),
  ]);
  return NextResponse.json({
    ok: true,
    canPurchase: canManageWorkspaceFinance(membership.role),
    pricingConfigured: plans.some((plan) => plan.active && (plan.monthlyPrice > 0 || plan.yearlyPrice > 0)),
    plans,
    current,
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
