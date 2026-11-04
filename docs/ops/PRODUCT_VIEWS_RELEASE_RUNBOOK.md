# Product views: phased release and reconciliation

## Metrics contract

- Lifetime: legacy `products.viewCount` plus accepted, deduplicated pageviews since cutover.
- Cutover: `product_analytics_view_cutovers` stores the historical baseline on the first accepted new view for each product. Never recalculate or wipe that baseline.
- Pageview: one accepted, public, non-internal `view_product` for each product + pageViewId.
- Unique visitors: distinct anonymousId in the selected time range, not a guarantee of unique human beings.
- Sessions: distinct sessionId in the selected time range.
- Maker's 30-day comparison: previous *complete* Tehran calendar days, separate from today's partial value.
- Rate limits reject abnormal bursts; weak bot/header signals are observed, not used alone to delete real human traffic.

## Release checklist

1. Prepare a verified database backup. Preserve existing `product_analytics_events`, `products.viewCount` and all historical counters.
2. Run CI migrations on isolated PostgreSQL; confirm `product_analytics_view_receipts` and `product_analytics_view_cutovers` are created and the partial lookup index is present.
3. Run `yarn ci:quality`, `yarn ci:integration`, `yarn ci:e2e`; ensure concurrent duplicate pageview integration test passes.
4. Wait for the specific Vercel Preview deployment to reach READY before any subsequent deploy.
5. After merge, wait for the single Production deployment to reach READY or ERROR. If ERROR: read its build logs before making changes and retry only after the identified issue is resolved.
6. Check collection health and maker/admin today metrics with an authorized test user, then run `yarn product-analytics:views:audit` against a read-only production database connection.
7. Check `/api/admin/products/analytics/health` and per-product analytics metadata under admin authorization. Compare total accepted events, view receipts and lifetime baseline. Investigate discrepancies; never fix them by guessing.
8. Audit weak bot signals before tightening filters. Confirm no false-positive loss of mobile and privacy-oriented browser views.
9. When rolling back app code, keep additive tables and cutover baselines intact. Confirm that the legacy tracker still counts views only when the new ingestion flag is disabled.

## Watchpoints

- A rate-limited request, blocked bot, duplicate receipt or creator's own page must not raise lifetimeCount.
- A new accepted pageview must not alter `products.updatedAt`.
- New events carry stable eventId/pageViewId on retry, with an adaptive offline queue.
- Do not treat an absent log entry as proof of a successful visit.
- Vercel Preview builds do not run production migration. Production Vercel release script runs migration after tests and before publishing.
