import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { isDatabaseSchemaDriftError } from "@/lib/db/schema-compat";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const now = new Date();
    const orders = await prisma.promotionOrder.findMany({
      where: {
        status: "active",
        startAt: { lte: now },
        endAt: { gt: now },
        product: { status: { in: ["approved", "published"] } },
      },
      include: {
        package: { select: { key: true, title: true, placement: true } },
        product: {
          select: {
            id: true,
            slug: true,
            title: true,
            tagline: true,
            coverImage: true,
            category: true,
            ownerWorkspace: { select: { displayName: true, slug: true } },
          },
        },
      },
      orderBy: [{ startAt: "desc" }],
      take: 8,
    });

    return NextResponse.json(
      {
        ok: true,
        items: orders.map((order) => ({
          orderId: order.id,
          packageKey: order.package.key,
          placement: order.package.placement,
          product: order.product,
          sponsored: true,
        })),
      },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch (error) {
    if (!isDatabaseSchemaDriftError(error)) throw error;

    // Promotions are an optional public enrichment. During a rolling schema
    // release, hiding sponsored cards is safer than turning the entire public
    // surface into a stream of P2021/P2022 500 responses.
    console.warn("Promotion runtime schema is pending; returning an empty optional feed", {
      error: error instanceof Error ? error.message : String(error),
    });
    return NextResponse.json(
      {
        ok: true,
        items: [],
        degraded: true,
        degradedReason: "DATABASE_MIGRATION_REQUIRED",
      },
      { headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=60" } },
    );
  }
}
