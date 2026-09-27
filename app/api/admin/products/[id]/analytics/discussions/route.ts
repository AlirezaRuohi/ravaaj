import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { productAnalyticsAdminEnabled } from "@/lib/product-analytics/flags";

export const dynamic = "force-dynamic";

type DiscussionRow = {
  id: string;
  userId: string | null;
  displayName: string;
  question: string;
  tag: string | null;
  moderationStatus: string;
  createdAt: Date;
  deletedAt: Date | null;
  likes: bigint;
};

function positiveInteger(raw: string | null, fallback: number) {
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const session = await getAdminSession();
  if (!session) return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  if (
    !hasPermission(session, "view.analytics.products")
    || !hasPermission(session, "products.view")
    || !hasPermission(session, "view.audience.products")
    || !hasPermission(session, "users.view")
  ) {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }
  if (!productAnalyticsAdminEnabled()) {
    return NextResponse.json({ error: "PRODUCT_ANALYTICS_ADMIN_DISABLED" }, { status: 503 });
  }

  const url = new URL(request.url);
  const requestedStatus = url.searchParams.get("status") || "";
  const status = ["published", "pending", "deleted"].includes(requestedStatus) ? requestedStatus : "";
  const page = positiveInteger(url.searchParams.get("page"), 1);
  const requestedPageSize = positiveInteger(url.searchParams.get("pageSize"), 20);
  const pageSize = Math.min(100, Math.max(10, requestedPageSize));
  const offset = (page - 1) * pageSize;
  const id = (await params).id;

  const statusClause =
    status === "published"
      ? Prisma.sql`AND d."deletedAt" IS NULL AND d."moderationStatus"='published'`
      : status === "pending"
        ? Prisma.sql`AND d."deletedAt" IS NULL AND d."moderationStatus"<>'published'`
        : status === "deleted"
          ? Prisma.sql`AND d."deletedAt" IS NOT NULL`
          : Prisma.empty;

  const [items, countRows] = await Promise.all([
    prisma.$queryRaw<DiscussionRow[]>(Prisma.sql`
      SELECT
        d."id",
        d."userId",
        COALESCE(u."name", u."username", d."userName", 'کاربر حذف‌شده') AS "displayName",
        d."question",
        d."tag",
        d."moderationStatus",
        d."createdAt",
        d."deletedAt",
        (
          SELECT COUNT(*)::bigint
          FROM "entity_interactions" ei
          WHERE ei."entityType"='discussion'
            AND ei."type"='like'
            AND ei."slug"=d."id"
        ) AS likes
      FROM "discussions" d
      LEFT JOIN "users" u ON u."id"=d."userId"
      WHERE d."productId"=${id}
      ${statusClause}
      ORDER BY d."createdAt" DESC, d."id" DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM "discussions" d
      WHERE d."productId"=${id}
      ${statusClause}
    `),
  ]);

  return NextResponse.json({
    items: items.map((item) => ({
      ...item,
      likes: Number(item.likes),
    })),
    total: Number(countRows[0]?.total ?? BigInt(0)),
    page,
    pageSize,
    status: status || "all",
  });
}
