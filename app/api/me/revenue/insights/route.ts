import { NextResponse } from "next/server";
import { WorkspaceError } from "@/lib/workspaces/errors";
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
  try {
    const workspaceId = requestedRevenueWorkspaceId(request);
    return await withWorkspaceSchemaFallback("me:revenue-insights", async () => {
    const membership = await resolveRevenueWorkspaceMembership(userId, workspaceId);
    assertRevenueFinanceRole(membership.role);
    const eligible = membership.workspace.type === WorkspaceType.organization;
    const publicInsightSelect = {
      id: true,
      slug: true,
      title: true,
      description: true,
      price: true,
      status: true,
    } as const;
    const [products, purchases] = await Promise.all([
      eligible
        ? prisma.b2BInsightProduct.findMany({
            where: { status: "published" },
            select: publicInsightSelect,
            orderBy: { updatedAt: "desc" },
          })
        : [],
      eligible
        ? prisma.b2BPurchase.findMany({
            where: { workspaceId: membership.workspace.id },
            select: {
              id: true,
              insightProductId: true,
              accessExpiresAt: true,
              insightProduct: { select: publicInsightSelect },
              payment: { select: { orderCode: true, status: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : [],
    ]);
      return NextResponse.json({ ok: true, workspaceId: membership.workspace.id, eligible, canPurchase: eligible, products, purchases });
    }, workspaceSchemaPendingResponse);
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
