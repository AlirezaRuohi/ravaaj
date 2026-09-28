import { PrismaClient } from "@prisma/client";
import { performance } from "node:perf_hooks";

const prisma = new PrismaClient();
const acknowledged = process.env.PRODUCT_ANALYTICS_SCALE_ENV === "isolated-staging";
const prefix = (process.env.PRODUCT_ANALYTICS_SCALE_PREFIX || "pa5")
  .trim()
  .replace(/[^a-zA-Z0-9_-]/g, "")
  .slice(0, 32);
const iterations = Math.min(
  100,
  Math.max(8, Number(process.env.PRODUCT_ANALYTICS_BENCHMARK_ITERATIONS) || 20),
);
const concurrency = Math.min(
  12,
  Math.max(1, Number(process.env.PRODUCT_ANALYTICS_BENCHMARK_CONCURRENCY) || 4),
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
  throw new Error(
    "Set PRODUCT_ANALYTICS_SCALE_ENV=isolated-staging before benchmarking.",
  );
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

function assertFixtureItems(value, label) {
  if (!Array.isArray(value?.items) || value.items.length === 0) {
    throw new Error(`${label} returned no fixture items.`);
  }
  if (
    !value.items.every(
      (item) => typeof item?.id === "string" && item.id.startsWith(`${prefix}-product-`),
    )
  ) {
    throw new Error(`${label} returned rows outside the fixture product set.`);
  }
}

const validators = {
  deepList(value) {
    assertFixtureItems(value, "deepList");
    if (Number(value.totalFiltered) < 10_000) {
      throw new Error("deepList totalFiltered does not prove the 10k product fixture.");
    }
  },
  filteredList(value) {
    assertFixtureItems(value, "filteredList");
    if (Number(value.totalFiltered) <= 0) {
      throw new Error("filteredList returned an invalid totalFiltered.");
    }
  },
  detail(value, sampleProductId) {
    if (value?.product?.id !== sampleProductId) {
      throw new Error("detail response is not for the fixture product.");
    }
    if (!Array.isArray(value?.series) || value.series.length < 80) {
      throw new Error("detail response does not contain the expected 90-day series.");
    }
    if (!value?.summary?.shares || !value?.summary?.interactions) {
      throw new Error("detail response is missing share/interaction reporting.");
    }
  },
  sources(value) {
    if (!Array.isArray(value?.items) || value.items.length === 0 || Number(value.total) <= 0) {
      throw new Error("sources returned no fixture attribution data.");
    }
    if (!value?.metadata?.coverage) {
      throw new Error("sources response is missing coverage metadata.");
    }
  },
  audience(value) {
    if (!Array.isArray(value?.items) || value.items.length === 0 || Number(value.total) <= 0) {
      throw new Error("audience returned no fixture interaction history.");
    }
    if (!value?.coverage) {
      throw new Error("audience response is missing interaction coverage.");
    }
  },
};

async function timed(label, budgetMs, path, validator) {
  const samples = [];
  let lastValue = null;
  for (let offset = 0; offset < iterations; offset += concurrency) {
    const size = Math.min(concurrency, iterations - offset);
    const batch = await Promise.all(
      Array.from({ length: size }, async () => {
        const started = performance.now();
        const value = await apiGet(path);
        validator(value);
        return { duration: performance.now() - started, value };
      }),
    );
    for (const item of batch) {
      samples.push(item.duration);
      lastValue = item.value;
    }
  }

  const result = {
    label,
    iterations,
    concurrency,
    firstMeasuredMs: Math.round(samples[0] || 0),
    p50Ms: Math.round(percentile(samples, 0.5)),
    p95Ms: Math.round(percentile(samples, 0.95)),
    maxMs: Math.round(Math.max(...samples)),
    responseShape: {
      itemCount: Array.isArray(lastValue?.items) ? lastValue.items.length : undefined,
      totalFiltered: lastValue?.totalFiltered,
      seriesPoints: Array.isArray(lastValue?.series) ? lastValue.series.length : undefined,
      total: lastValue?.total,
      productId: lastValue?.product?.id,
    },
    budgetMs,
  };
  result.pass = result.p95Ms <= budgetMs;
  return result;
}

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400000).toISOString();
}

