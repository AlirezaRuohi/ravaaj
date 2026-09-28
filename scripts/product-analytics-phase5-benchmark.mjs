import { PrismaClient } from "@prisma/client";
import { performance } from "node:perf_hooks";

const prisma = new PrismaClient();
const acknowledged = process.env.PRODUCT_ANALYTICS_SCALE_ENV === "isolated-staging";
const prefix = (process.env.PRODUCT_ANALYTICS_SCALE_PREFIX || "pa5")
  .trim()
  .replace(/[^a-zA-Z0-9_-]/g, "")
  .slice(0, 32);
const iterations = Math.min(
  50,
  Math.max(5, Number(process.env.PRODUCT_ANALYTICS_BENCHMARK_ITERATIONS) || 15),
);
const listBudgetMs = Math.max(
  100,
  Number(process.env.PRODUCT_ANALYTICS_LIST_P95_MS) || 500,
);
const detailBudgetMs = Math.max(
  100,
  Number(process.env.PRODUCT_ANALYTICS_DETAIL_P95_MS) || 1000,
);
const baseUrl = String(process.env.PRODUCT_ANALYTICS_BENCHMARK_BASE_URL || "")
  .trim()
  .replace(/\/$/, "");
const cookie = String(process.env.PRODUCT_ANALYTICS_BENCHMARK_COOKIE || "").trim();

if (!acknowledged) {
  throw new Error("Set PRODUCT_ANALYTICS_SCALE_ENV=isolated-staging before benchmarking.");
}
if (process.env.VERCEL_ENV === "production") {
  throw new Error("Benchmark refuses to run in Vercel Production.");
}
if (!prefix) throw new Error("PRODUCT_ANALYTICS_SCALE_PREFIX is empty.");
if (!baseUrl) {
  throw new Error(
    "PRODUCT_ANALYTICS_BENCHMARK_BASE_URL is required and must point to the isolated staging app.",
  );
}
const benchmarkHost = new URL(baseUrl).hostname.toLowerCase();
if (
  benchmarkHost === "rawag.ir" ||
  benchmarkHost === "www.rawag.ir" ||
  benchmarkHost === "mah.rawag.ir"
) {
  throw new Error("Benchmark refuses Rawag Production hosts.");
}
if (!cookie) {
  throw new Error(
    "PRODUCT_ANALYTICS_BENCHMARK_COOKIE is required for the staging admin API.",
  );
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] || 0;
}

async function apiGet(path) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: {
      cookie,
      accept: "application/json",
    },
    redirect: "manual",
  });
  const text = await response.text();
  let body = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { raw: text.slice(0, 500) };
  }
  if (!response.ok) {
    throw new Error(
      `Benchmark API ${path} failed with ${response.status}: ${JSON.stringify(body).slice(0, 800)}`,
    );
  }
  return body;
}

async function timed(label, budgetMs, query) {
  const samples = [];
  let responseShape = null;
  for (let index = 0; index < iterations; index += 1) {
    const started = performance.now();
    const value = await query();
    samples.push(performance.now() - started);
    if (index === iterations - 1) {
      responseShape = {
        itemCount: Array.isArray(value?.items) ? value.items.length : undefined,
        totalFiltered: value?.totalFiltered,
        seriesPoints: Array.isArray(value?.series) ? value.series.length : undefined,
        total: value?.total,
      };
    }
  }
  const result = {
    label,
    iterations,
    firstRunMs: Math.round(samples[0] || 0),
    p50Ms: Math.round(percentile(samples, 0.5)),
    p95Ms: Math.round(percentile(samples, 0.95)),
    maxMs: Math.round(Math.max(...samples)),
    responseShape,
    budgetMs,
  };
  result.pass = result.p95Ms <= budgetMs;
  return result;
}

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400000).toISOString();
}

const sampleProduct = await prisma.product.findUnique({
  where: { id: `${prefix}-product-1` },
  select: { id: true },
});
if (!sampleProduct) {
  throw new Error(`Scale fixture product ${prefix}-product-1 was not found.`);
}

const counts = {
  products: await prisma.product.count({
    where: { id: { startsWith: `${prefix}-product-` } },
  }),
  events: await prisma.productAnalyticsEvent.count({
    where: { eventId: { startsWith: `${prefix}-event-` } },
  }),
  interactions: await prisma.productInteractionEvent.count({
    where: { eventId: { startsWith: `${prefix}-interaction-` } },
  }),
};

if (
  counts.products < 10_000 ||
  counts.events < 1_000_000 ||
  counts.interactions < 100_000
) {
  throw new Error(
    `Fixture does not meet the Phase 5 baseline: ${JSON.stringify(counts)}`,
  );
}

const from30 = encodeURIComponent(isoDaysAgo(30));
const from90 = encodeURIComponent(isoDaysAgo(90));
const to = encodeURIComponent(new Date().toISOString());
const timezone = "Asia%2FTehran";
const id = encodeURIComponent(sampleProduct.id);

const endpoints = {
  deepList:
    `/api/admin/products/analytics?page=200&pageSize=50&sort=views&direction=desc&from=${from30}&to=${to}&timezone=${timezone}`,
  detail:
    `/api/admin/products/${id}/analytics?from=${from90}&to=${to}&timezone=${timezone}`,
  sources:
    `/api/admin/products/${id}/analytics/sources?from=${from30}&to=${to}&timezone=${timezone}&view=acquisition&dimension=channel&page=1&pageSize=50`,
  audience:
    `/api/admin/products/${id}/analytics/audience?from=${from30}&to=${to}&timezone=${timezone}&state=history&page=1&pageSize=50`,
};

const warmup = {};
for (const [name, path] of Object.entries(endpoints)) {
  const started = performance.now();
  await apiGet(path);
  warmup[name] = Math.round(performance.now() - started);
}

const results = [
  await timed("admin-api-deep-list-page", listBudgetMs, () =>
    apiGet(endpoints.deepList),
  ),
  await timed("admin-api-90-day-detail", detailBudgetMs, () =>
    apiGet(endpoints.detail),
  ),
  await timed("admin-api-sources", detailBudgetMs, () =>
    apiGet(endpoints.sources),
  ),
  await timed("admin-api-audience", detailBudgetMs, () =>
    apiGet(endpoints.audience),
  ),
];

const evidence = {
  generatedAt: new Date().toISOString(),
  environment: "isolated-staging",
  target: {
    origin: new URL(baseUrl).origin,
    productionHostRejected: true,
  },
  fixture: { prefix, ...counts },
  warmupMs: warmup,
  results,
  note:
    "Acceptance timings are full authenticated admin HTTP APIs, including Next.js route handling, permission checks, report queries, serialization and network overhead. Simplified SQL stand-ins are not used for acceptance.",
};

console.log(JSON.stringify(evidence, null, 2));

if (results.some((item) => !item.pass)) {
  console.error("One or more real admin API p95 budgets were exceeded.");
  process.exitCode = 1;
}

await prisma.$disconnect();
