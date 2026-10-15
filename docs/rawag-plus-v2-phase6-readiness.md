# Rawag Plus V2 — Phase 6: Production Readiness and Gradual Rollout

Date: 2026-10-12. Based on Phase 5 source SHA `24d2d5ca172af9f05ca58d47e6acc351d5935816`. Work is on a branch and Preview only. **Production is unchanged.**

## 1. What has been verified

- Phase 4 code Preview READY on `7b194b46236a0e0455baf2bd2e002883cecdd62b`.
- Phase 5 Preview READY on `24d2d5ca172af9f05ca58d47e6acc351d5935816`. Last observed automated Vercel checks: ESLint, TypeScript, 74 Revenue tests all passing, 88 migrations structurally inspected, and successful Next.js build.
- Code for account/workspace plans, Phase 4 service reservations, partner offers, add-on pricing and order auditing exists. Production feature flags remain OFF; no active paid add-on checkout is claimed.

## 2. Hard release blockers (all presently UNVERIFIED)

1. **Phase 5 E2E checkout not integrated:** The consumer add-on and V2 plan POST checkout routes intentionally return disabled responses. No confirmed gateway callback or new verified payment is initiated by a user here. Individual benefit adapters for all 18 add-ons are not all connected. The ad-free access check is not equivalent to full add-on support.
2. **Staging PostgreSQL exists but release evidence is blocked (updated 2026-10-15):** The independent Neon branch `rawag-integration-test-20261015` and database `rawag_v2_test` have been identified and read-only inspected. It contains 112 public tables, but no `_prisma_migrations` ledger, no approved Plus V2 plan/add-on prices, and no subscription/add-on order fixtures. Its existence is not proof of applied migrations, restore rehearsal, serializable concurrency, idempotent redemption/usage, expiry or payment E2E. Never run destructive rehearsals on this or Production without an approved backup and isolated restore clone.
3. **GitHub CI quota:** GitHub Actions is not available for this project because the free-account allocation is exhausted. It is no longer a mandatory release gate. A trusted **Vercel Preview READY build of the exact release SHA**, verified through the authenticated Vercel API and backed by its lint, typecheck, unit/revenue and release-gate scripts, is the supported alternative. An environment variable containing a SHA without API verification does NOT qualify.
4. **E2E privacy and service delivery:** No live consent-based notification campaign, owner transfer, 7-day boost slot collision, reserved consultation with cancellations, refund and support queue has been browser-tested.
5. **Human operations:** No confirmed staffing/capacity evidence for recommendations, LinkedIn content, articles, consultation, boost slots, SMS/provider costs or support load.
6. **Responsive/a11y/SEO/load:** Manual mobile widths 320/375/390/768, desktop, RTL, focus/keyboard, reduced motion, WCAG checks, JSON-LD Product, LCP/CLS and load tests have not yet been independently signed off.
7. **Admin plan and add-on price management:** The unified plan/add-on admin pricing source, version checks and audit logging now exist on the dedicated V2 Preview branch. However, approved plan prices for all three tiers/terms and approved offers for all 18 add-ons have not been populated in staging, and real authorized editing, historical snapshots and price-change-during-checkout E2E remain unverified. The admin interface's existence is not equivalent to operational acceptance.

**Consequence:** Phase 6 source gate is implemented; Phase 6 operational acceptance and Production activation are BLOCKED. The operator cannot honestly mark full release complete from a Preview deployment.

## 3. Release protection in build

`scripts/vercel-build.mjs` runs `scripts/plus-v2-production-gate.mjs` at the beginning of its Production-only block, **before** any provider reconciliation or `prisma migrate deploy`. Default absent proof causes exit code 1 and prevents any Production schema changes or output publication from this branch.

The gate requires the exact 40-character `VERCEL_GIT_COMMIT_SHA` plus the following reviewed evidence fields bound to that same SHA:

- `RAWAG_PLUS_V2_APPROVED_RELEASE_SHA`
- Vercel build verification via `RAWAG_PLUS_V2_VERCEL_PREVIEW_DEPLOYMENT_ID` and read-only API credentials (`RAWAG_PLUS_V2_VERCEL_VERIFY_TOKEN`); the deployment must be READY, from this repository and project, target Preview, and have the exact release commit SHA. GitHub Actions is not required.
- `RAWAG_PLUS_V2_STAGING_MIGRATION_SHA`
- `RAWAG_PLUS_V2_STAGING_RESTORE_SHA`
- `RAWAG_PLUS_V2_PROVIDER_E2E_SHA`
- `RAWAG_PLUS_V2_REFUND_E2E_SHA`
- `RAWAG_PLUS_V2_SCOPED_ENTITLEMENTS_SHA`
- `RAWAG_PLUS_V2_PG_CONCURRENCY_SHA`
- `RAWAG_PLUS_V2_RBAC_SECURITY_SHA`
- `RAWAG_PLUS_V2_BROWSER_QA_SHA`
- `RAWAG_PLUS_V2_SEO_PERFORMANCE_SHA`
- `RAWAG_PLUS_V2_OPERATIONS_CAPACITY_SHA`
- `RAWAG_PLUS_V2_ROLLBACK_REHEARSAL_SHA`

