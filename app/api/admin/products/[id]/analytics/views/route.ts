import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";
import { getProductAnalyticsMetadata } from "@/lib/product-analytics/reports";
import { coverageStateForRange } from "@/lib/product-analytics/coverage";
import { addCalendarDays, localDateString, zonedMidnightToUtc } from "@/lib/product-analytics/time";

export const dynamic = "force-dynamic";

type ViewsRow = {
  todayViews: bigint;
  last30Views: bigint;
  uniqueVisitors30: bigint;
  sessions30: bigint;
  observedSignals: bigint;
};

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "products.view") || !hasPermission(session, "view.analytics.products")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  if (!productAnalyticsAdminEnabled()) {
    return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  }

  try {
    const productId = (await params).id;
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, viewCount: true },
    });
    if (!product) return NextResponse.json({ error: "NOT_FOUND" }, { status: 404 });

    const now = new Date();
    const timezone = "Asia/Tehran" as const;
    const today = localDateString(now, timezone);
    const todayStart = zonedMidnightToUtc(today, timezone);
    const thirtyDaysStart = zonedMidnightToUtc(addCalendarDays(today, -30), timezone);
    const duration = now.getTime() - thirtyDaysStart.getTime();
    const range = {
      from: thirtyDaysStart,
      to: now,
      previousFrom: new Date(thirtyDaysStart.getTime() - duration),
      previousTo: thirtyDaysStart,
      timezone,
    };

    const [rows, analytics] = await Promise.all([
      prisma.$queryRaw<ViewsRow[]>(Prisma.sql`
        SELECT
          COUNT(*) FILTER (WHERE "occurredAt" >= ${todayStart})::bigint AS "todayViews",
          COUNT(*) FILTER (WHERE "occurredAt" < ${todayStart})::bigint AS "last30Views",
          COUNT(DISTINCT "anonymousId") FILTER (WHERE "occurredAt" < ${todayStart})::bigint AS "uniqueVisitors30",
          COUNT(DISTINCT "sessionId") FILTER (WHERE "occurredAt" < ${todayStart})::bigint AS "sessions30",
          COUNT(*) FILTER (WHERE jsonb_typeof("metadata"->'trafficSignals') = 'array')::bigint AS "observedSignals"
        FROM "product_analytics_events"
        WHERE "productId" = ${product.id}
          AND "eventType" = 'view_product'
          AND "qualityStatus" = 'accepted'
          AND "occurredAt" >= ${thirtyDaysStart}
          AND "occurredAt" < ${now}
      `),
      getProductAnalyticsMetadata(range, now),
    ]);

    const item = rows[0];
    const coverageInput = {
      dataStartAt: analytics.coverageStartAt,
      incidents: analytics.eventIncidents,
    };
    return NextResponse.json({
      summary: {
        lifetimeViews: product.viewCount,
        todayViews: Number(item?.todayViews ?? BigInt(0)),
        last30Views: Number(item?.last30Views ?? BigInt(0)),
        uniqueVisitors30: Number(item?.uniqueVisitors30 ?? BigInt(0)),
        sessions30: Number(item?.sessions30 ?? BigInt(0)),
        observedSignals: Number(item?.observedSignals ?? BigInt(0)),
      },
      metadata: {
        today,
        from: thirtyDaysStart.toISOString(),
        to: todayStart.toISOString(),
        snapshotAt: now.toISOString(),
        todayCoverage: coverageStateForRange({ ...coverageInput, from: todayStart, to: now }),
        last30Coverage: coverageStateForRange({ ...coverageInput, from: thirtyDaysStart, to: todayStart }),
        collectionHealth: analytics.metadata.collectionHealth,
        lastEventReceivedAt: analytics.metadata.lastEventReceivedAt,
      },
    }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[product-analytics:views] failed", error);
    return NextResponse.json({ error: "PRODUCT_ANALYTICS_VIEWS_FAILED" }, { status: 500 });
  }
}
