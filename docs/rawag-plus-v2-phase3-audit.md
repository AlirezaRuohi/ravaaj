# Rawag Plus V2 — Phase 3 / Discover member experience

Date: 2026-10-12. Base: Phase 2 branch, **not** production `master`.
Status: feature-flagged source implementation pending database rehearsal and UI acceptance.

## Scope and identity

The roadmap separates `discover` as the **subscriber account** scope and `growth` as the **workspace** scope. A purchasing `peak` owner receives both; non-purchasing members of their team do not inherit Discover benefits. `growth` still includes ad-free and priority support for the purchaser per the catalog. All Phase 3 features are gated by `RAWAG_PLUS_V2_DISCOVER_ENABLED=true`, default OFF.

### Delivered components

- Product maker opt-in chat settings: before launch (a verified `metadata.launchAt` in the future), and optional free conversation after launch. Buyer permission requires an active Discover or Peak grant only before launch; maker may reply independently from the buyer's grant. Private inbox is restricted to the buyer and authorized maker workspace members. A unique thread per product/buyer and bounded/rate-limited messages protect against duplicate threads and flooding.
- Partner proposals submitted by authorized makers go into **pending**; they are invisible until an admin with `settings.manage` explicitly approves. Listings check published product, approved status, valid start/end times, and remaining capacity. Redemptions are one per user/offer, protected by an advisory lock and capacity conditional update. A redemption code or URL is only exposed after an authorized claim, never in the public listing.
- One **textual product-selection request per subscriber's billing month**, using `plusV2MonthlyQuotaWindow` and a unique DB constraint `(subscriptionId,windowStart)`. An annual payment does not frontload 12 requests. Admins may reply in the protected management page; requests remain visible after plan expiry.
- Personal notification preferences have explicit opt-in, up to 8 interest categories, optional min/max budget in tomans, and matching **only for published products with known compatible category/price**. A resumable daily background job shares Vercel Hobby's **existing** once-per-day maintenance cron. It sends **in-app** alerts only and checks the global in-app channel switch and current Discover/Peak entitlement. Dedupe keys prevent repeat alerts; no email, SMS, or push is implied.
- Ad-free handling hides the `SponsoredProductsSection` for entitled accounts using a server-derived, no-store policy check before requesting sponsored items. Editorial content, essential notices and transactional alerts remain visible. Other advertising surfaces must be audited separately before a site-wide ad-free guarantee.
- Priority support stamps newly created support tickets with `priorityTier=plus` while entitled; the admin review page includes a separate prioritized queue. This is queue order, **not a promised response-time SLA**.
- Member interface: `/me/revenue/plus-v2/discover`. Admin interface: `/admin/plus-v2/discover`. Public opted-in product messages appear on the product detail page.

## Security and release conditions
- Two additive Prisma migrations: Phase 3 tables and ticket-priority column, followed by a separate private-tables RLS hardening migration. No data removal. The seven new tables have RLS enabled and direct anon/authenticated grants revoked when those roles exist. Do **not** flip the flag before applying and verifying migrations on staging from an actual production snapshot.
- Cross-workspace checks must be tested with real mixed-membership accounts. Verify product owner transfers, live offer moderation, concurrent redemption and quota renewal boundaries on PostgreSQL with serializable retries.
- Check product launch-date metadata harmonization: unclear/invalid launch dates are intentionally **not** treated as prelaunch, so we do not disclose private conversations to the wrong audience.
- Historical support requests remain `normal`; priority is set only at creation based on eligibility, not retrospectively.
- Notification cursor is persisted in existing maintenance checkpoint JSON. Verify batch progression and notification delivery on staging, and avoid adding a second Hobby cron.
- Ensure all ad slots are inventoried before advertising **site-wide** ad removal. Current change covers the sponsored products module.
- Human-run product selection depends on staffing and reply operations; the mere creation of an API is not a promise of a particular fulfillment time.
- Scope is **not a production release**: no production DB migration, payment provider, paid price activation or production merge has happened.

### Suggested QA
1. Guest/Free, Discover, Growth, Peak-owner, Peak-member, expired, refunded cases.
2. Product with future launchAt before/after publication; maker toggles both stages; owner transfer; replies after subscriber expiry.
3. 2 concurrent selection requests, 2 concurrent redemptions at remaining capacity 1; refill across billing-month boundary and year prepayment.
4. Notification opt-in/out, unsubscribed, changed preferences, invalid price, global in-app off, user privacy.
5. Desktop/mobile/RTL/a11y and moderate-length Persian display strings.
6. Support priority queue actual ordering, admin authorization and audit record.

## Phase 3 follow-up hardening (2026-10-12)

- Discover budgets now validate to PostgreSQL/Prisma's signed Int range, rejecting values over 2,147,483,647 rather than returning a database error.
- Deadline-interrupted notification pages preserve the last processed subscriber cursor instead of resetting to the beginning.
- Fixed sponsored-products feed double JSON conversion and provided guest-safe ad-policy. Sponsor retrieval fails closed if the entitlement check fails.
- Regression assertions cover budget limits, cursor behavior, sponsored-feed contract and private-table RLS.
- Vercel Preview currently has no non-production DATABASE_URL for a Rawag staging test database; the connected Supabase project is unrelated. Do not use production or unrelated databases for Phase 3 testing.
- PostgreSQL concurrency tests, migration rehearsal, mobile/RTL acceptance and complete advertisement inventory remain release gates.
- GitHub Actions CI/quality reports immediate failure with no completed steps; a Vercel READY build is not a substitute for CI or DB integration tests.
