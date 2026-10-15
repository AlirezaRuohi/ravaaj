# Rawag Plus V2 — Phase 6: Production Readiness and Gradual Rollout

Date: 2026-10-12. Based on Phase 5 source SHA `24d2d5ca172af9f05ca58d47e6acc351d5935816`. Work is on a branch and Preview only. **Production is unchanged.**

## 1. What has been verified

- Phase 4 code Preview READY on `7b194b46236a0e0455baf2bd2e002883cecdd62b`.
- Phase 5 Preview READY on `24d2d5ca172af9f05ca58d47e6acc351d5935816`. Last observed automated Vercel checks: ESLint, TypeScript, 74 Revenue tests all passing, 88 migrations structurally inspected, and successful Next.js build.
- Code for account/workspace plans, Phase 4 service reservations, partner offers, add-on pricing and order auditing exists. Production feature flags remain OFF; no active paid add-on checkout is claimed.

## 2. Hard release blockers (all presently UNVERIFIED)

1. **Phase 5 E2E checkout not integrated:** The consumer add-on and V2 plan POST checkout routes intentionally return disabled responses. No confirmed gateway callback or new verified payment is initiated by a user here. Individual benefit adapters for all 18 add-ons are not all connected. The ad-free access check is not equivalent to full add-on support.
2. **Staging PostgreSQL is unavailable in the connected environment:** No isolated Rawag staging database has been provided. Do not use the unrelated Supabase workspace or any Production database for destructive rehearsals. Full PostgreSQL serializable concurrency, migration drift, idempotent redemption/usage and expiry have not been exercised.
3. **GitHub CI:** The GitHub Actions quality job previously failed without runner steps. Vercel READY confirms a different CI environment; GitHub CI must run successfully on the exact candidate SHA.
4. **E2E privacy and service delivery:** No live consent-based notification campaign, owner transfer, 7-day boost slot collision, reserved consultation with cancellations, refund and support queue has been browser-tested.
5. **Human operations:** No confirmed staffing/capacity evidence for recommendations, LinkedIn content, articles, consultation, boost slots, SMS/provider costs or support load.
6. **Responsive/a11y/SEO/load:** Manual mobile widths 320/375/390/768, desktop, RTL, focus/keyboard, reduced motion, WCAG checks, JSON-LD Product, LCP/CLS and load tests have not yet been independently signed off.
7. **Admin plan and add-on price management:** Add-on price management has an initial draft UI/API, but the admin interface for editing Discover/Growth/Peak plan prices across supported durations is not yet implemented and the unified, fully tested pricing workflow is not accepted. Both catalogs need dedicated permissions, effective-date/version controls, audit, safe server-side re-quoting and historical price snapshots. This is mandatory before completing Phases 1, 5 and 6.

**Consequence:** Phase 6 source gate is implemented; Phase 6 operational acceptance and Production activation are BLOCKED. The operator cannot honestly mark full release complete from a Preview deployment.

## 3. Release protection in build

`scripts/vercel-build.mjs` runs `scripts/plus-v2-production-gate.mjs` at the beginning of its Production-only block, **before** any provider reconciliation or `prisma migrate deploy`. Default absent proof causes exit code 1 and prevents any Production schema changes or output publication from this branch.

The gate requires the exact 40-character `VERCEL_GIT_COMMIT_SHA` plus the following reviewed evidence fields bound to that same SHA:

- `RAWAG_PLUS_V2_APPROVED_RELEASE_SHA`
- `RAWAG_PLUS_V2_CI_PASSED_SHA`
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

These are **human-reviewed attestations**, not independent proof of real tests. Every attestation must have a verifiable external CI job link, timestamp, logs, reviewer and retained report in a private release evidence register. Setting environmental text to a SHA alone never constitutes completion of those tests.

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

Code readiness: **Phase 5 Vercel Preview READY; Phase 6 gate/source ready pending its own build**.
Operational readiness: **BLOCKED**. Future steps require the missing Staging, payment provider, E2E, UI and release approvals. GitHub CI and all exact-SHA acceptance evidence remain independent release prerequisites.
