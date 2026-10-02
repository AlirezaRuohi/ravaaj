import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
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
  const workspaceId = requestedRevenueWorkspaceId(request);
  return withWorkspaceSchemaFallback("me:revenue-insights", async () => {
    const membership = await resolveRevenueWorkspaceMembership(userId, workspaceId);
    assertRevenueFinanceRole(membership.role);
    const eligible = membership.workspace.type === WorkspaceType.organization;
    const [products, purchases] = await Promise.all([
      eligible ? prisma.b2BInsightProduct.findMany({ where: { status: "published" }, orderBy: { updatedAt: "desc" } }) : [],
      eligible ? prisma.b2BPurchase.findMany({ where: { workspaceId: membership.workspace.id }, include: { insightProduct: true, payment: { select: { orderCode: true, status: true } } }, orderBy: { createdAt: "desc" } }) : [],
    ]);
    return NextResponse.json({ ok: true, workspaceId: membership.workspace.id, eligible, canPurchase: eligible, products, purchases });
  }, workspaceSchemaPendingResponse);
}
