#!/usr/bin/env node
// Example: node scripts/audit-product-crawl.mjs --preview https://preview.vercel.app/products/my-slug
// In production, omit --preview so an HTTP X-Robots-Tag:noindex is a failure.
import { auditProductHtml } from "../lib/seo/product-crawl-check.mjs";

const args = process.argv.slice(2);
const preview = args.includes("--preview");
const urls = args.filter((arg) => !arg.startsWith("--"));
if (urls.length === 0) {
  console.error("Usage: node scripts/audit-product-crawl.mjs [--preview] <product-url> [product-url ...]");
  process.exitCode = 2;
} else {
  for (const url of urls) {
    try {
      const page = new URL(url);
      if (page.protocol !== "https:" || !page.pathname.startsWith("/products/")) {
        throw new Error("Provide a full HTTPS product detail URL.");
      }
      const expectedCanonical = `https://www.ravaaj.ir${page.pathname}`;
      const response = await fetch(page, { headers: { "user-agent": "RawagProductCrawlAudit/1.0", accept: "text/html" }, signal: AbortSignal.timeout(20_000) });
      const html = await response.text();
      const result = auditProductHtml({ html, status: response.status, headers: response.headers, expectedCanonical, preview });
      console.log(JSON.stringify({ url, ...result }, null, 2));
      if (!result.ok) process.exitCode = 1;
    } catch (error) {
      console.error(JSON.stringify({ url, error: String(error) }));
      process.exitCode = 1;
    }
  }
}
