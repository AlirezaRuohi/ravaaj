# Resource optimization: first implementation round

Base: `AlirezaRuohi/rawag` master `b10a14df27375dd8382742e511877939eb0fe0b8`.

## Changes and measured behavior

| Finding | Result in this round | Verification |
| --- | --- | --- |
| HIGH F03: analytics ingestion rejects browser context | Explicitly serialize the public context on new/reused sessions, discovery events and delivery of older queued events. Keep strict server validation and original queued event IDs. | Tests send real browser-factory output through `productAnalyticsEventSchema`, including stored sessions, discovery attribution and legacy queue recovery. |
| HIGH F01: one interaction read per card | Coalesce pending card reads into batches of at most 40 per entity type. One session lookup per batch; two data queries for guests, three for signed-in viewers. Public status and need visibility are checked before counts/state are queried. No completed viewer snapshot is retained. | 120 cards plus duplicate podium consumers use three mocked HTTP requests. Guest/authenticated state, private needs, retry, independent consumer aborts and type boundaries are covered. These are request/query measurements, not a claim about monthly Vercel bills. |
| HIGH F04: repeated Maker history transactions | Reconcile at most once per user per five minutes using a distributed Redis lease, and look up existing notification event keys in bulk before creating missing events. Sync failures no longer suppress already-delivered notifications. | Repeated known history causes one indexed key lookup and zero notification-creation calls. Tests cover preference opt-outs, new events, concurrent tabs, independent users, success throttling and failed-sync retry. |
| MEDIUM F05: dashboard polling every 30 seconds | Reuse the existing visible-tab poller: one background read per minute, no overlapping reads, abort/cleanup on unmount, immediate coalesced refresh after local changes. | Existing poller behavior tests pass; dashboard integration uses that same helper. |
| MEDIUM F13: large offline precache and font proxy work | Use the existing 112,809-byte brand PNG for the offline page, fallback and precache instead of the 768,866-byte SVG. Bump worker cache version; exclude font extensions from proxy matching. | 656,057 fewer raw asset bytes (85.3%). Next's matcher utility verifies fonts bypass the proxy and protected pages/auth endpoints retain it. Existing offline navigation/RSC/private-data tests remain enabled. |
| MEDIUM F12: weekly cache key cardinality | Already handled in the audited base: `dbGetWeeklyDiscoverySnapshot` floors `asOfMs` to a five-minute bucket and derives the previous comparison boundary from it. | Source reviewed; no duplicate change made. |

## Important boundaries and remaining work

- F04 is a mitigation, not a replacement with publication-driven event fanout. A user's first reconciliation still scans the existing bounded history and creates missing events. New Maker events can wait for the five-minute reconciliation interval. The existing 200-follow/250-events-per-source/200-notifications limits remain unchanged. A successful checkpoint is written only after reconciliation; no durable event cursor or SQL migration was introduced.
- HIGH F02 remains open. `/products`, `/needs` and `/hamrahi` still render dynamically. Public-list caching needs coordinated invalidation across admin edits, scheduled publication, owner edits, removal, campaign lifecycle changes and public identity. Caching complete current responses without that work would mix freshness/visibility contracts, especially for owner-only needs. No viewer, owner-only response or authorization decision is placed in a shared cache in this round.
- F06–F11 and F14–F16 remain tracked in `resource-optimization-plan.md`, except the F12 verification noted above. No database index, retention cleanup, payment logic or production setting was changed.
- The offline optimization changes only the offline surface. Existing authentication branding keeps its current asset.

## Validation

Validation results are recorded below after the checks finish. Tests requiring a running PostgreSQL/Redis fixture or a deployed browser session are reported separately from source/unit/build checks. Production traffic and cost reduction require a later released artifact and runtime measurements.

Observed checks:

- Phase 5 guard: passed, 1,151 source files and 345 effects inspected.
- ESLint (`eslint --quiet`): passed across the project.
- TypeScript: route type generation, application `tsc --noEmit`, and `tsconfig.tests.json` all passed.
- Full configured unit/release suite: 1,408 passed, 0 failed, 0 skipped. New interaction tests are included in `test:unit`.
- Phase 6 release gate: passed; 91 migration files inspected without applying them.
- Production-mode Next.js 16.4.2 build: succeeded. Local PostgreSQL was unavailable, so database-backed prerender sources logged their existing fallback warnings. This confirms compilation/prerender completion, not live data correctness.
- Function trace guard: 416 traces passed, with native Prisma engines retained and unused WASM engines absent. Upload trace remains 64.67 MiB and is still a future bundle optimization; no new storage-savings claim is made for it.
- Local built-server HTTP smoke: fonts 200 without the nonce proxy header; invalid/over-limit batch parameters 400; oversized body 413; guest `/me` 307 to login; `/sw.js` 200 with version v10 and matching precache; brand asset 200 and 112,809 bytes.
- `git diff --check`: passed.

Not performed: database-backed integration/e2e tests with PostgreSQL/Redis fixtures, signed-in browser workflows, a Vercel build/deployment, production smoke or production cost measurements. No production environment variable, production database or deployment was changed.
