# Remaining resource audit findings — round 3

Date: 2026-11-15. Baseline: master after PR #260 (`a56cf3c0deda3e0f3b9a57f2d9847db7f6492361`). Scope: source changes, local quality checks and a read-only database review. GitHub-only release; no deployment or hosting-platform inspection.

## Disposition of all ten remaining findings

| Finding | Implemented change | Result / boundary |
| --- | --- | --- |
| F02 — shared public discovery cache | Typed snapshots, 30-second list caches, current publication checks, write invalidation; personalized data remains request-local | Complete. A cache hit never grants visibility. Search and deep pages bypass shared list caching. API responses carrying viewer data remain private/no-store. |
| F04 — Maker materialization | Publication-transaction outbox, bulk event/delivery/job writes, 100-follower cursor pages, worker-lock atomicity and durable retry | Complete. Notification reads no longer rescan publication history. Existing worker/maintenance handles the durable queue; no new scheduler is required. |
| F06 — initial list requests | Shared Needs SSR/API loader and initial-data reuse on Needs/Hamrahi, including narrower mobile layouts | Complete. Failed SSR still retries on the client. Filter/page/search changes fetch their own results. |
| F07 — request deduplication | Canonical slug/viewer request memoization for product metadata/detail and need detail | Complete. Product metadata keeps its separate lean query; private detail never enters shared cache. |
| F08 — ranking reads | 15-second typed caches for product growth and product/need/campaign ranking with write invalidation | Complete. Scoring formulas remain unchanged; public ranking output rechecks publication eligibility. |
| F09 — bounded reads | Needs database keyset batches (100), 60-second independent schema-capability cache, server list filtering/paging, discussions 20 + replies 5 with cursors | Complete. Older discussions/replies remain reachable with “more” controls; direct links fetch a scoped target outside the first page. Total public discussion/reply counts remain independent of the loaded page. Full-catalogue ranking/solution derivation still scales with catalogue size; this change does not claim constant total work. |
| F11 — repeated deep health probes | One shared 30-second live dependency snapshot for public/admin status | Complete. Health has an independent tag so an interaction cannot evict probe results. Readiness protection and explicit daily sampling remain unchanged. |
| F14 — large clients / duplication | Removed duplicate need-detail implementation, mounted the reusable client with SSR data; dynamically import the dashboard date picker | Complete for identified duplication/dependency. No speculative rewrite of the remaining dashboard. |
| F15 — index review | Read-only table/index/statistics inspection and representative EXPLAIN ANALYZE SELECTs on the documented connected database | Complete review; retain existing indexes. No measured case for DDL at the current small catalogue size. Evidence: `resource-optimization-database-review-2026-11-15.json`. |
| F16 — retention / function hardening | Recorded retention policy and measured table sizes; capped public snapshots at 1 MiB, interaction input at 16 KiB, bounded fanout/discussion work | Complete review and identified hardening. Preserve append-only audit hashes; no database pruning or schema changes were performed. |

## Cache correctness

`lib/cache/codec.ts` preserves Dates, Maps, Sets, undefined and non-finite numeric values. Readers receive separate decoded snapshots. Failed loaders are not converted to empty cache entries. Oversized values and CLI contexts without a Next incremental cache use the original loader. API memoization uses AsyncLocalStorage; server-render memoization uses React's request scope. Canonical keys include the viewer where relevant.

Public discovery mutations expire the shared discovery tag with `expire: 0`. The relevant API write handlers include publication/review, interactions, discussion counts, workspace identity/team changes and lifecycle/maintenance transitions. The common handler wrapper also invalidates after server failures because a transaction may already have committed. A rejected 4xx does not evict data. Schema capabilities and dependency probes use independent tags.

A fresh, narrow database eligibility read rejects removed/private needs and inactive campaigns before cached cards or ranking rows are returned. Needs owner's unpublished data is loaded only after checking the active workspace membership and is merged outside shared cache. The list performs viewer-interaction enrichment only for the requested page. Its status filter remains the administrator's `publicNeedBadge`, without deriving a public badge from solution state.

Need detail also receives the viewer's tester state from the server, redirects removed needs to their existing removal page, and remounts its state by slug during navigation.

## Publication notifications

Outbox entries are inserted in the same transaction as eligible product/need/campaign publication and campaign updates. Admin-created content is assigned its owner's personal workspace. A worker reads at most 101 follower rows (100 + sentinel), honors follow time and current preferences, bulk inserts deduplicated events/deliveries/dispatch jobs, and commits its next cursor under the same worker lock. Pagination does not consume retry attempts. Future publications defer; withdrawn content is skipped. Only a skipped, empty completed outbox may resume after republishing. Legacy event keys preserve historical deduplication.

Read-triggered history scanning has been removed from the active path. This does not send a historical notification backfill at rollout. The reviewed database had zero estimated workspace-follower rows. The old materialization helper remains available for an explicitly scoped historical migration rather than running on every notification read.

