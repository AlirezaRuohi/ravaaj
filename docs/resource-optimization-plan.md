# Resource optimization implementation plan

Baseline: GitHub master `b10a14df27375dd8382742e511877939eb0fe0b8`, audited 2026-11-14. Work is isolated from the existing dirty checkout. Production environment variables, data, migrations, and deployments are outside this implementation pass. No CRITICAL defect was established in the audit.

| Priority / audit | Change | Files / affected systems | Verification |
| --- | --- | --- | --- |
| HIGH F03 | Serialize only public analytics context fields; keep strict server validation | `lib/product-analytics/browser.ts`, browser contract tests; event ingestion and attribution | Reproduce failure with real event factory; new/reused session, discovery, strict schema and retry tests |
| HIGH F01 | Batch card interaction reads and deduplicate concurrent consumers | interaction hook, client loader, batch API, data queries; public counts and viewer state | N cards -> bounded requests, visibility filtering, anonymous/authenticated state, mutation refresh and idempotency |
| HIGH F02 | Cache public discovery data without sharing viewer or draft data | discovery cache, products/needs/campaign data and public pages; publication and rankings | Real build route classification, public/private isolation, read-after-write and cache invalidation tests |
| HIGH F04 | Bound Maker materialization, remove per-event transactions for already-known events and serialize concurrent syncs | notifications API, Maker sync and delivery; publication notifications | Repeated reads, concurrent tabs, duplicate suppression, new publication and preference changes |
| MEDIUM F05 | Reuse visible-tab, non-overlapping notification polling | dashboard shell and legacy dashboard header | Hidden/visible, focus, cleanup, mutation refresh, request counts |
| MEDIUM F06 | Reuse SSR lists; fetch only genuinely missing viewer/filter data | needs and campaign list clients, shared list data | Hydration requests, guest/owner visibility, mobile page size, filters |
| MEDIUM F07 | Use a lean public metadata query; deduplicate request-scoped reads | product detail route and data | Metadata equivalence, draft previews, per-request query counts |
| MEDIUM F08 | Deduplicate and briefly cache public ranking calculations, invalidate on signals | rankings and write paths | Rank equivalence, counts, supports/reactions and publication changes |
| MEDIUM F09 | Bound list/detail reads where compatible with current UI; avoid repeated schema introspection | needs/detail/discussion data | Pagination, deep links and legacy compatibility; broader behavior changes require review |
| MEDIUM F10 | Debounce search and abort superseded requests | product/campaign list clients and reusable hook | Rapid typing, final result ordering, cleanup and filter reset |
| MEDIUM F11 | Share deep health probe snapshots while keeping readiness protections | public/admin status modules | Healthy/failing dependency states, probe count, timeout and visibility |
| MEDIUM F12 | Stabilize weekly cache keys without changing reporting windows | weekly data and cache tests | Time-boundary comparisons, changing source data, cache key cardinality |
| MEDIUM F13 | Reuse an existing small brand asset for offline precache; exclude static fonts from proxy | service worker and proxy; offline/font requests | Brand/offline regression, asset sizes, route matching |
| LOW F14 | Review large client boundaries and proven duplicate code only | dashboard/component imports | Bundle comparison, type/lint/build and affected UI; no speculative deletion |
| LOW F15 | Retain index candidates for measured follow-up | schema / database | No index deletion/addition without representative plans and workload evidence |
| LOW F16 | Document retention and function-hardening follow-up | audit/media telemetry and migrations | No data pruning or production schema changes; preserve audit hash chain |

Each implementation stage records its focused tests, TypeScript, ESLint, build results and measurements. Existing tests stay enabled; stale implementation-specific assertions are updated only alongside behavior tests. Baseline and candidate must use the same dependency versions and local test environment. Runtime CPU/RAM and monthly Vercel costs are not claimed from synthetic request-count tests. Release checks that need external services or real database fixtures are reported explicitly.

## Current implementation status (2026-11-15)

Round 1 was merged into master in PR #259 (`e563f9403280502fa8741761aee2e6ddd691c449`). F01/F03, the F04 mitigation, F05 and F13 are implemented; F12 needed no additional change.

Round 2 was merged in PR #260 (`a56cf3c0deda3e0f3b9a57f2d9847db7f6492361`). It completed F10 and partially addressed F06/F07.

Round 3 completes the ten remaining implementation/review actions: F02, F04, F06, F07, F08, F09, F11, F14, F15 and F16. See `resource-optimization-round3-2026-11-15.md` for behavior, verification, measured database evidence and operational boundaries. F15 ends with a measured decision to retain existing indexes; F16 preserves audit data and documents existing retention rather than introducing speculative deletion. All 16 original audit items are now implemented, reviewed with a documented disposition, or (F12) already satisfied. This does not assert that every possible future optimization is exhausted. The user's current instruction is GitHub-only; hosting-platform checks and deployment remain outside scope.
