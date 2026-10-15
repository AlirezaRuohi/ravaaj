# Rawag Phase 11 — Production Go/No-Go, staged release and rollback

**Program:** Rawag 11-phase remediation. **Review date:** 2026-10-16.
**Owner:** named release approver and named rollback operator (must be assigned before Go).
**Current decision:** **NO-GO**. Phase 11 release preparation source may be reviewed and Preview-built; no Production promotion is approved.

## Verified baseline and blockers

- Vercel Rawag project `prj_RvOY7Zu0cb9JQBI0fJzqLD9s2130`, team `team_cxZjeZNCM3BJy4sQyU2kNKnu`; current Production READY deployment `dpl_4Tpp9hm9WmRzK67LNFE6LYwKgM2T`, commit `a08bc394fb77ec011683fa6a8909dce33d286db7`, branch `master`. Preserve this deployment and record its domain aliases and rollback eligibility immediately before any release.
- Phase 7.1 through Phase 10 are unmerged Draft PRs #110, #111, #112, #113, nested in source order. Phase 7 itself remains Draft PR #109; inspect and reconcile the ancestor PR chain before trying to merge Phase 11. This phase is a **child of Phase 10**. No automatic merge of financial changes or feature flags.
- Isolated Neon staging clone `br-square-dew-b81sdm5y`, database `rawag_v2_test`: 112 tables, 189 foreign keys, 456 indexes, **no `_prisma_migrations` ledger**, zero users/products/subscriptions/approved prices/add-on offers. Neither finance E2E nor migration/restore rehearsals are accepted on this clone. Do not infer Production properties from a clone.
- Phase 8 interactive RTL/browser suite unexecuted; Phase 9 Search Console URL inspection and 3-run mobile LCP acceptance open; Phase 10 browser, authenticated RBAC, finance concurrency/refund, backup and DB migration evidence open. A READY Next.js Preview cannot close them.
- Owner waived only costs of live-provider payment transactions, not implementation, test-mode/manual receipt correctness, verified authorization, storage safety, or reliable rollback. Zarinpal and Behpardakht must stay disabled until real adapters are approved.

## Pre-release gate

1. Reconcile all PRs against `master` in order and review their diffs. A child Draft PR is not released by having a green preview. Verify no new Production environment variables or payment/checkout flags are accidentally enabled.
2. Acquire an actual restorable Production snapshot using authorized backup procedures **before migration**; verify recovery in a separate isolated database with a completed Prisma ledger. Never run `db push`, `prisma migrate reset` or broad data seed in Production.
3. Rehearse the exact migrations under reviewed schema/code parity in an isolated staging clone with test users/products, 12 approved plan terms and required add-ons; test stage database doctor, `prisma migrate status`, booking/quota concurrent updates, payment methods test-code and 15-minute receipt expiration, RBAC, refund/retry/cancel, failed callback and rollback compatibility. Mark cost-bearing live-provider transactions as waived by the owner; do not invent provider verification.
4. Execute authenticated user/admin Playwright on a real connected staging environment (320/375/390/768/1440 px, RTL keyboard/accessibility, reduced motion) and run the opt-in read-only `PHASE10_SMOKE_BASE_URL=https://<approved-preview> yarn phase10:smoke`. Do not mark authored but unexecuted specs as passed. Respect Vercel deployment protection.
5. Re-measure mobile LCP and desktop CLS with repeated comparable runs; inspect live digital Product JSON-LD/robots/sitemap/Search Console. `/pricing` must remain `noindex`. Do not delete existing sample/test records.
6. Have the release owner approve the **exact final Git commit SHA**, including documented audit evidence and named rollback operator. After review, set private Production-only `RAWAG_PHASE11_APPROVED_RELEASE_SHA`, `RAWAG_PHASE11_GO_LIVE_APPROVED=true`, `RAWAG_PHASE11_BACKUP_RESTORE_VERIFIED=true` and each `PHASE11_PROOF_KEYS` exact-SHA evidence marker. Evidence markers are operator attestations, not substitutes for proof. Do not print or store other secret values in Git.
7. Before promotion, run `yarn release:phase11:check` with reviewed Production environment values and the Vercel exact Git SHA. This script **fails closed** without approvals or complete evidence. Existing `scripts/plus-v2-production-gate.mjs` remains separately mandatory before schema reconciliation, migrations and preflight.

