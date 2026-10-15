# Rawag Phase 10 — Final QA, Security and Quality

Date: 2026-10-16
Program: Rawag 11-phase remediation, Phase 10 of 11. Phase 11 is release preparation/deployment, and must remain blocked unless the release gates are satisfied. Branch parent: Phase 9 Draft PR #112, SHA `59c361b0f79ff768da70f36ca3228cb542c417b5`.

## Phase 10 acceptance contract
1. Execute Prisma schema validate, generated-client check, ESLint, TypeScript app/tests, complete `test:unit`, exact-SHA optimized Next/Vercel Preview.
2. Perform authenticated user/admin RBAC and workspace isolation (owned vs foreign workspace, 401/403/404/409, CSRF); payment, subscription, refund, quota, cancellation, retries and concurrency under an isolated seeded Postgres stage; do not charge payment providers.
3. Validate safe CSV export (formula injection, escaping, authorization, private cache).
4. Run browser smoke for public/private paths, RTL 320/375/390/768/1440 px, dashboard, maker, admin, payment, focus/keyboard/reduced motion; never treat authored Playwright tests as executed.
5. Verify DB migration ledger and doctor/restore state, review failure modes and release rollback. Capture evidence by exact Git SHA, environment, date and test result. No Production mutation.

## Findings and corrections
- Product analytics CSV quoted user-provided traffic sources but did not protect against spreadsheet expressions such as `=HYPERLINK(...)`, `+cmd` or leading whitespace plus formula. Centralized `csvCell` now quotes and guards formula starts including leading RTL and invisible characters, with an executable TS regression suite.
- Admin payment-gateway creation, update and delete previously relied on authenticated session/permission/rate limits but did not independently reject cross-site requests. All three mutating handlers now require existing strict `isSameOriginMutation`; GET remains authorized read-only. Existing provider active/adapters and audits preserved.
- `scripts/vercel-build.mjs` now explicitly executes `prisma validate` before `prisma generate` and the existing lint/type/unit/release/Next checks. No migration is added to Preview build.
- `scripts/phase10-http-smoke.mjs` is an opt-in **read-only external** runtime smoke. It fails without `PHASE10_SMOKE_BASE_URL`; it checks anonymous 401/403 barriers, noindex Pricing, robots/sitemap, and empty physical product filter. The program never creates orders, calls successful payment endpoints, changes flags or charges any provider.
- `lib/release/rawag-phase10-security.test.mjs` asserts the security/quality contracts to catch regression in standard release tests.

## Independently checked Neon test clone, 2026-10-16
Project `rawag-v2-test`, isolated branch `br-square-dew-b81sdm5y`, DB `rawag_v2_test`, **not Production**. Read-only SQL yielded 112 tables, 189 foreign keys, 456 indexes, 0 rows in users/products/plus_v2_subscriptions/plus_v2_addon_orders, 0 approved plan/add-on prices, **no `_prisma_migrations` table**, and 0 pg_policies entries. Index/constraint count is not equivalent to application authorization security; RLS count alone does not prove a vulnerability when the server uses direct, controlled connections.

- **BLOCKER:** Migration history and seeded staging accounts/data are missing. Real DB-backed RBAC, workload concurrency, billing, cancellation and refund E2E **cannot be reported passed**.
- No attempt to create paid orders or migrate/create accounts automatically. The user's waiver applies only to **cost-bearing gateway tests**, not missing implementation or auth correctness.

## Outstanding after source verification
- Verify exact-SHA Vercel Preview READY, QA unit suite and Prisma Validate from actual log.
- Execute authenticated staging E2E and browser matrix; test foreign workspace, finance roles, unsafe GET/POST, owner-only data export, rate limits, price not approved and replay handling.
- Run external `PHASE10_SMOKE_BASE_URL=https://<approved-preview-host> yarn phase10:smoke` where deployment protection grants legitimate access; not automatically executed by Vercel build.
- Audit Phase 7–9 remaining business/payment, interactive UI, crawl/indexing and LCP items before Phase 11. No claim of accepted Production readiness without real evidence.
- Staging schema requires independent reviewed migration rehearsal and restore, **not** automatic `db push` or destructive reset.

## Status semantics
- **CODE COMPLETE** means changes committed and source checks passed.
- **BUILD VERIFIED** means exact SHA Vercel READY after all build tests.
- **PHASE COMPLETE** requires every non-waived acceptance gate including actual browser/auth/staging E2E. A passing build alone is insufficient.
- If any runtime/migration/browser gate is unverified, Phase 10 remains **INCOMPLETE — awaiting evidenced acceptance**, and Phase 11 cannot be deployed to Production.
