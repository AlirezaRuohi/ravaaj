import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getActiveWorkspaceForUser } from "@/lib/workspaces/context";
import { userCanManageOwnedEntity } from "@/lib/workspaces/service";
import { getProductAnalyticsSummary } from "@/lib/product-analytics/reports";
import { getProductAnalyticsCoverageSnapshot } from "@/lib/product-analytics/coverage";
import { localDateString, zonedMidnightToUtc } from "@/lib/product-analytics/time";
import {
  getMakerAnalyticsPlanAccess,
  makerAnalyticsComparisonAvailable,
  makerAnalyticsRangeForDays,
  resolveMakerAnalyticsDays,
  type MakerAnalyticsPlanAccess,
} from "@/lib/product-analytics/maker-access";

type SourceRow = {
  channel: string;
  sessions: bigint;
  views: bigint;
  outboundClicks: bigint;
};

export type MakerTrafficSource = {
  channel: string;
  sessions: number;
  views: number;
  outboundClicks: number;
  sessionShare: number | null;
};

async function sourceBreakdown(productId: string, from: Date, to: Date): Promise<MakerTrafficSource[]> {
  const rows = await prisma.$queryRaw<SourceRow[]>(Prisma.sql`
    WITH session_sources AS (
      SELECT DISTINCT ON (e."sessionId")
        e."sessionId",
        COALESCE(e."acquisitionChannel",'direct_or_unknown') AS channel
      FROM "product_analytics_events" e
      WHERE e."productId"=${productId}
        AND e."occurredAt">=${from}
        AND e."occurredAt"<${to}
        AND e."qualityStatus"='accepted'
        AND e."eventType"='view_product'
        AND e."sessionId" IS NOT NULL
      ORDER BY e."sessionId", e."occurredAt" ASC, e."id" ASC
    )
    SELECT
      s.channel,
      COUNT(DISTINCT s."sessionId")::bigint AS sessions,
      COUNT(e."id") FILTER (WHERE e."eventType"='view_product')::bigint AS views,
      COUNT(e."id") FILTER (WHERE e."eventType"='click_outbound_product')::bigint AS "outboundClicks"
    FROM session_sources s
    LEFT JOIN "product_analytics_events" e
      ON e."sessionId"=s."sessionId"
      AND e."productId"=${productId}
      AND e."occurredAt">=${from}
      AND e."occurredAt"<${to}
      AND e."qualityStatus"='accepted'
      AND e."eventType" IN ('view_product','click_outbound_product')
    GROUP BY s.channel
    ORDER BY sessions DESC, views DESC, s.channel ASC
    LIMIT 20
  `);

  const totalSessions = rows.reduce((sum, row) => sum + Number(row.sessions), 0);
  return rows.map((row) => {
    const sessions = Number(row.sessions);
    return {
      channel: row.channel,
      sessions,
      views: Number(row.views),
      outboundClicks: Number(row.outboundClicks),
      sessionShare: totalSessions ? sessions / totalSessions : null,
    };
  });
}

async function analyticsWorkspaceId(input: {
  userId: string;
  ownerWorkspaceId: string | null;
  legacyOwnerUserId: string | null;
}) {
  if (input.ownerWorkspaceId) return input.ownerWorkspaceId;
  if (input.legacyOwnerUserId === input.userId) {
    const membership = await getActiveWorkspaceForUser(input.userId);
    return membership.workspace.id;
  }
  return null;
}

export async function getMakerProductAnalytics(input: {
  userId: string;
  slug: string;
  requestedDays?: string | null;
  strictRange?: boolean;
  includeSources?: boolean;
  now?: Date;
}) {
  const product = await prisma.product.findUnique({
    where: { slug: input.slug },
    select: {
      id: true,
      slug: true,
      title: true,
      coverImage: true,
      status: true,
      creatorId: true,
      createdByUserId: true,
      ownerWorkspaceId: true,
    },
  });
  if (!product) return null;

  const canManage = product.createdByUserId === input.userId || await userCanManageOwnedEntity({
    userId: input.userId,
    ownerWorkspaceId: product.ownerWorkspaceId,
    legacyOwnerUserId: product.creatorId,
  });
  if (!canManage) return null;

  const workspaceId = await analyticsWorkspaceId({
    userId: input.userId,
    ownerWorkspaceId: product.ownerWorkspaceId,
    legacyOwnerUserId: product.creatorId,
  });
  const access = await getMakerAnalyticsPlanAccess(workspaceId);
  if (!access.basicAnalytics) return null;
  const days = resolveMakerAnalyticsDays({
    requested: input.requestedDays,
    maxDays: access.historyDays,
    strict: input.strictRange,
  });
  const range = makerAnalyticsRangeForDays(days.effective, input.now);
  const comparisonAvailable = makerAnalyticsComparisonAvailable({
    selectedDays: days.effective,
    historyDays: access.historyDays,
  });
  const now = input.now ?? new Date();
  const todayDate = localDateString(now, range.timezone);
  const todayStart = zonedMidnightToUtc(todayDate, range.timezone);
  const todayRange = {
    from: todayStart,
    to: now,
    previousFrom: new Date(todayStart.getTime() - 86_400_000),
    previousTo: todayStart,
    timezone: range.timezone,
  };
  const [report, todayCount, todayCoverage] = await Promise.all([
    getProductAnalyticsSummary(product.id, range, { includeComparison: comparisonAvailable }),
    prisma.productAnalyticsEvent.count({
      where: {
        productId: product.id,
        eventType: "view_product",
        qualityStatus: "accepted",
        occurredAt: { gte: todayStart, lt: now },
      },
    }),
    getProductAnalyticsCoverageSnapshot(todayRange),
  ]);
  if (!report) return null;
  const today = {
    date: todayDate,
    views: todayCoverage.eventCoverage === "no_data" ? null : todayCount,
    coverage: todayCoverage.eventCoverage,
  };

  const sources = input.includeSources && access.trafficSources
    ? await sourceBreakdown(product.id, range.from, range.to)
    : [];

  return {
    product,
    access,
    days,
    range,
    report,
    today,
    comparisonAvailable,
    sources,
  };
}

export function canExportMakerAnalytics(access: MakerAnalyticsPlanAccess) {
  return access.dataExport && access.advancedAnalytics;
}
