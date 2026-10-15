const base = String(process.env.PHASE10_SMOKE_BASE_URL || "").trim().replace(/\/$/, "");
if (!base) {
  console.error("PHASE10_SMOKE_BASE_URL is required; not skipping the runtime smoke.");
  process.exit(1);
}
const target = new URL(base);
if (target.protocol !== "https:" && !(target.protocol === "http:" && ["127.0.0.1", "localhost"].includes(target.hostname))) {
  console.error("Phase 10 smoke requires HTTPS or local loopback.");
  process.exit(1);
}
if (target.pathname !== "/" || target.search || target.hash) {
  console.error("Phase 10 smoke base must be an origin, without paths or query.");
  process.exit(1);
}

const checks = [
  { path: "/api/me/revenue/plus-v2/subscriptions", status: 401, kind: "json" },
  { path: "/api/me/revenue/plus-v2/payment-methods", status: 401, kind: "json" },
  { path: "/api/me/revenue/plus-v2/quote?planKey=discover&termMonths=1", status: 401, kind: "json" },
  { path: "/api/me/data-export", status: 401, kind: "json" },
  { path: "/api/me/products/phase10-nonexistent/analytics/export", status: 401, kind: "json" },
  { path: "/api/admin/payment-gateways", status: 403, kind: "json" },
  { path: "/pricing", status: 200, kind: "html-noindex" },
  { path: "/robots.txt", status: 200, kind: "robots" },
  { path: "/sitemap.xml", status: 200, kind: "xml" },
  { path: "/api/products?page=1&pageSize=10&kind=physical", status: 200, kind: "products-empty" },
];

let failures = 0;
for (const check of checks) {
  const url = new URL(check.path, target);
  try {
    const response = await fetch(url, {
      redirect: "manual",
      headers: { Accept: "application/json, text/html, application/xml, text/plain" },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    const contentType = response.headers.get("content-type") ?? "";
    const body = await response.text();
    const typeOk = check.kind === "json" || check.kind === "products-empty"
      ? contentType.includes("application/json")
      : check.kind === "html-noindex" ? contentType.includes("text/html")
        : check.kind === "robots" ? contentType.includes("text/plain")
          : contentType.includes("xml");
    let contentOk = typeOk;
    if (typeOk && check.kind === "html-noindex") contentOk = /<meta[^>]+name=["']robots["'][^>]+content=["'][^"']*noindex/i.test(body);
    if (typeOk && check.kind === "robots") contentOk = /sitemap:/i.test(body);
    if (typeOk && check.kind === "xml") contentOk = /<urlset\b/i.test(body);
    if (typeOk && check.kind === "products-empty") {
      const payload = JSON.parse(body);
      contentOk = payload.pagination?.total === 0 && Array.isArray(payload.products) && payload.products.length === 0;
    }
    const ok = response.status === check.status && contentOk;
    console[ok ? "log" : "error"](`${ok ? "PASS" : "FAIL"} ${check.path}: HTTP ${response.status}, response contract ${contentOk ? "OK" : "invalid"}`);
    if (!ok) failures++;
  } catch (error) {
    console.error(`FAIL ${check.path}: ${error instanceof Error ? error.message : String(error)}`);
    failures++;
  }
}
if (failures) {
  console.error(`Phase 10 external runtime smoke FAILED: ${failures}/${checks.length} checks.`);
  process.exitCode = 1;
} else {
  console.log(`Phase 10 external runtime smoke passed: ${checks.length} checks.`);
}
