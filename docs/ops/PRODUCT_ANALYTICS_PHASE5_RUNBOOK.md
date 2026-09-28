# Product Analytics Phase 5 Validation Runbook

This runbook is the release-evidence path for product analytics. It must be executed against an **isolated non-production PostgreSQL database** before analytics code is promoted to Production.

## Why Production is intentionally blocked

Product analytics includes an additive database migration and new public ingestion paths. A green Vercel Preview proves the application build, but it does not prove PostgreSQL migration/backfill behavior, real concurrency constraints, or the requested 10k/1m/100k scale target. Production enablement therefore remains blocked until the evidence below is recorded.

### Railway boundary

Railway may be used only as a temporary isolated Phase 5 test resource. Rawag Production, its runtime, cron jobs, and Production database connections must never depend on Railway. The Production build runs `scripts/assert-production-database-provider.mjs` before migration reconciliation and fails if `DATABASE_URL` or `DIRECT_URL` points at a Railway host. Test fixtures must contain synthetic data only; do not copy Production user/product/event data into Railway.


## 1. Isolated staging database

Provision an isolated PostgreSQL database. Never point the Phase 5 fixture scripts at Production.

Required acknowledgement:

```bash
export PRODUCT_ANALYTICS_SCALE_ENV=isolated-staging
export ALLOW_PRODUCT_ANALYTICS_SCALE_FIXTURE=true
export PRODUCT_ANALYTICS_SCALE_PREFIX=pa5
```

Set `DATABASE_URL` and `DIRECT_URL` to the isolated database.

## 2. Migration and compatibility

Start from a safe pre-analytics schema/data snapshot when available, then run:

```bash
yarn prisma migrate deploy
yarn prisma migrate status
RUN_DB_INTEGRATION_TESTS=1 yarn product-analytics:phase5:integration
```

Record migration output. The migration is additive. Rollback is code/flag rollback; do not drop newly collected analytics tables just to roll the application back.

## 3. Backfill evidence

First dry-run:

```bash
yarn product-analytics:backfill:check
```

Then, only after reviewing the dry-run:

```bash
yarn product-analytics:backfill
```

Record:
- matched rows before backfill;
- updated rows;
- remaining resolvable rows;
- orphan count and sample;
- duplicate stable keys.

Do not fabricate historical interaction events from active-state rows.

## 4. Scale fixture

The default fixture creates the acceptance baseline from the implementation guide:

- 10,000 products;
- 1,000,000 product analytics events;
- 100,000 product interaction history rows;
- skewed products/sessions/sources across 90–180 days.

```bash
yarn product-analytics:phase5:fixture
```

The command refuses Vercel Production and requires the explicit isolated-staging acknowledgement.

Cleanup:

```bash
yarn product-analytics:phase5:fixture --cleanup
```

## 5. Query plans and response budgets

Run:

```bash
yarn product-analytics:phase5:benchmark > phase5-product-analytics-benchmark.json
```

The benchmark records:
- fixture counts;
- authenticated real-admin-API warmup timings;
- repeated-run p50/p95/max for the actual HTTP endpoints;
- deep list page (page 200 at pageSize 50);
- 90-day product detail report;
- sources endpoint;
- audience-history endpoint.

The acceptance benchmark no longer uses simplified SQL stand-ins. Set `PRODUCT_ANALYTICS_BENCHMARK_BASE_URL` to the isolated staging app and `PRODUCT_ANALYTICS_BENCHMARK_COOKIE` to a staging admin session cookie. The script refuses `rawag.ir`, `www.rawag.ir`, and `mah.rawag.ir`.

Default budgets:
- list p95 <= 500ms;
- ordinary detail/source/audience query p95 <= 1000ms.

The first run is not labeled a true OS-level cold-cache result because this script does not flush shared PostgreSQL/OS cache.

## 6. Browser scenarios

The repository includes a guarded Playwright fixture at `/__e2e/product-analytics`; it returns 404 unless `PRODUCT_ANALYTICS_E2E_FIXTURE_ENABLED=true`. The Playwright web server enables it only for E2E and intercepts ingestion requests, so these browser-behavior checks do not need Production data.

Run the focused browser checks:

```bash
yarn playwright test tests/product-analytics/product-analytics-browser.spec.ts

The guarded suite currently covers the browser-facing parts of T01, T02, T04, T05, T08, T09, T10, T11, T12, T13 and T14. Database assertions still remain required for deduplication, aggregation, authorization, interaction concurrency and scale behavior.

The PostgreSQL integration suite also contains executable cases for duplicate event IDs, follow add/remove/add history, concurrent reaction uniqueness, stale command retry, stable product identity across slug changes, product-scoped discussion IDs, and deterministic daily aggregation. These are test definitions only until they are executed against the isolated PostgreSQL environment.
```

Then use the Preview application connected to the isolated database and verify the guide scenarios, especially:

- prefetch does not create a view;
- hidden tab does not create a valid view before visibility;
- duplicate eventId creates one stored event;
- network failure/retry does not duplicate the event;
- multiple views in one session preserve session/unique semantics;
- UTM acquisition and internal discovery remain independent;
- no UTM/no referrer stays direct_or_unknown;
- off-viewport cards do not create impressions;
- follow -> unfollow -> follow leaves two adds, one removal and one active row;
- stale request retry does not reverse newer state;
- concurrent commands retain one active row and valid history;
- ingestion interruption/aggregation lag is shown as health/coverage state, not a fabricated zero.

Record screenshots only as visual evidence; screenshots do not replace database assertions.

