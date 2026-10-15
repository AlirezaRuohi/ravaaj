# Rawag 11-phase closure gates — 2026-10-15

A phase is only "complete" when the implementation, migrations, relevant database-backed API checks, unit and regression tests, real RTL mobile/desktop checks, and exact-SHA Vercel Preview build have been confirmed. A READY build is not evidence of functional Production readiness.

## Scope and workflow
1. Before coding, enumerate every deliverable and acceptance test from the 11-phase baseline. Do not turn a partial implementation into a completed phase by renaming its scope.
2. Make all related changes in one reviewed batch; validate source and tests before the single intended Preview deployment. Investigate actual build failures; a green build alone does not close the phase.
3. Verify branch-scoped Preview DATABASE_URL points to isolated Neon staging, not Production; verify API paths actually use that database.
4. Test session/authentication, expected 401/403/409, successful user flow, responsive widths 320/375/390/768 and desktop, focus/keyboard, Rawag custom dropdowns and scrollbar, and reduced motion.
5. Record evidence for each checklist item with SHA, environment, test type and result. Unexecuted tests remain "not verified". Explicit owner risk waiver may only waive cost-bearing payment *testing*, not price approvals, implementation, financial correctness, or Production security.
6. No next phase or Production rollout until all non-waived acceptance items pass. No Github Actions quota dependency. Never turn on paid sale flags to make a build green.

## Phase 7 — Subscription and payment (INCOMPLETE)
- Implemented: existing read-only plan/add-on quotes, admin pricing editor, verified-payment finalizers, renewal/conflict policy, cancellations, add-on history, new subscription history UI.
- Missing: functional provider-backed plan/add-on checkout creation and callback, verified gift V2 fulfillment, full renewal/change UX, approved staging price catalog and all customer database E2E. Cost-bearing provider testing explicitly waived by owner, but integration implementation is not.
- Preview branch `feat/rawag-phase7-billing-lifecycle-20261015`; a separate encrypted DATABASE_URL has now been scoped to this branch using the Neon isolated test clone. A new code-commit Preview is needed to verify its runtime use.
- Stage: Not complete. Stay on Phase 7 until these conditions are met.

## Phase 8 — UI/UX/mobile (IN PROGRESS; browser QA pending)
After Phase 7 closure, audit every current public, customer and admin page. Fix mobile overflow and fixed-header overlaps, native dropdowns, custom scrollbars, cursors, hover/action animations, responsive cards, forms, keyboard focus and reduced-motion. Test on mobile, tablet and desktop before marking done.

## Guardrail
Do not claim final payment/gateway test success, staging migration or Production release approval from source-only assertions, a clone of an empty test branch, or a passing Vercel build.


## Phase 8 handoff 2026-10-15
The owner requested proceeding after the Phase 7.1 source/Preview build. Phase 8 begins in a separate child PR with `docs/rawag-phase8-uiux-20261015.md`. No Production/financial activation. Do not treat a READY Preview or source regex test as proof all 172 Next.js routes passed manual responsive QA. The Playwright matrix must be executed before full phase closure.


## Phase 9/10 handoff — 2026-10-16
- Phase 9 source and exact-commit Preview succeeded at `59c361b0f79ff768da70f36ca3228cb542c417b5`, PR #112, but actual 3-run mobile LCP, Search Console indexing, authenticated product crawler and staging E2E remain open; this is not Phase 9 final acceptance.
- Phase 10 covers final TypeScript/ESLint/Prisma Validate, Build, security/RBAC/workspace isolation, payment/replay/quotas/concurrency, CSV injection, real mobile/keyboard and database/rollback evidence. See `docs/rawag-phase10-final-qa-20261016.md`.
- Live staging clone checked with read-only SQL: 0 users/products/subscriptions/prices and no Prisma migration ledger. Do not silently count code-level tests as validated PostgreSQL financial/auth E2E.
- Owner's paid-payment-testing waiver does not waive implementation, staging data, gateway safety, migrations or security.
- Once Phase 10 is fully accepted, **one numbered phase remains: Phase 11 (production release preparation and rollout)**. Phase 11 must not deploy until earlier open acceptance items and strict production gates pass.


## Phase 11 — Go/No-Go and Production release (NO-GO pending evidence)
- Phase 11 release gate and rollback checklist are in `scripts/phase11-release-gate.mjs` and `docs/ops/RAWAG_PHASE11_GO_LIVE.md`.
- The production build runs the Phase 11 gate **after Next.js compilation and before independent Plus V2 gate, migrations or reconciliation**. The gate verifies master commit SHA, explicit approval, restore rehearsal and individually reviewed QA evidence markers. Preview never invokes production mutation.
- Actual staging, signed provider/mock/manual payments, verified entitlement effects, browser keyboard/RTL E2E, Search Console and measured mobile CWV remain unverified; all are NO-GO blockers. Source-only tests or READY Preview do not close Phases 7–11.
- Child PRs #109, #110, #111, #112, #113 and Phase 11 should be reviewed and merged in dependency order. Do not promote the Preview with staging data or run Production migrations while these are Draft.