All remaining SHA-bound evidence fields are **human-reviewed attestations** requiring timestamp, retained logs/report and reviewer in the private release evidence register; for automated code quality the actual Vercel Preview build must additionally be verified against Vercel's API with exact commit identity. A Vercel READY build alone is not evidence of payment E2E, staging restore, human capacity or concurrency. Setting environmental text to a SHA alone never constitutes completion of those tests.

To inspect the gate without affecting a database: `node scripts/plus-v2-production-gate.mjs --check` (fails on missing proofs). Never set any production evidence variable merely to bypass the gate.

## 4. Required staging test sequence (instructions, NOT executed)

1. Provision an isolated PostgreSQL Staging DB, confirm its host, network isolation and credentials. Take a sanitized, permissioned, production-representative snapshot.
2. Apply the exact reviewed incremental migrations on Staging. Run `prisma migrate status`, `prisma migrate deploy` and `scripts/database-doctor.ts` against **only Staging**. Test repeat migration for idempotency and expected rows, constraints, RLS and no broken legacy records.
3. Verify backup and restore into a **separate throwaway staging clone**. Never run migrate reset or schema push on Production; retain checksums and timings.
4. Use real PostgreSQL to run two simultaneous: subscription callbacks, boost slot bookings, offer redemption at capacity 1, selection requests for one billing bucket, article continuity, follower delivery/opt-out, member additions, media writes and multiple add-on uses. Assert one success and one deterministic retry/conflict, no double ledger charge.
5. Gateway sandbox E2E: server-quoted price, real provider receipt verification, duplicate webhook, failure, expiry, refund, chargeback and visibility in user and admin histories. Verify order creation AND customer success/failure pages. No mocked payment may unlock entitlements.
6. Signed-in browser tests for Guest, Free, Discover, Growth, Peak-owner, invited Peak-member, canceled, expired, refunded and legacy Pro; test account vs workspace scopes and prohibited resource transfer.
   Independently verify admin pricing edits for the three plan tiers and all 18 add-ons: delegated and denied RBAC, audit/version updates, disabled offers, backend price validation, price change mid-checkout and price-snapshot preservation for previously paid orders.
7. Measure mobile/desktop performance, campaign consent, real email/SMS only if provider ready and authorized, admin queue processing, accessibility/RTL, SEO and telemetry. Ensure all public paid placements are labeled Sponsored and ad-free suppression covers every promised paid surface.
8. Complete a timed support and rollback drill; verify existing content, messages and credits are not deleted on downgrade or restore. Include metrics, alert thresholds, owner and escalation path.

## 5. Controlled rollout protocol — no activation performed

- Stage A: approved internal testers only; provider test checkout and one named workspace on Staging.
- Stage B: explicitly approved closed pilot, maximum 1–5% with independently implemented **server-side cohort enforcement**; record limits and rollback triggers. The current branch does **not** demonstrate this cohort enforcement across all payment and entitlement paths.
- Stage C: read post-deploy smoke, QA + financial reconciliation, support capacity, first real charge/refund before any expansion.
- Stage D: expand by explicit review, never automatically from a passing CI build. Retain historic legacy Pro scopes.

Before activating any `RAWAG_PLUS_V2_*` flag or connecting payment, obtain explicit release approval. No secret, production env value, data or actual deployment should be changed as a shortcut. The gate intentionally rejects production pilot flag activation until its server-side cohort enforcement is independently reviewed.

## 6. Incident and rollback outline

- Stop new sales/checkout first, continue honoring verified pre-existing purchases and processing verified refunds. Stop outbound follower campaigns if consent or sending controls fail.
- Preserve ledger and order history, revoke only proven refunded entitlements; never delete user uploads or conversations when downgrading.
- If code fails: roll back to the last confirmed Vercel Production deployment; separately assess schema backward compatibility before any database rollback. No automatic destructive DB reversal.
- For migration failure: stop production promotion, restore from verified backup only after a documented incident approval, reconcile _prisma_migrations, verify customer data and audit trails.
- Re-run support and payment reconciliation, run smoke and rollback checklist, publish a concise incident note.

