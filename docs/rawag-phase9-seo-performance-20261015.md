# Rawag Phase 9 — Digital product SEO and performance

Date: 2026-10-15. Scope: Phase 9 of Rawag's 11-phase remediation program. Parent branch: Phase 8 Preview, not Production.

## Source audit
- Live public pages were inspected on 2026-10-15. Search result for `www.rawag.ir/products` still mentioned and listed a physical product; home promoted a physical category; the FAQ claimed Rawag accepted physical products.
- Existing `/products` and `/products/[slug]` already have appropriate `CollectionPage` / `ItemList` and `Product` / `BreadcrumbList` JSON-LD respectively; do not fabricate offers, ratings, prices or reviews.
- Root SEO uses a sitemap dynamic source and disallows private paths. `/pricing` already explicitly sets `robots.index=false,follow=false`. Preserve this and don't block robots from reading its noindex.
- Existing home image is eager/high-priority but the resilient `<img>` did not generate responsive local `srcSet`.
- LCP and CLS have **not** been freshly measured using Lighthouse in this iteration; older historical values are not verification of current performance.

## Implementation in this batch
1. A fail-closed positive digital product allowlist with explicit physical/hardware/service exclusions. Applies consistently to raw SQL ranking, Prisma list/count fallback and sitemap. Preserves all historical, draft and test rows in the database; no deletion or migration.
2. Product detail metadata uses the same digital-indexability decision and a decoded slug. Previously published legacy nondigital URL stays accessible to its owner/existing links but has `noindex` and is omitted from sitemap. Nonexistent products have `noindex`; never claim a successful indexation just because metadata exists.
3. Public product type filters and home category cards advertise only digital categories, including education. Stale CMS physical category records are filtered at render time while preserving their stored data. FAQ and collection structured-data answers are consistent with digital-only positioning.
4. Responsive image `srcSet` generation is enabled for trusted local hero image paths while preserving the existing Vercel Blob handling; loading remains `eager`, `fetchPriority=high`, dimensions provided by the existing hero container, and responsive `sizes` is explicit. This is an optimization candidate, **not** a demonstrated LCP improvement.
5. Phase-specific static regression tests verify SQL/Prisma/sitemap/metadata parity, no physical advertisement, noindex pricing and high-priority local hero optimization.

## Acceptance gates
- Exact-SHA Vercel Preview: ESLint, TypeScript, unit/release and optimized Next.js Build must pass. If failing, inspect build logs and fix root cause; never claim success from a partial log.
- Query public staging: list/count/GET for digital, physical, unknown and null kind; test sitemap and metadata for publication and robots. Production database remains untouched.
- Actual browser crawl/indexability: verify URL status, canonical, robots, noindex, sitemap and Product JSON-LD for at least one authorized published digital product. Check private/404/removed product behavior.
- Performance: measure mobile LCP and desktop CLS on real deployed web pages with at least 3 comparable runs, verify hero request waterfall and responsive variants, identify the shift element and address remaining causes. Do not invent test results or claim Core Web Vitals targets achieved.
- Google Search Console: review product sitemap discovery, indexed/excluded counts, crawl errors and URL inspection. No access/result means **not verified**; no claims of Google indexation.
- Complete Phase 8 manual browser QA independently; this feature branch does not close the parent phase.
- Do not use GitHub Actions quota, do not turn on V2 sales, do not enable Zarinpal/Behpardakht, do not charge a provider, do not change `/pricing` index policy, do not delete test records.

## State
**Code and preview verification pending.** The phase as a whole cannot be marked complete until real staging SEO/crawler and Core Web Vitals/Google Search Console evidence is obtained. Do not advance to Phase 10 on source-only assertions.
