import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const route = "/guide/tameshk-flow-vs-n8n";
const read = (path: string) => readFileSync(path, "utf8");
const page = read("app/guide/tameshk-flow-vs-n8n/page.tsx");

test("comparison has one canonical sitemap entry and links from both guides", () => {
  const sitemap = read("app/sitemap.ts");
  assert.equal(sitemap.split(route).length - 1, 1);
  for (const path of ["app/guide/page.tsx", "app/guide/discover-iranian-digital-tools/page.tsx"]) {
    assert.ok(read(path).includes(route), path);
  }
  assert.ok(page.includes('alternates: { canonical: URL }'));
  assert.ok(page.includes('getPublicSiteUrl()'));
});

test("comparison visibly distinguishes the evidence and exposes accessible table and sources", () => {
  for (const marker of ["<h1", "<table", "<caption", 'scope="col"', 'scope="row"', "n8n Cloud", "n8n Self-hosted", "طبق معرفی", "تأیید نشده", "https://docs.n8n.io/hosting/", "https://n8n.io/pricing/", 'aria-labelledby="sources"', 'aria-labelledby="faq"', '"/products/تمشک-فلو"']) {
    assert.ok(page.includes(marker), marker);
  }
  assert.ok(page.includes('serializeJsonLd(jsonLd)'));
  assert.ok(page.includes('"@type": "Article"'));
  assert.ok(page.includes('"@type": "BreadcrumbList"'));
  assert.ok(!page.includes('"@type": "AggregateRating"'));
});
