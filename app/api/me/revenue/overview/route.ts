import { NextResponse } from "next/server";
import { WorkspaceError } from "@/lib/workspaces/errors";
import { PaymentPurpose, PaymentStatus, SubscriptionStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import {
  assertRevenueFinanceRole,
  requestedRevenueWorkspaceId,
  resolveRevenueWorkspaceMembership,
} from "@/lib/revenue/revenue-center";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  try {
    const workspaceId = requestedRevenueWorkspaceId(request);
    return await withWorkspaceSchemaFallback("me:revenue-overview", () => revenueOverview(userId, workspaceId), workspaceSchemaPendingResponse);
  } catch (error) {
    if (error instanceof WorkspaceError) {
      return NextResponse.json(
        { ok: false, code: error.code, message: error.message },
        { status: error.httpStatus, headers: { "Cache-Control": "private, no-store" } },
      );
    }
    throw error;
  }
}

async function revenueOverview(userId: string, requestedWorkspaceId: string | null) {
  const membership = await resolveRevenueWorkspaceMembership(userId, requestedWorkspaceId);
  assertRevenueFinanceRole(membership.role);
  const workspaceId = membership.workspace.id;

  const [campaigns, settlements, revenuePayments, activeSubscription, promotionCount] = await Promise.all([
    prisma.campaign.findMany({
      where: { OR: [{ ownerWorkspaceId: workspaceId }, ...(membership.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])] },
      select: { currentAmount: true, platformFeeAmount: true, creatorNetAmount: true, platformFeeBps: true },
    }),
    prisma.campaignSettlement.findMany({
      where: { campaign: { OR: [{ ownerWorkspaceId: workspaceId }, ...(membership.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : [])] } },
      select: { status: true, grossAmount: true, feeAmount: true, payoutAmount: true, refundedAmount: true },
    }),
    prisma.payment.groupBy({
      by: ["purpose"],
      where: {
        billingWorkspaceId: workspaceId,
        status: PaymentStatus.success,
        purpose: { in: [PaymentPurpose.promotion_purchase, PaymentPurpose.subscription_payment, PaymentPurpose.b2b_purchase] },
      },
      _sum: { amount: true },
      _count: { _all: true },
    }),
    prisma.subscription.findFirst({
      where: { workspaceId, status: { in: [SubscriptionStatus.active, SubscriptionStatus.trialing] }, currentPeriodStart: { lte: new Date() }, currentPeriodEnd: { gt: new Date() } },
      include: { plan: { select: { key: true, name: true } } },
      orderBy: { currentPeriodEnd: "desc" },
    }),
    prisma.promotionOrder.count({ where: { workspaceId } }),
  ]);

  const spend = Object.fromEntries(revenuePayments.map((row) => [row.purpose, row._sum.amount ?? 0]));
  const gmv = campaigns.reduce((sum, item) => sum + item.currentAmount, 0);
  const feeRevenue = settlements.length
    ? settlements.reduce((sum, item) => sum + item.feeAmount, 0)
    : campaigns.reduce((sum, item) => sum + item.platformFeeAmount, 0);
  const refundable = settlements.reduce((sum, item) => sum + item.refundedAmount, 0);
  const pendingSettlement = settlements
    .filter((item) => !["settled", "refunded", "rejected"].includes(item.status))
    .reduce((sum, item) => sum + item.payoutAmount, 0);

  return NextResponse.json({
    ok: true,
    workspace: membership.workspace,
    role: membership.role,
    metrics: {
      hamrahiGmv: gmv,
      hamrahiFeeRevenue: feeRevenue,
      refundedAmount: refundable,
      pendingSettlement,
      promotionSpend: spend[PaymentPurpose.promotion_purchase] ?? 0,
      subscriptionSpend: spend[PaymentPurpose.subscription_payment] ?? 0,
      b2bSpend: spend[PaymentPurpose.b2b_purchase] ?? 0,
      promotionOrders: promotionCount,
      campaignCount: campaigns.length,
    },
    subscription: activeSubscription,
  });
}
