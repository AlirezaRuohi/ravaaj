import { NextResponse } from "next/server";
import { WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getWorkspaceMembership } from "@/lib/workspaces/service";
import { canManageWorkspaceContent } from "@/lib/workspaces/types";

export const dynamic = "force-dynamic";

function response(data: unknown, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store, max-age=0, must-revalidate" },
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return response({ message: "ابتدا وارد رواج شو." }, 401);

  const { id } = await params;
  const requestedLimit = Number(new URL(request.url).searchParams.get("limit") ?? 5);
  const limit = Number.isInteger(requestedLimit) ? Math.max(1, Math.min(50, requestedLimit)) : 5;
  const membership = await getWorkspaceMembership(userId, id);
  if (!membership || membership.status !== "active" || membership.workspace.status !== "active") {
    return response({ message: "دسترسی به این هویت را نداری." }, 403);
  }
  if (!canManageWorkspaceContent(membership.role)) {
    return response(
      { message: "سطح دسترسی تو اجازه مشاهده محتوای خصوصی این هویت را نمی‌دهد." },
      403,
    );
  }

  const legacyOwnerId =
    membership.workspace.type === WorkspaceType.personal
      ? membership.workspace.createdByUserId
      : null;

  const productWhere = legacyOwnerId
    ? { OR: [{ ownerWorkspaceId: id }, { ownerWorkspaceId: null, creatorId: legacyOwnerId }] }
    : { ownerWorkspaceId: id };
  const needWhere = legacyOwnerId
    ? { OR: [{ ownerWorkspaceId: id }, { ownerWorkspaceId: null, authorUserId: legacyOwnerId }] }
    : { ownerWorkspaceId: id };
  const campaignWhere = legacyOwnerId
    ? { OR: [{ ownerWorkspaceId: id }, { ownerWorkspaceId: null, creatorId: legacyOwnerId }] }
    : { ownerWorkspaceId: id };

  const [
    productCount,
    products,
    needCount,
    needs,
    campaignCount,
    campaigns,
  ] = await Promise.all([
    prisma.product.count({ where: productWhere }),
    prisma.product.findMany({
      where: productWhere,
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, slug: true, title: true, status: true },
    }),
    prisma.need.count({ where: needWhere }),
    prisma.need.findMany({
      where: needWhere,
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, slug: true, title: true, status: true },
    }),
    prisma.campaign.count({ where: campaignWhere }),
    prisma.campaign.findMany({
      where: campaignWhere,
      orderBy: { createdAt: "desc" },
      take: limit,
      select: { id: true, slug: true, title: true, status: true },
    }),
  ]);

  return response({
    products: { count: productCount, items: products },
    needs: { count: needCount, items: needs },
    campaigns: { count: campaignCount, items: campaigns },
  });
}
