import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import {
  getProductAnalyticsMetadata,
  parseAnalyticsRange,
} from "@/lib/product-analytics/reports";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

type SourceDimension = "channel" | "referrer" | "source" | "medium" | "campaign" | "placement";

type SourceRow = {
  key: string;
  sessions: bigint;
  views: bigint;
  outboundClicks: bigint;
  interactionSessions: bigint;
  interactionActions: bigint;
  totalRows: bigint;
  totalSessions: bigint;
};

function positiveInteger(raw: string | null, fallback: number) {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

function dimensionExpression(dimension: SourceDimension) {
  if (dimension === "referrer") return Prisma.sql`COALESCE(e."referrerHost",'direct_or_unknown')`;
  if (dimension === "source") return Prisma.sql`COALESCE(e."utmSource",'unknown')`;
  if (dimension === "medium") return Prisma.sql`COALESCE(e."utmMedium",'unknown')`;
  if (dimension === "campaign") return Prisma.sql`COALESCE(e."utmCampaign",'unknown')`;
  if (dimension === "placement") return Prisma.sql`COALESCE(e."discoveryPlacement",'unknown')`;
  return Prisma.sql`COALESCE(e."acquisitionChannel",'direct_or_unknown')`;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "view.analytics.products") || !hasPermission(session, "products.view")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  if (!productAnalyticsAdminEnabled()) {
    return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  }

  const url = new URL(request.url);
  let range;
  try {
    range = parseAnalyticsRange(url.searchParams);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "INVALID_RANGE" }, { status: 400 });
  }

  const reportMeta = await getProductAnalyticsMetadata(range);

  const view = url.searchParams.get("view") === "discovery" ? "discovery" : "acquisition";
  const requestedDimension = url.searchParams.get("dimension") || "";
  const acquisitionDimensions = new Set(["channel", "referrer", "source", "medium", "campaign"]);
  const dimension: SourceDimension =
    view === "discovery"
      ? "placement"
      : acquisitionDimensions.has(requestedDimension)
        ? requestedDimension as SourceDimension
        : "channel";

  const page = positiveInteger(url.searchParams.get("page"), 1);
  const requestedPageSize = positiveInteger(url.searchParams.get("pageSize"), 25);
  const pageSize = Math.min(100, Math.max(10, requestedPageSize));
  const offset = (page - 1) * pageSize;
  const id = (await params).id;
  const keyExpression = dimensionExpression(dimension);

  const rows = await prisma.$queryRaw<SourceRow[]>(Prisma.sql`
    WITH session_sources AS (
      SELECT DISTINCT ON (e."sessionId")
        e."sessionId",
        ${keyExpression} AS "sourceKey"
      FROM "product_analytics_events" e
      WHERE e."productId"=${id}
        AND e."occurredAt">=${range.from}
        AND e."occurredAt"<${range.to}
        AND e."qualityStatus"='accepted'
        AND e."eventType"='view_product'
        AND e."sessionId" IS NOT NULL
      ORDER BY e."sessionId", e."occurredAt" ASC, e."id" ASC
    ), view_counts AS (
      SELECT s."sourceKey", COUNT(*)::bigint AS views
      FROM "product_analytics_events" e
      INNER JOIN session_sources s ON s."sessionId"=e."sessionId"
      WHERE e."productId"=${id}
        AND e."occurredAt">=${range.from}
        AND e."occurredAt"<${range.to}
        AND e."qualityStatus"='accepted'
        AND e."eventType"='view_product'
      GROUP BY s."sourceKey"
    ), outbound_counts AS (
      SELECT s."sourceKey", COUNT(*)::bigint AS "outboundClicks"
      FROM "product_analytics_events" e
      INNER JOIN session_sources s ON s."sessionId"=e."sessionId"
      WHERE e."productId"=${id}
        AND e."occurredAt">=${range.from}
        AND e."occurredAt"<${range.to}
        AND e."qualityStatus"='accepted'
        AND e."eventType"='click_outbound_product'
      GROUP BY s."sourceKey"
    ), interaction_counts AS (
      SELECT
        s."sourceKey",
        COUNT(*) FILTER (WHERE ie."transition"<>'unchanged')::bigint AS "interactionActions",
        COUNT(DISTINCT ie."sessionId") FILTER (WHERE ie."transition"<>'unchanged')::bigint AS "interactionSessions"
      FROM "product_interaction_events" ie
      INNER JOIN session_sources s ON s."sessionId"=ie."sessionId"
      WHERE ie."productId"=${id}
        AND ie."occurredAt">=${range.from}
        AND ie."occurredAt"<${range.to}
      GROUP BY s."sourceKey"
    ), grouped AS (
      SELECT
        s."sourceKey" AS key,
        COUNT(*)::bigint AS sessions,
        COALESCE(v.views,0)::bigint AS views,
        COALESCE(o."outboundClicks",0)::bigint AS "outboundClicks",
        COALESCE(i."interactionSessions",0)::bigint AS "interactionSessions",
        COALESCE(i."interactionActions",0)::bigint AS "interactionActions"
      FROM session_sources s
      LEFT JOIN view_counts v ON v."sourceKey"=s."sourceKey"
      LEFT JOIN outbound_counts o ON o."sourceKey"=s."sourceKey"
      LEFT JOIN interaction_counts i ON i."sourceKey"=s."sourceKey"
      GROUP BY s."sourceKey", v.views, o."outboundClicks", i."interactionSessions", i."interactionActions"
    )
    SELECT
      key,
      sessions,
      views,
      "outboundClicks",
      "interactionSessions",
      "interactionActions",
      COUNT(*) OVER()::bigint AS "totalRows",
      SUM(sessions) OVER()::bigint AS "totalSessions"
    FROM grouped
    ORDER BY sessions DESC, views DESC, key ASC
    LIMIT ${pageSize} OFFSET ${offset}
  `);

  const total = Number(rows[0]?.totalRows ?? BigInt(0));
  const totalSessions = Number(rows[0]?.totalSessions ?? BigInt(0));
  return NextResponse.json({
    items: rows.map((row) => {
      const sessions = Number(row.sessions);
      const interactionSessions = Number(row.interactionSessions);
      return {
        key: row.key,
        sessions,
        views: Number(row.views),
        outboundClicks: Number(row.outboundClicks),
        interactionSessions,
        interactionActions: Number(row.interactionActions),
        sessionShare: totalSessions ? sessions / totalSessions : null,
        conversionRate: sessions ? interactionSessions / sessions : null,
      };
    }),
    page,
    pageSize,
    total,
    totalSessions,
    view,
    dimension,
    metadata: {
      coverage: reportMeta.metadata.coverage,
      dataQuality: reportMeta.metadata.dataQuality,
      coverageIncidents: reportMeta.metadata.coverageIncidents.current,
    },
  });
}
