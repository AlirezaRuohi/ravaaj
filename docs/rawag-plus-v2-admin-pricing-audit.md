# Rawag Plus V2 — Admin Pricing Completion (2026-10-12)

Scope: dependent follow-up to Phase 6 branch. No production writes, no gateway, no migration, no mock approved prices.

## Implemented

- Single RTL admin pricing center at `/admin/plus-v2/pricing`, linked from `/admin/rawag-plus` and existing V2 operational pages.
- Independently set/modify and publish/unpublish prices in **IRT (toman)** for `discover`, `growth`, `peak` at **1, 3, 6, 12 months**, and **all 18 catalog add-ons** with optional unit quantities and the same supported terms.
- Persist approved current prices in existing `plus_v2_prices` and `plus_v2_addon_prices` tables. No sample price inserted. Current active prices are consumed by existing read-only plan/add-on quote paths.
- Dedicated `plus_v2.pricing.manage` permission. Only superadmin has implicit access; other roles need explicit permission grant. Auth, origin/CSRF, response no-store, mutation rate limit, payload size, numeric bounds and changes with 8–500-character reason are checked server-side.
- Atomic per-SKU advisory locking, optimistic `expectedVersion` conflict detection, increasing price version, approval date and administrator ID. Every mutation appends the immutable hash-chained `admin_audit_logs` record in the same transaction with prior and new price snapshots, editor identity and reason.
- Admin interface supports current price and approval state, edit selection, confirmation, success/error states and 50 recent admin changes.
- The former add-on-only price mutation API is retired with HTTP 410; its admin page redirects to the unified pricing page. This prevents weaker legacy authorization from bypassing the dedicated approval mechanism.
- Changes to price catalogs never modify old `payments`, `plus_v2_subscriptions`, `plus_v2_addon_orders` or existing receipts. Both customer checkout POST routes remain fail-closed.

## Acceptance remaining / deliberately not claimed

- Actual database migration to Staging of all preceding V2 phases and an end-to-end browser session as authorized superadmin/delegated admin.
- Browser and DB concurrency tests with two admins racing the same version; verify snapshot/audit consistency against actual PostgreSQL. Preview build tests do not substitute.
- Scheduled future effective prices, grandfathered renewal terms and signed expiring quote/payment receipt validation remain part of the release/payment project; this editor publishes prices **immediately on save**, it does not implement a future activation date.
- All 18 add-on service adapters, payment provider-backed checkout and refund E2E, CI, RBAC/delegation policy UX, staging/production release approval remain open.
- This branch never runs Production migrations, flips feature flags or activates real money collection.

Related acceptance gates: Phase 1 plan price management, Phase 5 add-on price management, Phase 6 dedicated RBAC and release confirmation.

## Phase 6 addition

- Added required exact-commit release evidence `RAWAG_PLUS_V2_ADMIN_PRICING_E2E_SHA`. Production activation is blocked until separately verified pricing management E2E proves 3 plans × 4 durations and all 18 add-ons, delegated/denied pricing RBAC, stale-version conflicts, historical purchase preservation, approved values and verified provider re-quoting. A SHA variable by itself is not evidence; signed staging test artifacts are needed.
