import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

const args = new Set(process.argv.slice(2));
const rawBatch = process.argv.find((arg) => arg.startsWith("--batch="))?.split("=")[1];
const batchSize = Math.max(50, Math.min(Number(rawBatch || 500) || 500, 5000));
const dryRun = args.has("--dry-run");
const allowOrphans = args.has("--allow-orphans");

type CountRow = { count: bigint };
type OrphanRow = { id: string; userId: string; slug: string; type: string };
type DuplicateRow = { userId: string; productId: string; type: string; count: bigint };

async function countPending() {
  const rows = await prisma.$queryRaw<CountRow[]>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count
    FROM "entity_interactions" ei
    JOIN "products" p ON p."slug" = ei."slug"
    WHERE ei."entityType" = 'product' AND ei."productId" IS NULL
  `);
  return rows[0] ? Number(rows[0].count) : 0;
}

async function countOrphans() {
  const rows = await prisma.$queryRaw<CountRow[]>(Prisma.sql`
    SELECT COUNT(*)::bigint AS count
    FROM "entity_interactions" ei
    LEFT JOIN "products" p ON p."slug" = ei."slug"
    WHERE ei."entityType" = 'product'
      AND ei."productId" IS NULL
      AND p."id" IS NULL
  `);
  return rows[0] ? Number(rows[0].count) : 0;
}

async function sampleOrphans() {
  return prisma.$queryRaw<OrphanRow[]>(Prisma.sql`
    SELECT ei."id", ei."userId", ei."slug", ei."type"
    FROM "entity_interactions" ei
    LEFT JOIN "products" p ON p."slug" = ei."slug"
    WHERE ei."entityType" = 'product'
      AND ei."productId" IS NULL
      AND p."id" IS NULL
    ORDER BY ei."id"
    LIMIT 25
  `);
}

async function duplicateStableKeys() {
  return prisma.$queryRaw<DuplicateRow[]>(Prisma.sql`
    SELECT "userId", "productId", "type", COUNT(*)::bigint AS count
    FROM "entity_interactions"
    WHERE "entityType" = 'product' AND "productId" IS NOT NULL
    GROUP BY "userId", "productId", "type"
    HAVING COUNT(*) > 1
    LIMIT 25
  `);
}

async function backfillBatch() {
  return prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    WITH batch AS (
      SELECT ei."id", p."id" AS "productId"
      FROM "entity_interactions" ei
      JOIN "products" p ON p."slug" = ei."slug"
      WHERE ei."entityType" = 'product'
        AND ei."productId" IS NULL
      ORDER BY ei."id"
      LIMIT ${batchSize}
    )
    UPDATE "entity_interactions" ei
    SET "productId" = batch."productId"
    FROM batch
    WHERE ei."id" = batch."id"
    RETURNING ei."id"
  `);
}

async function main() {
  const initialPending = await countPending();
  console.log(JSON.stringify({ phase: "scan", batchSize, dryRun, matchedPending: initialPending }));

  if (!dryRun) {
    let updated = 0;
    for (;;) {
      const rows = await backfillBatch();
      if (!rows.length) break;
      updated += rows.length;
      console.log(JSON.stringify({ phase: "backfill", updated, lastBatch: rows.length }));
    }
    console.log(JSON.stringify({ phase: "backfill_complete", updated }));
  }

  const [remainingMatched, orphanCount, orphans, duplicates] = await Promise.all([
    countPending(),
    countOrphans(),
    sampleOrphans(),
    duplicateStableKeys(),
  ]);

  console.log(
    JSON.stringify(
      {
        phase: "report",
        remainingMatched,
        orphanCount,
        orphanSample: orphans,
        duplicateStableKeyCount: duplicates.length,
        duplicateStableKeys: duplicates.map((row) => ({
          ...row,
          count: Number(row.count),
        })),
      },
      null,
      2,
    ),
  );

  if (remainingMatched > 0 && !dryRun) {
    throw new Error(`Product interaction backfill stopped with ${remainingMatched} resolvable rows remaining.`);
  }
  if (duplicates.length) {
    throw new Error("Duplicate active product interaction stable keys detected.");
  }
  if (orphanCount > 0 && !allowOrphans) {
    throw new Error(
      `Found ${orphanCount} unresolved legacy product interaction rows. Review the report and rerun with --allow-orphans only when the unresolved rows are explicitly accepted.`,
    );
  }
}

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
