import assert from "node:assert/strict";

const origin = new URL(process.argv[2] || "https://ravaaj.ir").origin;
const slugs = ["get-first-100-users", "validate-problem-before-mvp", "why-iranian-digital-products-go-unnoticed", "ai-era-product-success"];
let failures = 0;
async function check(label, fn) {
  try { await fn(); console.log("PASS", label); }
  catch (error) { failures++; console.error("FAIL", label, error.message); }
}
async function read(path, redirect = "follow") {
  const response = await fetch(origin + path, { redirect, signal: AbortSignal.timeout(30000), headers: { "User-Agent": "Ravaaj-SEO-Smoke/1.0" } });
  return { response, html: await response.text() };
}
for (const slug of slugs) {
  await check(slug, async () => {
    const { response, html } = await read("/blog/" + slug);
    assert.equal(response.status, 200);
    assert.ok(!/noindex/i.test(response.headers.get("x-robots-tag") || ""));
    const meta = html.match(/<meta\b[^>]*>/gi) || [];
    assert.ok(!meta.some(tag => /name=["'](?:robots|googlebot)["']/i.test(tag) && /noindex/i.test(tag)));
    assert.match(html, /BlogPosting/);
    assert.match(html, /BreadcrumbList/);
    assert.match(html, /ناشر: رواج/);
    const canonical = (html.match(/<link\b[^>]*>/gi) || []).find(tag => /rel=["']canonical["']/i.test(tag));
    assert.ok(canonical?.includes("/blog/" + slug), "canonical mismatch");
  });
}
await check("legacy redirect", async () => {
  const { response } = await read("/blog/find-first-100-users", "manual");
  assert.ok([301, 308].includes(response.status));
  assert.equal(new URL(response.headers.get("location"), origin).pathname, "/blog/get-first-100-users");
});
await check("launch public links", async () => {
  const { response, html } = await read("/launch");
  assert.equal(response.status, 200);
  const links = [...new Set([...html.matchAll(/href=["'](\/blog\/[^"'?#]+)["']/g)].map(match => match[1]))];
  for (const path of links) assert.equal((await read(path)).response.status, 200, path);
  assert.ok(!links.includes("/blog/find-first-100-users"));
});
process.exitCode = failures ? 1 : 0;
