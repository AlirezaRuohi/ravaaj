import assert from "node:assert/strict";
import test from "node:test";
import { auditProductHtml } from "./product-crawl-check.mjs";

const canonical = "https://ravaaj.ir/products/%DA%A9%D9%88%DB%8C%DB%8C%D8%B2";
const valid = `<!DOCTYPE html><html lang="fa"><head>
<title>کوییز | رواج</title>
<meta name="description" content="معرفی دقیق محصول">
<meta name="robots" content="index, follow">
<link rel="canonical" href="${canonical}">
<meta property="og:url" content="${canonical}">
</head><body><main><h1>کوییز</h1><h2>درباره محصول</h2><p>جزئیات محصول</p>
<img src="/image.jpg" alt="نمای محصول">
<script type="application/ld+json">${JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Thing", "@id": canonical + "#entity", url: canonical, name: "کوییز" },
    { "@type": "ItemPage", url: canonical },
    { "@type": "BreadcrumbList", itemListElement: [] },
  ],
})}</script></main></body></html>`;

test("product details are crawlable in initial HTML without hydration", () => {
  const result = auditProductHtml({ html: valid, status: 200, expectedCanonical: canonical });
  assert.deepEqual(result.errors, []);
  assert.equal(result.h1[0], "کوییز");
  assert.equal(result.imageCount, 1);
});

test("preview deployment noindex header is reported but not confused with page noindex", () => {
  const preview = auditProductHtml({ html: valid, status: 200, expectedCanonical: canonical, preview: true, headers: { "x-robots-tag": "noindex" } });
  assert.equal(preview.ok, true);
  assert.match(preview.warnings.join(" "), /Preview-only/);
  const production = auditProductHtml({ html: valid, status: 200, expectedCanonical: canonical, headers: { "x-robots-tag": "noindex" } });
  assert.equal(production.ok, false);
});

test("canonical mismatches, missing schema, and noindex are failures", () => {
  const bad = valid.replace(canonical, "https://rawag.ir/products/legacy")
    .replace('content="index, follow"', 'content="noindex, nofollow"')
    .replace('type="application/ld+json"', 'type="application/json"');
  const result = auditProductHtml({ html: bad, status: 200, expectedCanonical: canonical });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((item) => item.includes("Canonical mismatch")));
  assert.ok(result.errors.some((item) => item.includes("meta noindex")));
  assert.ok(result.errors.some((item) => item.includes("Directory Thing JSON-LD")));
});

test("missing visible content, broken status, and inaccessible image text are detected", () => {
  const bad = valid.replace("<h1>کوییز</h1>", "").replace('alt="نمای محصول"', 'alt=""');
  const result = auditProductHtml({ html: bad, status: 404, expectedCanonical: canonical });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((item) => item.includes("HTTP status")));
  assert.ok(result.errors.some((item) => item.includes("H1")));
  assert.ok(result.errors.some((item) => item.includes("alt")));
});

test("legacy Product schema is rejected even when valid directory schema is present", () => {
  const bad = valid.replace("</main>", '<script type="application/ld+json">{"@type":"ItemList","itemListElement":[{"item":{"@type":"Product"}}]}</script><article itemscope itemtype="https://schema.org/Product"></article></main>');
  const result = auditProductHtml({ html: bad, status: 200, expectedCanonical: canonical });
  assert.ok(result.errors.some((item) => item.includes("unsupported Product JSON-LD")));
  assert.ok(result.errors.some((item) => item.includes("Product microdata")));
});