const sampleProduct = await prisma.product.findFirst({
  where: { id: { startsWith: `${prefix}-product-` } },
  orderBy: { id: "asc" },
  select: { id: true },
});
if (!sampleProduct) {
  throw new Error("No scale fixture product was found.");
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

const from30Raw = isoDaysAgo(30);
const from90Raw = isoDaysAgo(90);
const publishedFrom = new Date(Date.now() - 90 * 86400000)
  .toISOString()
  .slice(0, 10);
const toRaw = new Date().toISOString();
const from30 = encodeURIComponent(from30Raw);
const from90 = encodeURIComponent(from90Raw);
const to = encodeURIComponent(toRaw);
const timezone = "Asia%2FTehran";
const id = encodeURIComponent(sampleProduct.id);
const fixtureQuery = encodeURIComponent("Phase 5 Product");

const endpoints = {
  deepList:
    `/api/admin/products/analytics?q=${fixtureQuery}&page=200&pageSize=50&sort=views&direction=desc&from=${from30}&to=${to}&timezone=${timezone}`,
  filteredList:
    `/api/admin/products/analytics?q=${fixtureQuery}&status=published&source=search&publishedFrom=${publishedFrom}&page=2&pageSize=50&sort=outbound&direction=desc&from=${from30}&to=${to}&timezone=${timezone}`,
  detail:
    `/api/admin/products/${id}/analytics?from=${from90}&to=${to}&timezone=${timezone}`,
  sources:
    `/api/admin/products/${id}/analytics/sources?from=${from30}&to=${to}&timezone=${timezone}&view=acquisition&dimension=channel&page=1&pageSize=50`,
  audience:
    `/api/admin/products/${id}/analytics/audience?from=${from30}&to=${to}&timezone=${timezone}&state=history&page=1&pageSize=50`,
};

const validation = {};
const warmupMs = {};
for (const [name, path] of Object.entries(endpoints)) {
  const started = performance.now();
  const value = await apiGet(path);
  if (name === "detail") validators.detail(value, sampleProduct.id);
  else validators[name](value);
  warmupMs[name] = Math.round(performance.now() - started);
  validation[name] = "passed";
}

const results = [
  await timed(
    "admin-api-deep-list-page",
    listBudgetMs,
    endpoints.deepList,
    validators.deepList,
  ),
  await timed(
    "admin-api-filtered-sorted-list",
    listBudgetMs,
    endpoints.filteredList,
    validators.filteredList,
  ),
  await timed(
    "admin-api-90-day-detail",
    detailBudgetMs,
    endpoints.detail,
    (value) => validators.detail(value, sampleProduct.id),
  ),
  await timed(
    "admin-api-sources",
    detailBudgetMs,
    endpoints.sources,
    validators.sources,
  ),
  await timed(
    "admin-api-audience",
    detailBudgetMs,
    endpoints.audience,
    validators.audience,
  ),
];

const evidence = {
  generatedAt: new Date().toISOString(),
  commit:
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    process.env.PRODUCT_ANALYTICS_BENCHMARK_COMMIT ||
    null,
  environment: "isolated-staging",
  target: {
    origin: new URL(baseUrl).origin,
    productionHostRejected: true,
  },
  fixture: { prefix, ...counts },
  conditions: {
    iterations,
    concurrency,
    warmupRequestsPerEndpoint: 1,
    rangeDays: { list: 30, detail: 90 },
  },
  warmupMs,
  validation,
  results,
  note:
    "Acceptance timings are full authenticated admin HTTP APIs, including Next.js route handling, RBAC, report queries, serialization and network overhead. Every timed response is validated against the same isolated fixture database; simplified SQL stand-ins are not used for acceptance.",
};

console.log(JSON.stringify(evidence, null, 2));

if (results.some((item) => !item.pass)) {
  console.error("One or more real admin API p95 budgets were exceeded.");
  process.exitCode = 1;
}

await prisma.$disconnect();
