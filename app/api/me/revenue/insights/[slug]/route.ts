import { NextResponse } from "next/server";
import { PaymentStatus, WorkspaceType } from "@prisma/client";
import { getSessionUserId } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser, withWorkspaceSchemaFallback, workspaceSchemaPendingResponse } from "@/lib/workspaces/context";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ ok: false, message: "ابتدا وارد حساب شو." }, { status: 401 });
  const slug = (await params).slug.trim();
  return withWorkspaceSchemaFallback("me:revenue-insight", () => readInsightReport(userId, slug), workspaceSchemaPendingResponse);
}

async function readInsightReport(userId: string, slug: string) {
  const membership = await getActiveWorkspaceForUser(userId);
  if (membership.workspace.type !== WorkspaceType.organization) {
    return NextResponse.json({ ok: false, message: "بینش‌های تجاری فقط در Workspace کسب‌وکار قابل مشاهده‌اند." }, { status: 403 });
  }

  const product = await prisma.b2BInsightProduct.findUnique({ where: { slug } });
  if (!product || product.status !== "published") return NextResponse.json({ ok: false, message: "گزارش پیدا نشد." }, { status: 404 });

  const purchase = await prisma.b2BPurchase.findFirst({
    where: {
      workspaceId: membership.workspace.id,
      insightProductId: product.id,
      payment: { status: PaymentStatus.success },
      OR: [{ accessExpiresAt: null }, { accessExpiresAt: { gt: new Date() } }],
    },
    select: { id: true, createdAt: true, accessExpiresAt: true },
    orderBy: { createdAt: "desc" },
  });
  if (!purchase) return NextResponse.json({ ok: false, message: "این گزارش برای حساب فعال خریداری نشده است." }, { status: 403 });

  // The report product stores only aggregated/anonymized market data. Raw user
  // identities and individual NeedDemandSignal rows are intentionally excluded.
  return NextResponse.json({
    ok: true,
    report: { id: product.id, slug: product.slug, title: product.title, description: product.description, data: product.data, updatedAt: product.updatedAt },
    access: purchase,
  });
}
