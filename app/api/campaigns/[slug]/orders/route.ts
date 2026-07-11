import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) return NextResponse.json({ error: "ابتدا وارد شو." }, { status: 401 });
  const { slug } = await params;
  const campaign = await prisma.campaign.findUnique({ where: { slug: decodeSlug(slug) }, select: { id: true, creatorId: true } });
  if (!campaign) return NextResponse.json({ error: "همراهی پیدا نشد." }, { status: 404 });
  if (campaign.creatorId !== userId) return NextResponse.json({ error: "اجازه مشاهده سفارش‌ها را نداری." }, { status: 403 });
  const orders = await prisma.campaignOrder.findMany({
    where: { campaignId: campaign.id, payment: { status: "success" } },
    orderBy: { createdAt: "desc" },
    include: { reward: { select: { title: true, kind: true, requiresShipping: true } }, payment: { select: { orderCode: true, status: true } } },
  });
  return NextResponse.json({ orders });
}
