import { Prisma, PrismaClient } from "@prisma/client";

// Run on an explicitly configured staging/read-replica database first.
// No writes, no schema changes, no SQL parameters or user data in the report.
const prisma = new PrismaClient();
async function main() {
  if (!process.argv.includes("--read-only")) throw new Error("Usage: yarn tsx scripts/profile-public-reads.ts --read-only");
  const report = await prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
    await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '5s'");
    const [product] = await tx.$queryRaw<Array<{ id: string; slug: string }>>`SELECT id, slug FROM products WHERE status IN ('approved','published') ORDER BY "publishedAt" DESC NULLS LAST LIMIT 1`;
    const [need] = await tx.$queryRaw<Array<{ id: string; slug: string }>>`SELECT id, slug FROM needs WHERE status IN ('approved','published') AND "contentKind" = 'need' LIMIT 1`;
    const queries: Array<[string, Prisma.Sql]> = [];
    if (product) {
      queries.push(["product-interaction-counts", Prisma.sql`SELECT type, count(*) FROM entity_interactions WHERE "entityType" = 'product' AND slug = ${product.slug} GROUP BY type`]);
      queries.push(["product-discussion-page", Prisma.sql`SELECT id FROM discussions WHERE "productId" = ${product.id} AND "moderationStatus" = 'published' AND "deletedAt" IS NULL ORDER BY "createdAt" DESC, id DESC LIMIT 21`]);
    }
    if (need) queries.push(["need-signal-counts", Prisma.sql`SELECT type, count(*) FROM entity_interactions WHERE "entityType" = 'need' AND slug = ${need.slug} AND type IN ('support','follow','tester','willing_to_pay') GROUP BY type`]);
    queries.push(["public-product-ranking-interactions", Prisma.sql`SELECT i.slug, i.type, count(*) FROM entity_interactions i WHERE i."entityType" = 'product' AND i.slug IN (SELECT slug FROM products WHERE status IN ('approved','published')) GROUP BY i.slug,i.type`]);
    const results = [];
    for (const [name, query] of queries) {
      const rows = await tx.$queryRaw<Array<{ "QUERY PLAN": unknown }>>(Prisma.sql`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON, TIMING OFF) ${query}`);
      const raw = rows[0]?.["QUERY PLAN"];
      const plans = (typeof raw === "string" ? JSON.parse(raw) : raw) as Array<Record<string, unknown>>;
      const entry = plans?.[0];
      const nodes: Array<Record<string, unknown>> = [];
      function visit(node: Record<string, unknown> | undefined) {
        if (!node) return;
        nodes.push(Object.fromEntries(["Node Type","Relation Name","Index Name","Actual Rows","Actual Loops","Shared Hit Blocks","Shared Read Blocks"].filter(k => k in node).map(k => [k,node[k]])));
        if (Array.isArray(node.Plans)) for (const child of node.Plans) visit(child as Record<string, unknown>);
      }
      visit(entry?.Plan as Record<string, unknown> | undefined);
      results.push({ name, planningMs: entry?.["Planning Time"], executionMs: entry?.["Execution Time"], nodes });
    }
    return results;
  }, { timeout: 30000 });
  console.log(JSON.stringify({ capturedAt: new Date().toISOString(), report }, null, 2));
}
main().catch(() => { console.error("Read-only profile failed; check database connectivity, schema and query timeout."); process.exitCode = 1; }).finally(() => prisma.$disconnect());
