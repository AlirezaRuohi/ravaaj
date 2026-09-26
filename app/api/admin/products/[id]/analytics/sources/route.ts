import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { parseAnalyticsRange } from "@/lib/product-analytics/reports";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "view.analytics.products") || !hasPermission(session, "products.view")) return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  if (!productAnalyticsAdminEnabled()) return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  const url = new URL(request.url);
  let range;
  try {
    range = parseAnalyticsRange(url.searchParams);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "INVALID_RANGE" }, { status: 400 });
  }
  const page = Math.max(1, Number(url.searchParams.get("page") || 1));
  const pageSize = Math.min(100, Math.max(10, Number(url.searchParams.get("pageSize") || 25)));
  const offset = (page - 1) * pageSize;
  const id = (await params).id;
  const rows = await prisma.$queryRaw<Array<{ acquisitionChannel: string | null; referrerHost: string | null; discoveryPlacement: string | null; sessions: bigint; views: bigint; outboundClicks: bigint }>>(Prisma.sql`
    SELECT "acquisitionChannel", "referrerHost", "discoveryPlacement",
      COUNT(DISTINCT "sessionId") FILTER (WHERE "eventType"='view_product')::bigint AS sessions,
      COUNT(*) FILTER (WHERE "eventType"='view_product')::bigint AS views,
      COUNT(*) FILTER (WHERE "eventType"='click_outbound_product')::bigint AS "outboundClicks"
    FROM "product_analytics_events"
    WHERE "productId"=${id} AND "occurredAt">=${range.from} AND "occurredAt"<${range.to} AND "qualityStatus"='accepted'
    GROUP BY "acquisitionChannel","referrerHost","discoveryPlacement"
    ORDER BY sessions DESC, views DESC
    LIMIT ${pageSize} OFFSET ${offset}
  `);
  return NextResponse.json({ items: rows.map((r) => ({ ...r, sessions: Number(r.sessions), views: Number(r.views), outboundClicks: Number(r.outboundClicks) })), page, pageSize });
}
