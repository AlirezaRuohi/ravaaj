import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { parseAnalyticsRange } from "@/lib/product-analytics/reports";
import { getProductAnalyticsCoverageSnapshot } from "@/lib/product-analytics/coverage";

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
  if (!hasPermission(session, "view.audience.products") || !hasPermission(session, "products.view")) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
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
  const product = await prisma.product.findUnique({ where: { id }, select: { id: true, slug: true } });
  if (!product) return NextResponse.json({ error: "PRODUCT_NOT_FOUND" }, { status: 404 });
  const search = (url.searchParams.get("search") || "").trim().slice(0, 120);
  const searchLike = "%" + search + "%";
  const sort = url.searchParams.get("sort") === "oldest" ? "oldest" : "newest";
  const orderDirection = Prisma.raw(sort === "oldest" ? "ASC" : "DESC");
  const fromRaw = url.searchParams.get("from");
  const toRaw = url.searchParams.get("to");
  const from = fromRaw ? new Date(fromRaw) : null;
  const to = toRaw ? new Date(toRaw.length === 10 ? new Date(toRaw + "T00:00:00Z").getTime() + 86400000 : toRaw) : null;
  if ((from && Number.isNaN(from.getTime())) || (to && Number.isNaN(to.getTime())) ||
      (from && to && from.getTime() >= to.getTime())) {
    return NextResponse.json({ error: "INVALID_DATE_RANGE" }, { status: 400 });
  }

  if (state === "active") {
    const sourceRows = Prisma.sql`
      SELECT ei."id", ei."type"::text AS "type", NULL::text AS "reactionType",
        ei."createdAt" AS "occurredAt", 'active'::text AS "transition",
        NULL::text AS "acquisitionChannel", NULL::text AS "discoveryPlacement",
        u."id" AS "userId", u."name" AS "userName", u."username"
      FROM "entity_interactions" ei
      INNER JOIN "users" u ON u."id" = ei."userId"
      WHERE ei."entityType" = 'product'
        AND (ei."productId" = ${id} OR (ei."productId" IS NULL AND ei."slug" = ${product.slug}))
        AND (${type} = '' OR ei."type" = ${type})
        AND (${reactionType} = '')
        AND (${search} = '' OR u."name" ILIKE ${searchLike} OR u."username" ILIKE ${searchLike} OR u."id" ILIKE ${searchLike})
        AND (${from}::timestamp IS NULL OR ei."createdAt" >= ${from}::timestamp)
        AND (${to}::timestamp IS NULL OR ei."createdAt" < ${to}::timestamp)
      UNION ALL
      SELECT r."id", 'reaction'::text AS "type", r."reactionType",
        r."createdAt" AS "occurredAt", 'active'::text AS "transition",
        NULL::text AS "acquisitionChannel", NULL::text AS "discoveryPlacement",
        u."id" AS "userId", u."name" AS "userName", u."username"
      FROM "reactions" r
      INNER JOIN "users" u ON u."id" = r."userId"
      WHERE r."productId" = ${id}
        AND (${type} = '' OR ${type} = 'reaction')
        AND (${reactionType} = '' OR r."reactionType" = ${reactionType})
        AND (${search} = '' OR u."name" ILIKE ${searchLike} OR u."username" ILIKE ${searchLike} OR u."id" ILIKE ${searchLike})
        AND (${from}::timestamp IS NULL OR r."createdAt" >= ${from}::timestamp)
        AND (${to}::timestamp IS NULL OR r."createdAt" < ${to}::timestamp)
    `;
    const [items, summary] = await Promise.all([
      prisma.$queryRaw<ActiveAudienceRow[]>(Prisma.sql`
        WITH audience_rows AS (${sourceRows})
        SELECT *, COUNT(*) OVER()::bigint AS "total"
        FROM audience_rows ORDER BY "occurredAt" ${orderDirection}, "id" ${orderDirection}
        LIMIT ${pageSize} OFFSET ${skip}
      `),
      prisma.$queryRaw<Array<{ total: bigint; uniqueUsers: bigint }>>(Prisma.sql`
        WITH audience_rows AS (${sourceRows})
        SELECT COUNT(*)::bigint AS "total", COUNT(DISTINCT "userId")::bigint AS "uniqueUsers"
        FROM audience_rows
      `),
    ]);
    return NextResponse.json({
      items: items.map((item) => ({
        id: item.id, type: item.type, reactionType: item.reactionType,
        occurredAt: item.occurredAt, transition: item.transition,
        acquisitionChannel: item.acquisitionChannel, discoveryPlacement: item.discoveryPlacement,
        user: { id: item.userId, name: item.userName, username: item.username },
      })),
      total: Number(summary[0]?.total ?? BigInt(0)),
      uniqueUsers: Number(summary[0]?.uniqueUsers ?? BigInt(0)),
      page, pageSize, state, sort, type: type || "all",
      reactionType: reactionType || null, search, from: fromRaw, to: toRaw,
      coverageNote: "Legacy-only aggregate counts do not imply identifiable users.",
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
  const historyWhere: Prisma.ProductInteractionEventWhereInput = {
    productId: id,
    interactionType: { in: historyTypes },
    transition: { not: "unchanged" },
    occurredAt: { gte: from ?? range.from, lt: to ?? range.to },
    ...(reactionType ? {
      interactionType: "reaction",
      metadata: { path: ["reactionType"], equals: reactionType },
    } : {}),
    ...(search ? { user: { is: { OR: [
      { id: { contains: search, mode: "insensitive" } },
      { name: { contains: search, mode: "insensitive" } },
      { username: { contains: search, mode: "insensitive" } },
    ] } } } : {}),
  };
  const [items, total, distinct] = await Promise.all([
    prisma.productInteractionEvent.findMany({
      where: historyWhere,
      orderBy: [{ occurredAt: sort === "oldest" ? "asc" : "desc" }, { id: sort === "oldest" ? "asc" : "desc" }],
      skip,
      take: pageSize,
      select: {
        id: true, interactionType: true, transition: true, occurredAt: true,
        acquisitionChannel: true, discoveryPlacement: true, metadata: true,
        user: { select: { id: true, name: true, username: true } },
      },
    }),
    prisma.productInteractionEvent.count({ where: historyWhere }),
    prisma.productInteractionEvent.groupBy({ by: ["userId"], where: historyWhere }),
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
    uniqueUsers: distinct.length,
    page,
    pageSize,
    state,
    sort,
    search,
    from: fromRaw,
    to: toRaw,
    type: type || "all",
    reactionType: null,
    coverage: coverageSnapshot.interactionCoverage,
  });
}
