import { PrismaClient } from "@prisma/client";
import { performance } from "node:perf_hooks";

const prisma = new PrismaClient();
const acknowledged = process.env.PRODUCT_ANALYTICS_SCALE_ENV === "isolated-staging";
const prefix = (process.env.PRODUCT_ANALYTICS_SCALE_PREFIX || "pa5").trim().replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 32);
const iterations = Math.min(50, Math.max(5, Number(process.env.PRODUCT_ANALYTICS_BENCHMARK_ITERATIONS) || 15));
const listBudgetMs = Math.max(100, Number(process.env.PRODUCT_ANALYTICS_LIST_P95_MS) || 500);
const detailBudgetMs = Math.max(100, Number(process.env.PRODUCT_ANALYTICS_DETAIL_P95_MS) || 1000);

if (!acknowledged) throw new Error("Set PRODUCT_ANALYTICS_SCALE_ENV=isolated-staging before benchmarking.");
if (process.env.VERCEL_ENV === "production") throw new Error("Benchmark refuses to run in Vercel Production.");
if (!prefix) throw new Error("PRODUCT_ANALYTICS_SCALE_PREFIX is empty.");

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0;
}

async function timed(label, budgetMs, query) {
  const samples = [];
  let lastRows = 0;
  for (let index = 0; index < iterations; index += 1) {
    const started = performance.now();
    const rows = await query();
    samples.push(performance.now() - started);
    lastRows = Array.isArray(rows) ? rows.length : 0;
  }
  const result = {
    label,
    iterations,
    firstRunMs: Math.round(samples[0] || 0),
    p50Ms: Math.round(percentile(samples, 0.5)),
    p95Ms: Math.round(percentile(samples, 0.95)),
    maxMs: Math.round(Math.max(...samples)),
    rows: lastRows,
    budgetMs,
  };
  result.pass = result.p95Ms <= budgetMs;
  return result;
}

async function explain(name, sql) {
  const rows = await prisma.$queryRawUnsafe(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${sql}`);
  return { name, plan: rows[0]?.["QUERY PLAN"] ?? rows };
}

const sampleProduct = `${prefix}-product-1`;
const listSql = `
  SELECT p."id", p."title",
    COUNT(e."id") FILTER (WHERE e."eventType"='view_product') AS views
  FROM "products" p
  LEFT JOIN "product_analytics_events" e
    ON e."productId"=p."id"
    AND e."qualityStatus"='accepted'
    AND e."occurredAt">=NOW()-INTERVAL '30 days'
    AND e."occurredAt"<NOW()
  WHERE p."id" LIKE '${prefix}-product-%'
  GROUP BY p."id"
  ORDER BY views DESC, p."id" ASC
  LIMIT 50 OFFSET 5000
`;

const detailSql = `
  SELECT date_trunc('day', "occurredAt") AS day,
    COUNT(*) FILTER (WHERE "eventType"='view_product') AS views,
    COUNT(*) FILTER (WHERE "eventType"='click_outbound_product') AS outbound
  FROM "product_analytics_events"
  WHERE "productId"='${sampleProduct}'
    AND "qualityStatus"='accepted'
    AND "occurredAt">=NOW()-INTERVAL '90 days'
    AND "occurredAt"<NOW()
  GROUP BY 1
  ORDER BY 1
`;

const sourcesSql = `
  SELECT COALESCE("acquisitionChannel",'direct_or_unknown') AS source,
    COUNT(DISTINCT "sessionId") AS sessions,
    COUNT(*) FILTER (WHERE "eventType"='view_product') AS views
  FROM "product_analytics_events"
  WHERE "productId"='${sampleProduct}'
    AND "qualityStatus"='accepted'
    AND "occurredAt">=NOW()-INTERVAL '30 days'
    AND "occurredAt"<NOW()
  GROUP BY 1
  ORDER BY sessions DESC
`;

const audienceSql = `
  SELECT "interactionType","transition","occurredAt"
  FROM "product_interaction_events"
  WHERE "productId"='${sampleProduct}'
    AND "occurredAt">=NOW()-INTERVAL '30 days'
  ORDER BY "occurredAt" DESC, "id" DESC
  LIMIT 50
`;

const counts = {
  products: await prisma.product.count({ where: { id: { startsWith: `${prefix}-product-` } } }),
  events: await prisma.productAnalyticsEvent.count({ where: { eventId: { startsWith: `${prefix}-event-` } } }),
  interactions: await prisma.productInteractionEvent.count({ where: { eventId: { startsWith: `${prefix}-interaction-` } } }),
};

const results = [];
results.push(await timed("deep-list-page", listBudgetMs, () => prisma.$queryRawUnsafe(listSql)));
results.push(await timed("90-day-detail", detailBudgetMs, () => prisma.$queryRawUnsafe(detailSql)));
results.push(await timed("sources", detailBudgetMs, () => prisma.$queryRawUnsafe(sourcesSql)));
results.push(await timed("audience", detailBudgetMs, () => prisma.$queryRawUnsafe(audienceSql)));

const plans = [];
plans.push(await explain("deep-list-page", listSql));
plans.push(await explain("90-day-detail", detailSql));
plans.push(await explain("sources", sourcesSql));
plans.push(await explain("audience", audienceSql));

const evidence = {
  generatedAt: new Date().toISOString(),
  environment: "isolated-staging",
  fixture: { prefix, ...counts },
  note: "firstRunMs is the first measured run; this script does not claim an operating-system cold cache because shared database cache cannot be safely flushed.",
  results,
  plans,
};
console.log(JSON.stringify(evidence, null, 2));

if (counts.products < 10_000 || counts.events < 1_000_000 || counts.interactions < 100_000) {
  console.error("Fixture does not meet the Phase 5 baseline: 10k products, 1m events, 100k interactions.");
  process.exitCode = 1;
} else if (results.some((item) => !item.pass)) {
  console.error("One or more benchmark p95 budgets were exceeded.");
  process.exitCode = 1;
}

await prisma.$disconnect();
