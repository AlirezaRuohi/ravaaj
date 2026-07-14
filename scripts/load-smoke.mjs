const baseUrl = (process.env.LOAD_SMOKE_BASE_URL || "").trim().replace(/\/$/, "");
if (!baseUrl) {
  console.error("LOAD_SMOKE_BASE_URL is required.");
  process.exit(1);
}
new URL(baseUrl);
if (process.env.ALLOW_LOAD_SMOKE !== "true") {
  console.error("Set ALLOW_LOAD_SMOKE=true to acknowledge this controlled load test.");
  process.exit(1);
}

const concurrency = Math.min(20, Math.max(1, Number(process.env.LOAD_SMOKE_CONCURRENCY) || 5));
const durationMs = Math.min(60_000, Math.max(5_000, Number(process.env.LOAD_SMOKE_DURATION_MS) || 15_000));
const timeoutMs = Math.min(20_000, Math.max(2_000, Number(process.env.LOAD_SMOKE_TIMEOUT_MS) || 8_000));
const maxP95 = Math.min(20_000, Math.max(250, Number(process.env.LOAD_SMOKE_MAX_P95_MS) || 3_000));
const endpoints = (process.env.LOAD_SMOKE_PATHS || "/api/health,/api/products?limit=12,/api/needs?limit=12,/api/hamrahi?limit=12")
  .split(",")
  .map((value) => value.trim())
  .filter((value) => value.startsWith("/")).slice(0, 10);
if (!endpoints.length) throw new Error("No valid LOAD_SMOKE_PATHS configured.");

const stopAt = Date.now() + durationMs;
const samples = [];
let cursor = 0;

async function worker() {
  while (Date.now() < stopAt) {
    const path = endpoints[cursor++ % endpoints.length];
    const startedAt = performance.now();
    try {
      const response = await fetch(`${baseUrl}${path}`, {
        headers: { Accept: path.startsWith("/api/") ? "application/json" : "text/html" },
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
      samples.push({ path, ok: response.status >= 200 && response.status < 400, status: response.status, ms: performance.now() - startedAt });
      await response.arrayBuffer();
    } catch (error) {
      samples.push({ path, ok: false, status: 0, ms: performance.now() - startedAt, error: error instanceof Error ? error.message : String(error) });
    }
  }
}

await Promise.all(Array.from({ length: concurrency }, () => worker()));
const sorted = samples.map((sample) => sample.ms).sort((a, b) => a - b);
const percentile = (p) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
const failed = samples.filter((sample) => !sample.ok);
const errorRate = samples.length ? failed.length / samples.length : 1;
const p50 = Math.round(percentile(0.5));
const p95 = Math.round(percentile(0.95));
const max = Math.round(sorted.at(-1) ?? 0);

console.log(JSON.stringify({ requests: samples.length, failed: failed.length, errorRate, concurrency, durationMs, p50, p95, max }, null, 2));
for (const path of endpoints) {
  const rows = samples.filter((sample) => sample.path === path);
  const failures = rows.filter((sample) => !sample.ok).length;
  console.log(`${path}: ${rows.length} requests, ${failures} failed`);
}
if (samples.length < concurrency) {
  console.error("Load smoke produced too few samples.");
  process.exit(1);
}
if (errorRate > 0.01 || p95 > maxP95) {
  console.error(`Load smoke failed: errorRate=${(errorRate * 100).toFixed(2)}%, p95=${p95}ms, threshold=${maxP95}ms.`);
  process.exit(1);
}
console.log("Controlled load smoke passed.");