## Deployment sequence (only after GO)

1. Keep the current Production READY deployment ID and rollback aliases documented.
2. Merge reviewed phases in order, preserving a known consistent release commit. Verify its exact SHA Preview is READY with tests and staging runtime acceptance.
3. **Do not promote the feature Preview directly**: Preview uses the isolated Neon database, not Production. After approvals, build a staged Production deployment **without assigning the production domain** (Vercel `--prod --skip-domain`) and check its live release gating, migration and runtime without switching real traffic.
4. The existing `scripts/vercel-build.mjs` on Production runs schema validation, lint/types/unit, Next compilation, Phase 11 gate, Plus V2 independent gate, provider/DB guard, migration reconciliation, `prisma migrate deploy`, workspace repair, database doctor and `prisma migrate status`. **Do not also execute the migration workflow manually** for the same release.
5. Verify staged Production health and authenticated app smoke, status, payment state, read-only SEO/sitemap and live API authorization. Promote the **staged Production deployment** to domains only once tests and customer-continuity criteria pass. Assign a small explicitly approved pilot cohort before turning on any Plus V2 flags.
6. Check `SMOKE_BASE_URL=https://rawag.ir yarn postdeploy:smoke`, optionally authenticated readiness with a securely provided `HEALTHCHECK_SECRET`, and approved postdeploy SQL constraint/communications checks. Track Cron and payment finalizer integrity, HTTP 5xx rate, LCP and support incidents.
7. Record final deployment ID, SHA, operator, timestamp, migration version, aliases, smoke result, and decision. Mark Phase 11 complete only after postdeploy evidence exists.

## Rollback / incident response

**Rollback triggers:** readiness/health failure, unauthorized 200 on protected API, wrong price/payment finalization, repeat charge, invalid migration/constraint, significant 5xx increase, broken login or receipt flow, delayed Cron jobs, loss of critical data or inaccessible checkout.

- Stop new affected financial operations through reviewed feature flags/cohort control; do **not** delete payment ledger or receipts.
- For a verified code-only regression with backward-compatible DB: roll back the Vercel Production **alias** to the last known-good Production deployment ID, inspect real users and run smoke again. Vercel rollback can pause automatic alias assignment; consciously restore normal promotion workflow afterward.
- If a migration is involved: **do not automatically restore the full Production database or reverse a Prisma migration**. Restoration risks losing valid payments and user changes after the snapshot. Investigate an additive forward fix or a timestamped, independently reviewed recovery plan with a reconciled financial ledger.
- Keep forensic evidence, payment/refund order IDs, incident timeline, monitoring alerts, snapshot references and user communications. Name rollback operator and decision owner.
- Do not assert rollback rehearsal passed unless a real isolated restore plus application smoke is evidenced.

## Machine-enforced release checks

`scripts/phase11-release-gate.mjs` is read-only. It requires Production target, `master`, exact Git SHA, independent approval, backup restore approval and exact-SHA evidence markers for: staging DB, restore, authenticated RBAC E2E, financial E2E, executed browser QA, SEO/performance, operations, postdeploy plan. It fails closed on a missing marker and requires 1–5% approved pilot if sensitive Plus V2 sales/fulfillment flags are active.

`yarn release:phase11:check` reports blockers and exits nonzero in a not-ready environment. Existing Plus V2 gate still requires its own separately verified conditions; passing Phase 11 gate does not bypass it. Neither script performs a migration or Production deployment.

**Status:** release scaffolding is code-complete only after exact-SHA Preview checks; current Production rollout is **NO-GO** until all non-waived evidence is actually verified.