## Database evidence and index decision

The repository's prior RLS audit identifies the connected `supabase-coffee-island` project. This review used only SELECT metadata and EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) SELECT. No migration, index change, data write, reset of statistics or environment-secret retrieval was performed.

Estimated catalogue sizes were 13 products, 4 needs, 2 campaigns, 34 interactions and 2 discussions. Representative product/need plans used existing `products_status_publishedAt_id_idx` and `needs_contentKind_status_updatedAt_idx`; observed single executions were 2.289 ms and 2.818 ms. A product interaction aggregation (28 matched rows) ran in 0.793 ms. These plans reported no shared disk reads or temporary spills. These are single bounded observations of representative clauses, not a benchmark of the complete production routes.

Cumulative pg_stat_statements showed 1,138,564 interaction-related calls (37,918.11 ms total), 34,481 maker-follower-related calls (2,995.43 ms), and 12,276 schema-capability calls (87,789.42 ms). Statistics reset time and observation duration were not established. These counts are neither a daily rate nor measured savings from this release. They support reducing repeated reads before adding indexes. Keep existing indexes and repeat the read-only review when catalogue size/workload changes or slow-query evidence appears.

## Retention and operational limits

| Data | Existing policy / decision |
| --- | --- |
| Admin audit | Preserve the `hash` / `previousHash` append-only chain. No ad hoc delete. Archival requires chain verification, a restorable export and an explicit archival design. |
| Background jobs | Existing maintenance removes completed jobs older than 30 days and failed/canceled jobs older than 90 days, in batches of 200 (hard cap 1,000). Queued/running jobs are excluded. |
| Media | Existing policy considers explicit expiry, soft-deleted media older than 30 days and old rejected/pending non-evidence uploads. Uses protected `deleteMediaAsset`, default batch 50, hard cap 200, deadline support. |
| Public status snapshots | Existing daily compaction retains 30 daily buckets. |
| Analytics / notification / ingestion / upload telemetry | No new destructive TTL introduced. Establish a retention requirement and export/recovery check before changing it. |
| Shared snapshots / request work | Snapshot size cap 1 MiB; interaction request cap 16 KiB; public discussion/reply and fanout pages bounded as above. |

Read-only measured table+index sizes: admin audit 9,388,032 bytes; admin records 1,589,248; analytics coverage signals 1,335,296; background jobs 1,007,616; campaigns 843,776; products and needs each 786,432. This snapshot does not justify emergency deletion. Existing `check-function-traces.mjs` verifies native Prisma engines and excludes redundant WASM payloads from traced functions. Trace sizes are dependency diagnostics, not billed storage.

## Validation

Final command results and bundle comparison are recorded below after the complete build. Database-backed integration and interactive browser tests require the appropriate runtime/fixtures; local unit/source-contract checks do not replace them. No CPU, RAM, request-billing or hosting-cost reduction is claimed from local measurements.

- Full `yarn build`: passed (icons/auth preparation, Prisma generation, phase 5, ESLint, application/test TypeScript, unit suites, phase 6, Next production build, function traces).
- Final source follow-up checks: affected-file ESLint, `yarn typecheck`, full `yarn test:unit`, fresh `next build` and function-trace checker passed again.
- Final configured unit suites: **1,444 passed, 0 failed, 0 skipped, 0 canceled**. This includes 890 release contracts, 25 resource/cache/pagination tests, and the durable fanout tests. The database-contract test harness now imports the actual mutation wrapper rather than omitting its newly added dependency.
- 416 function traces passed; native Prisma engines remain and redundant WASM engines are absent.
- `git diff --check`: passed. Generated icons are produced by the configured prebuild step; unrelated regenerated binary assets are excluded from this source change.
- No live write, database-backed integration fixture run, load test, or interactive browser acceptance test was performed. A browser process could not start in this execution environment. The read-only database plans above do not substitute for those checks.

Same-dependency local production-build comparison, summing unique JavaScript chunks referenced by each route's client-reference manifest (gzip each file with Node zlib):

| Route | Before JS bytes | After JS bytes | Before gzip bytes | After gzip bytes |
| --- | ---: | ---: | ---: | ---: |
| `/needs/[slug]` | 299,501 | 309,935 | 90,979 | 94,377 |
| `/me` | 788,397 | 713,843 | 218,117 | 194,294 |

Dashboard manifest-referenced JS falls by 74,554 bytes (9.46%), or 23,823 gzip bytes (10.92%), with the optional date-picker code split. Need-detail JS grows by 10,434 bytes (3.48%), or 3,398 gzip bytes (3.73%); bounded discussion paging and the consolidated reusable client add behavior. The benefit of removing the duplicate need page is maintainability and SSR reuse, not a claim of smaller need-detail JS. Shared chunks are counted in each route; these figures are not observed browser transfers, page timings, server RAM or billed resource usage.
