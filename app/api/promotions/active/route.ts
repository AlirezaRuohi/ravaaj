import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = new Date();
  const orders = await prisma.promotionOrder.findMany({
    where: { status: "active", startAt: { lte: now }, endAt: { gt: now }, product: { status: { in: ["approved", "published"] } } },
    include: { package: { select: { key: true, title: true, placement: true } }, product: { select: { id: true, slug: true, title: true, tagline: true, coverImage: true, category: true, ownerWorkspace: { select: { displayName: true, slug: true } } } } },
    orderBy: [{ startAt: "desc" }],
    take: 8,
  });
  return NextResponse.json({ ok: true, items: orders.map((order) => ({ orderId: order.id, packageKey: order.package.key, placement: order.package.placement, product: order.product, sponsored: true })) }, { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=60" } });
}
