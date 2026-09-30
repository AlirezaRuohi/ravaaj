const baseUrl = (process.env.SMOKE_BASE_URL || process.env.NEXT_PUBLIC_SITE_URL || "").trim().replace(/\/$/, "");
if (!baseUrl) {
  console.error("SMOKE_BASE_URL or NEXT_PUBLIC_SITE_URL is required.");
  process.exit(1);
}
new URL(baseUrl);

const timeoutMs = Math.min(30_000, Math.max(2_000, Number(process.env.SMOKE_TIMEOUT_MS) || 10_000));
const attempts = Math.min(5, Math.max(1, Number(process.env.SMOKE_RETRIES) || 3));
const healthSecret = (process.env.HEALTHCHECK_SECRET || process.env.CRON_SECRET || "").trim();

const checks = [
  { path: "/api/health", kind: "json", statuses: [200] },
  { path: "/", kind: "html", statuses: [200] },
  { path: "/products", kind: "html", statuses: [200] },
  { path: "/needs", kind: "html", statuses: [200] },
  { path: "/hamrahi", kind: "html", statuses: [200] },
  { path: "/api/products?limit=1", kind: "json", statuses: [200] },
  { path: "/api/needs?limit=1", kind: "json", statuses: [200] },
  { path: "/api/hamrahi?limit=1", kind: "json", statuses: [200] },
  { path: "/api/me/revenue/subscriptions", kind: "json", statuses: [401] },
  { path: "/api/me/revenue/entitlements", kind: "json", statuses: [401] },
  { path: "/api/admin/rawag-plus", kind: "json", statuses: [403] },
];
if (healthSecret) {
  checks.unshift({
    path: "/api/health/ready",
    kind: "json",
    statuses: [200],
    headers: { Authorization: `Bearer ${healthSecret}` },
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function execute(check) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const startedAt = performance.now();
    try {
      const response = await fetch(`${baseUrl}${check.path}`, {
        headers: { Accept: check.kind === "json" ? "application/json" : "text/html", ...(check.headers ?? {}) },
        redirect: "follow",
        cache: "no-store",
        signal: AbortSignal.timeout(timeoutMs),
      });
      const durationMs = Math.round(performance.now() - startedAt);
      const contentType = response.headers.get("content-type") || "";
      if (!check.statuses.includes(response.status)) throw new Error(`HTTP ${response.status}`);
      if (check.kind === "json") {
        if (!contentType.includes("application/json")) throw new Error(`expected JSON, got '${contentType}'`);
        await response.json();
      } else {
        if (!contentType.includes("text/html")) throw new Error(`expected HTML, got '${contentType}'`);
        const body = await response.text();
        if (!body.toLowerCase().includes("<!doctype html")) throw new Error("HTML document marker missing");
      }
      return { ok: true, path: check.path, status: response.status, durationMs };
    } catch (error) {
      lastError = error;
      if (attempt < attempts) await sleep(500 * attempt);
    }
  }
  return { ok: false, path: check.path, error: lastError instanceof Error ? lastError.message : String(lastError) };
}

const results = [];
for (const check of checks) results.push(await execute(check));
for (const result of results) {
  if (result.ok) console.log(`✓ ${result.path} · ${result.status} · ${result.durationMs}ms`);
  else console.error(`✖ ${result.path} · ${result.error}`);
}
const failed = results.filter((result) => !result.ok);
if (failed.length) {
  console.error(`Post-deploy smoke failed: ${failed.length}/${results.length} checks failed.`);
  process.exit(1);
}
console.log(`Post-deploy smoke passed: ${results.length} checks.`);
