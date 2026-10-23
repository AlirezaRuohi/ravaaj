import { NextResponse } from "next/server";
import { ReviewStatus, WorkspaceType } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { assertRevenueFinanceRole, requestedRevenueWorkspaceId, resolveRevenueWorkspaceMembership } from "@/lib/revenue/revenue-center";
import { WorkspaceError } from "@/lib/workspaces/errors";

export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  try {
    const membership = await resolveRevenueWorkspaceMembership(userId, requestedRevenueWorkspaceId(request));
    assertRevenueFinanceRole(membership.role);
    const products = await prisma.product.findMany({
      where: {
        OR: [
          { ownerWorkspaceId: membership.workspace.id },
          ...(membership.workspace.type === WorkspaceType.personal ? [{ ownerWorkspaceId: null, creatorId: userId }] : []),
        ],
        status: { in: [ReviewStatus.approved, ReviewStatus.published] },
      },
      select: { id: true, title: true, slug: true },
      orderBy: { createdAt: "desc" },
      take: 250,
    });
    return NextResponse.json({ ok: true, workspaceId: membership.workspace.id, products }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof WorkspaceError) return NextResponse.json({ ok: false, message: error.message }, { status: error.httpStatus });
    return NextResponse.json({ ok: false, message: "فهرست محصولات دریافت نشد." }, { status: 503 });
  }
}