## 7. RTL/mobile and permissions

Check the admin list/detail on mobile, tablet and desktop in RTL.

Verify server responses for:
- super admin;
- admin;
- content admin without audience permission;
- analyst;
- ordinary user/product owner session.

Identified audience endpoints must require both `view.audience.products` and the existing user-view permission.

## 8. Preview smoke

Run the existing public compatibility smoke against the approved Preview:

```bash
SMOKE_BASE_URL=https://<preview-host> yarn postdeploy:smoke
```

Also verify product public pages, needs, hamrahi and ranking/navigation paths remain healthy.

## 9. Production rollout order

Only after sections 1–8 have evidence:

1. Take/verify a Production backup according to the main release runbook.
2. Keep `PRODUCT_ANALYTICS_INGESTION_ENABLED=false` and `PRODUCT_ANALYTICS_ADMIN_ENABLED=false` for the first Production code/migration release unless explicitly enabling a controlled rollout.
3. Deploy the approved commit. The current Vercel production build performs the reviewed migration sequence after build gates; do not separately run the same migration concurrently.
4. Run post-deploy smoke.
5. Enable ingestion first if desired; record the exact enablement time/dataStart boundary.
6. Validate accepted/rejected/duplicate/error ingestion stats and aggregation lag.
7. Enable admin reporting after the schema and fresh real events are confirmed.
8. If a problem occurs, disable the relevant flag and roll code back while preserving additive analytics data.

## Evidence checklist

Phase 5 is complete only when the repository/release record contains:
- PostgreSQL migration result;
- backfill/orphan report;
- database integration test result;
- browser scenario result;
- 10k/1m/100k fixture counts;
- EXPLAIN ANALYZE plans and p95 measurements;
- RTL/mobile check;
- RBAC matrix check;
- Preview/public compatibility smoke;
- feature-flag rollout state;
- rollback instructions and observed limitations.


## 10. Durable coverage incident operations

The additive migration `20260928150000_product_analytics_coverage_incidents` creates `product_analytics_coverage_incidents` and backfills explicit historical error/disabled episodes from durable ingestion stats.

The migration intentionally preserves time uncertainty:

- bucket-derived start: conservative five-minute lower bound in `startedAt`;
- latest possible observed start: `startUpperBoundAt`;
- recovery from an accepted signal: exact signal time when available;
- runtime flag boundary first observed by the app: `detected_at`, not invented historical time.

Current recovery closes an incident but does not delete it. Reports continue to mark the historical overlap incomplete.

For an externally observed outage/uncertainty that the database could not record itself:

```bash
export ALLOW_PRODUCT_ANALYTICS_COVERAGE_MAINTENANCE=true
export PRODUCT_ANALYTICS_COVERAGE_ENV=isolated-staging # or production-manual with change approval

yarn product-analytics:coverage:maintenance create \
  --reason=continuity_unknown \
  --source=external_monitor \
  --source-key=monitor-incident-20260928-001 \
  --started-at=2026-09-28T10:00:00Z \
  --precision=external_evidence \
  --certainty=medium \
  --evidence="monitor alert reference"
```

Close with real recovery evidence:

```bash
yarn product-analytics:coverage:maintenance close \
  --id=<incident-id> \
  --ended-at=2026-09-28T10:15:00Z \
  --precision=external_evidence \
  --evidence="recovery alert reference"
```

Only after missing analytics data is actually backfilled and verified may the incident stop invalidating coverage:

```bash
yarn product-analytics:coverage:maintenance backfilled \
  --id=<incident-id> \
  --evidence="backfill job/evidence reference"
```

This changes `affectsCoverage` to false while preserving the incident and resolution evidence. Never delete real incident history to make a report look complete.

## 11. Real API scale evidence

The fixture is intentionally skewed (hot/medium/long-tail products), includes share events and some `unchanged` receipts, and still enforces the minimum 10k/1m/100k counts.

The acceptance benchmark validates every HTTP response and rejects:
- empty deep-list/filtered-list responses;
- rows outside the fixture;
- wrong detail product;
- missing 90-day series;
- missing interaction/share summary;
- empty source/audience history;
- missing coverage metadata.

Run with an isolated staging app connected to the **same database** that contains the fixture:

```bash
export PRODUCT_ANALYTICS_SCALE_ENV=isolated-staging
export PRODUCT_ANALYTICS_BENCHMARK_BASE_URL=https://<isolated-staging-app>
export PRODUCT_ANALYTICS_BENCHMARK_COOKIE='<staging admin cookie>'
export PRODUCT_ANALYTICS_BENCHMARK_COMMIT=<commit-sha>
export PRODUCT_ANALYTICS_BENCHMARK_ITERATIONS=20
export PRODUCT_ANALYTICS_BENCHMARK_CONCURRENCY=4

yarn product-analytics:phase5:benchmark > phase5-product-analytics-benchmark.json
```

Evidence contains the commit, fixture counts, concurrency, warmup, response validation, p50/p95/max, and endpoint response shape. Do not report success if this command was not actually executed.

Optional `EXPLAIN ANALYZE` investigation may be recorded when a real endpoint misses its budget, but it is supplementary and must not replace the HTTP acceptance benchmark.

## 12. Rollback with coverage data

The coverage migration is additive. Application rollback must not drop:
- product analytics events;
- interaction history;
- ingestion stats;
- durable coverage incidents.

If a release regression occurs, disable the relevant feature flag and roll application code back. Preserve coverage incidents. If a migration has already been applied, older application code can ignore the additive table. A later forward fix can reuse the same incident evidence.
