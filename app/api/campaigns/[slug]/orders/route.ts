import { NextResponse } from "next/server";
import { PaymentStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { FULFILLMENT_STATUSES } from "@/lib/campaign-finance";
import { decodeSlug } from "@/lib/slugify";
import { decodeDateIdCursor, descDateIdWhere, encodeDateIdCursor } from "@/lib/pagination/date-id-cursor";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";

export const dynamic = "force-dynamic";

function clampLimit(value: string | null) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.min(50, Math.max(5, Math.trunc(parsed))) : 15;
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const { slug } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { slug: decodeSlug(slug) },
    select: { id: true, creatorId: true, ownerWorkspaceId: true },
  });
  if (!campaign) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (!(await userCanManageOwnedEntity({ userId, ownerWorkspaceId: campaign.ownerWorkspaceId, legacyOwnerUserId: campaign.creatorId }))) return NextResponse.json({ error: "اجازه مشاهده سفارش‌ها را نداری." }, { status: 403 });

  const url = new URL(request.url);
  const limit = clampLimit(url.searchParams.get("limit"));
  const cursor = String(url.searchParams.get("cursor") ?? "").trim();
  const requestedStatus = String(url.searchParams.get("status") ?? "all").trim();
  const fulfillmentStatus = (FULFILLMENT_STATUSES as readonly string[]).includes(requestedStatus) ? requestedStatus : undefined;
  let dateCursor = decodeDateIdCursor(cursor);
  if (!dateCursor && cursor) {
    const legacy = await prisma.campaignOrder.findUnique({ where: { id: cursor }, select: { id: true, createdAt: true } });
    dateCursor = legacy;
  }
  const where: Prisma.CampaignOrderWhereInput = {
    campaignId: campaign.id,
    payment: { status: PaymentStatus.success },
    ...(fulfillmentStatus ? { fulfillmentStatus } : {}),
    ...(dateCursor ? descDateIdWhere(dateCursor) : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.campaignOrder.findMany({
      where,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      include: {
        reward: { select: { title: true, kind: true, requiresShipping: true, shippingCost: true, pickupInstructions: true, perUserLimit: true } },
        payment: { select: { orderCode: true, status: true } },
      },
    }),
    prisma.campaignOrder.count({ where }),
  ]);
  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const orders = pageRows.map((order) => ({
    ...order,
    reward: {
      title: order.rewardTitle ?? order.reward?.title ?? "همراهی بدون هدیه",
      kind: order.rewardKind ?? order.reward?.kind ?? "donation",
      requiresShipping: order.rewardRequiresShipping || Boolean(order.reward?.requiresShipping),
      shippingCost: order.rewardShippingCost ?? order.reward?.shippingCost ?? 0,
      pickupInstructions: order.rewardPickupInstructions ?? order.reward?.pickupInstructions ?? null,
      perUserLimit: order.rewardPerUserLimit ?? order.reward?.perUserLimit ?? null,
    },
  }));
  return NextResponse.json({
    orders,
    total,
    nextCursor: hasMore && pageRows.at(-1) ? encodeDateIdCursor(pageRows.at(-1)!) : null,
  });
}