## 7. Release decision

Code readiness: **Phase 6 Vercel Preview READY on `7139e68502422d62ee38a7504ee5d5025e0acd3a` as of 2026-10-15**, with GitHub Actions removed as a mandatory gate. A later release-candidate SHA requires its own independent READY Preview verification.
Operational readiness: **BLOCKED**. Future steps require the missing Staging, payment provider, E2E, UI and release approvals. An authenticated, exact-SHA Vercel Preview READY proof and all other independent exact-SHA operational release evidence remain prerequisites; GitHub CI itself is optional due to quota.


## 2026-10-15 addendum — independent staging observations

The 2026-10-12 historical status above has been superseded where specified. A scoped Neon Preview datasource is now accessible. Read-only Neon queries observed 112 public tables, zero V2 plan prices, zero V2 add-on prices, zero V2 subscriptions and orders, and missing `_prisma_migrations`. GitHub Actions reported zero runs for the last successful Preview SHA `4633afc0248d889708e4970698c88f3261641ac4`; Vercel preview READY is not equivalent to GitHub CI or provider E2E.

New command: `yarn release:plus-v2:staging-audit`. It refuses Production URLs and only performs read-only queries against a named Rawag staging/test DB; checks required tables, all repo migration names against recorded applied migrations, 12 approved plan term offers, all 18 add-on codes with approved offers, price currency/versions and active paid-order verification. Its expected exit code on the observed empty/untracked staging branch is **nonzero (blocked)**. The tool is diagnostic, not a migration/backup/payment/restore rehearsal or a release approval.

Production sales, staged rollout and all paid feature flags remain OFF pending independently retained evidence for the exact final SHA. No release-evidence environment variables may be populated based solely on this document or unit tests.\n
## 2026-10-15 — Vercel-as-CI policy and setup

GitHub Actions run `38780812839` failed before entering any steps (no runner acquired). The project owner confirmed that the GitHub free allocation is unavailable. This is **not** a code-test failure and is no longer an acceptance blocker by itself.

The production gate validates the exact candidate SHA against a **separate READY Preview** using Vercel's authenticated deployment API; it does not trust a manually asserted `RAWAG_PLUS_V2_CI_PASSED_SHA`:

- Set `RAWAG_PLUS_V2_VERCEL_PREVIEW_DEPLOYMENT_ID` to the specific `dpl_...` ID for a READY Preview of the final release SHA.
- Set secret `RAWAG_PLUS_V2_VERCEL_VERIFY_TOKEN` to a read-only-capable Vercel API token for the project's team. Store this only in the protected Production environment (not in git or a public log).
- Vercel supplies `VERCEL_GIT_COMMIT_SHA`, `VERCEL_ORG_ID`, and `VERCEL_PROJECT_ID` automatically. The verifier requires a READY result, exactly matching GitHub repo/owner and project ID, Preview rather than Production, and a matching commit SHA. Missing token, API failures, wrong project or different SHA all cause a closed gate.
- The CI-equivalent code checks are Quality Guard, ESLint, TypeScript, Unit + Revenue and Next.js build, all mandatory in `scripts/vercel-build.mjs` before the proof is accepted. Every significant change creates a new SHA, so a new Preview must succeed for that SHA.
- This does **not** replace database migration history, real provider callbacks, refunds, consent/RBAC, authenticated browser checks, approved prices, backups, operations and explicit financial sign-off. Leave sales flags OFF until these independent release gates are accepted.

## 2026-10-15 follow-up — Preview identity hardening

The Vercel API verifier accepts only Git-sourced deployments for the exact reviewed SHA, in the correct project and repository, with a genuine Preview target (`null` or `preview`). All state fields supplied by Vercel must agree on READY. Staging, Production, CLI/upload deployments, mismatched SHA/project/owner, contradictory states and unavailable API are rejected. This does not constitute Staging DB approval or payment readiness. Any new release commit must pass a fresh Vercel Preview build.

## 2026-10-15 — owner-accepted test waiver and Phase 7 hand-off

The owner declines any testing that requires a paid financial transaction. Phase 6 **code/free verification** is accepted as completed with this explicit paid-test waiver; unexecuted gateway/refund integration tests must remain identified as unverified. This approval does not establish independent proof of live payment safety, Staging migration readiness, restore or pricing approval, and does not authorize bypassing the Production fail-closed release gate. The separate 11-phase Rawag roadmap proceeds to Phase 7 billing and subscription lifecycle with all real V2 checkout switches OFF. See `docs/rawag-phase7-billing-20261015.md`.
