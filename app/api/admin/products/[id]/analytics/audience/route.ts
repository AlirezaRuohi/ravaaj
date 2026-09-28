import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { parseAnalyticsRange } from "@/lib/product-analytics/reports";
import { getProductAnalyticsCoverageSnapshot } from "@/lib/product-analytics/coverage";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

const INTERACTION_TYPES = ["save", "support", "follow", "vote", "reaction"] as const;
const REACTION_TYPES = ["interesting", "use", "want", "later", "more"] as const;

type ActiveAudienceRow = {
  id: string;
  type: string;
  reactionType: string | null;
  occurredAt: Date;
  transition: string;
  acquisitionChannel: string | null;
  discoveryPlacement: string | null;
  userId: string;
  userName: string | null;
  username: string | null;
  total: bigint;
};

function positiveInteger(raw: string | null, fallback: number) {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (!hasPermission(session, "view.audience.products") || !hasPermission(session, "users.view")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  if (!productAnalyticsAdminEnabled()) {
    return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  }

  const url = new URL(request.url);
  const state = url.searchParams.get("state") === "history" ? "history" : "active";
  const requestedType = url.searchParams.get("type") || "";
  const type = (INTERACTION_TYPES as readonly string[]).includes(requestedType) ? requestedType : "";
  const requestedReaction = url.searchParams.get("reactionType") || "";
  const reactionType = (REACTION_TYPES as readonly string[]).includes(requestedReaction) ? requestedReaction : "";
  const page = positiveInteger(url.searchParams.get("page"), 1);
  const requestedPageSize = positiveInteger(url.searchParams.get("pageSize"), 25);
  const pageSize = Math.min(100, Math.max(10, requestedPageSize));
  const skip = (page - 1) * pageSize;
  const id = (await params).id;

  if (state === "active") {
    const items = await prisma.$queryRaw<ActiveAudienceRow[]>(Prisma.sql`
      WITH active_rows AS (
        SELECT
          ei."id",
          ei."type"::text AS type,
          NULL::text AS "reactionType",
          ei."createdAt" AS "occurredAt",
          'active'::text AS transition,
          NULL::text AS "acquisitionChannel",
          NULL::text AS "discoveryPlacement",
          u."id" AS "userId",
          u."name" AS "userName",
          u."username"
        FROM "entity_interactions" ei
        INNER JOIN "users" u ON u."id"=ei."userId"
        WHERE ei."productId"=${id}
          AND ei."entityType"='product'
          AND (${type}='' OR ei."type"=${type})
        UNION ALL
        SELECT
          r."id",
          'reaction'::text AS type,
          r."reactionType",
          r."createdAt" AS "occurredAt",
          'active'::text AS transition,
          NULL::text AS "acquisitionChannel",
          NULL::text AS "discoveryPlacement",
          u."id" AS "userId",
          u."name" AS "userName",
          u."username"
        FROM "reactions" r
        INNER JOIN "users" u ON u."id"=r."userId"
        WHERE r."productId"=${id}
          AND (${type}='' OR ${type}='reaction')
          AND (${reactionType}='' OR r."reactionType"=${reactionType})
      )
      SELECT *, COUNT(*) OVER()::bigint AS total
      FROM active_rows
      ORDER BY "occurredAt" DESC, "id" DESC
      LIMIT ${pageSize} OFFSET ${skip}
    `);

    const total = Number(items[0]?.total ?? BigInt(0));
    return NextResponse.json({
      items: items.map((item) => ({
        id: item.id,
        type: item.type,
        reactionType: item.reactionType,
        occurredAt: item.occurredAt,
        transition: item.transition,
        acquisitionChannel: item.acquisitionChannel,
        discoveryPlacement: item.discoveryPlacement,
        user: {
          id: item.userId,
          name: item.userName,
          username: item.username,
        },
      })),
      total,
      page,
      pageSize,
      state,
      type: type || "all",
      reactionType: reactionType || null,
    });
  }

  let range;
  try {
    range = parseAnalyticsRange(url.searchParams);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "INVALID_RANGE" }, { status: 400 });
  }
  const coverageSnapshot = await getProductAnalyticsCoverageSnapshot(range);

  const historyTypes = type ? [type] : [...INTERACTION_TYPES];
  const [items, total] = await Promise.all([
    prisma.productInteractionEvent.findMany({
      where: {
        productId: id,
        interactionType: { in: historyTypes },
        transition: { not: "unchanged" },
        occurredAt: { gte: range.from, lt: range.to },
      },
      orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
      skip,
      take: pageSize,
      select: {
        id: true,
        interactionType: true,
        transition: true,
        occurredAt: true,
        acquisitionChannel: true,
        discoveryPlacement: true,
        metadata: true,
        user: { select: { id: true, name: true, username: true } },
      },
    }),
    prisma.productInteractionEvent.count({
      where: {
        productId: id,
        interactionType: { in: historyTypes },
        transition: { not: "unchanged" },
        occurredAt: { gte: range.from, lt: range.to },
      },
    }),
  ]);

  return NextResponse.json({
    items: items.map((item) => {
      const metadata =
        item.metadata && typeof item.metadata === "object" && !Array.isArray(item.metadata)
          ? item.metadata as Record<string, unknown>
          : {};
      return {
        id: item.id,
        type: item.interactionType,
        reactionType: item.interactionType === "reaction" && typeof metadata.reactionType === "string"
          ? metadata.reactionType
          : null,
        occurredAt: item.occurredAt,
        transition: item.transition,
        acquisitionChannel: item.acquisitionChannel,
        discoveryPlacement: item.discoveryPlacement,
        user: item.user,
      };
    }),
    total,
    page,
    pageSize,
    state,
    type: type || "all",
    reactionType: null,
    coverage: coverageSnapshot.interactionCoverage,
  });
}
