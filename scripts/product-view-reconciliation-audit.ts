import { prisma } from "@/lib/db/prisma";

type AuditRow = {
  slug: string;
  lifetimeCount: number;
  baselineCount: number;
  recordedViews: bigint;
  difference: bigint;
};

async function main() {
  const rows = await prisma.$queryRaw<AuditRow[]>`
    WITH accepted_new_views AS (
      SELECT receipt."productId", COUNT(*)::bigint AS "recordedViews"
      FROM "product_analytics_view_receipts" receipt
      JOIN "product_analytics_events" event
        ON event."eventId" = receipt."eventId"
        AND event."productId" = receipt."productId"
        AND event."eventType" = 'view_product'
        AND event."qualityStatus" = 'accepted'
      GROUP BY receipt."productId"
    )
    SELECT
      product."slug" AS "slug",
      product."viewCount" AS "lifetimeCount",
      cutover."baselineCount" AS "baselineCount",
      COALESCE(accepted."recordedViews", 0)::bigint AS "recordedViews",
      (
        product."viewCount"::bigint - cutover."baselineCount"::bigint
        - COALESCE(accepted."recordedViews", 0)
      )::bigint AS "difference"
    FROM "product_analytics_view_cutovers" cutover
    JOIN "products" product ON product."id" = cutover."productId"
    LEFT JOIN accepted_new_views accepted ON accepted."productId" = product."id"
    ORDER BY abs(
      product."viewCount"::bigint - cutover."baselineCount"::bigint
      - COALESCE(accepted."recordedViews", 0)
    ) DESC, product."slug" ASC
    LIMIT 100
  `;
  const mismatches = rows.filter((row) => row.difference !== BigInt(0));
  console.log(JSON.stringify({
    auditedCutovers: rows.length,
    mismatches: mismatches.length,
    sample: mismatches.slice(0, 20).map((row) => ({
      slug: row.slug,
      lifetime: row.lifetimeCount,
      baseline: row.baselineCount,
      acceptedSinceCutover: Number(row.recordedViews),
      difference: Number(row.difference),
    })),
    note: "Read-only audit. Historical events are never reallocated or rewritten.",
  }, null, 2));
  if (process.argv.includes("--strict") && mismatches.length) process.exitCode = 1;
}

main().catch((error) => {
  console.error("Product-view reconciliation audit failed:", error);
  process.exitCode = 1;
}).finally(() => prisma.$disconnect());
