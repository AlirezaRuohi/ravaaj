import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";
import { canManageWorkspaceFinance } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  return withWorkspaceSchemaFallback("me:revenue-insights", async () => {
    const membership = await getActiveWorkspaceForUser(userId);
    const eligible = membership.workspace.type === WorkspaceType.organization;
    const [products, purchases] = await Promise.all([
      eligible ? prisma.b2BInsightProduct.findMany({ where: { status: "published" }, orderBy: { updatedAt: "desc" } }) : [],
      eligible ? prisma.b2BPurchase.findMany({ where: { workspaceId: membership.workspace.id }, include: { insightProduct: true, payment: { select: { orderCode: true, status: true } } }, orderBy: { createdAt: "desc" } }) : [],
    ]);
    return NextResponse.json({ ok: true, eligible, canPurchase: eligible && canManageWorkspaceFinance(membership.role), products, purchases });
  }, workspaceSchemaPendingResponse);
}
