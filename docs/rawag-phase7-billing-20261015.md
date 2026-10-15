# Rawag Phase 7 — Billing and subscription lifecycle (2026-10-15)

## Scope
This is phase 7 of the **11-phase Rawag remediation plan**, not an additional phase in the older six-phase Plus V2 development roadmap. It covers subscription change/cancel/renewal, server-approved plan/add-on quotes, idempotent purchase, captured price versions, gifts, verified provider callback, refund and access revocation.

## Phase 6 acceptance with explicit owner risk waiver
The owner declines **cost-bearing live payment testing**. Phase 6 is accepted as **code and free-check phase complete with a payment test waiver**, not as a successful payment/restore/operational certification. Existing Vercel Preview exact-SHA build was READY (commit `580e200aa45833bba97783e5b8aa948611101877`). A read-only Neon staging audit found no Prisma migration ledger, no approved plan prices and no add-on offers. This still blocks Production V2 sales release. Do not fill evidence flags with invented attestations or remove fail-closed payment protections.

## What Phase 7 adds in this slice
- A private, noindex subscription history and period management page at `/me/revenue/plus-v2/subscriptions`.
- Authenticated customer subscription retrieval based on the existing owner-scoped API and actual recorded payment amounts, dates and states.
- Inline confirmation for cancel-at-period-end using the existing same-origin POST API; no destructive cancellation or proration.
- Visible unavailable-sale messaging. No payment APIs are called by this UI.
- Pure regression tests for cancellation eligibility, future/expired periods, recorded verification/refund display and disabled checkout.
- Access from the current Plus V2 usage dashboard using existing Rawag responsive styles and motion controls.

## Remaining Phase 7 tasks (not misrepresented as done)
1. Plan upgrades, downgrades, renewals and gift entitlements must be handled by approved, auditable policies, not implicit changes to legacy Pro.
2. All 12 1/3/6/12-month plan prices and offers for 18 add-ons must be authorized in the real admin price catalog; do not extrapolate missing terms.
3. Activate checkout only after provider-signed callback, transaction idempotency, amount matching, verified refund and entitlement tests on a trusted gateway. **Owner has waived only cost-bearing tests; no tests have been claimed as passed.**
4. Staging migration lineage, backup/restore, Postgres concurrency and independent security/browser test evidence are still missing.
5. Keep the Phase 6 Production release gate active, all V2 sales switches OFF, and PRs in Draft until approved operational evidence exists.

## Deployment policy
Only one Vercel Preview deployment should be generated for this implementation iteration. No Production deployment, no Production migration, no gateway charge, no sales flag activation.


## 2026-10-15 — phase-completion audit, second implementation batch
- Implemented read-only 1/3/6/12-month term and cross-plan quote UI, sourced exclusively from approved DB prices, with no payment initiation or state changes.
- Made subscription history verification labeling demand recorded non-mock live gateway provenance, including gateway activation, purpose and payment method; never rely on payment `status=success` alone.
- Guarded cancellation against future/expired periods; added no-charge contract and policy regression tests.
- Scoped the Preview branch's encrypted DATABASE_URL to its own isolated Neon test clone. Existing deployment predates this configuration; verify on the next exact-commit Preview build.
- A strict phase acceptance checklist is in `docs/rawag-phase-gates-20261015.md`; technical source work is not synonymous with real payment readiness.

### Open dependencies that cannot be waived as "just tests"
- Currently `lib/payments/gateways.ts` marks `demo` implemented (sandbox only), while Zarinpal/IDPay/NextPay/custom are not implemented. There is no real provider-signed callback adapter for Plus V2, and checkout POSTs are intentionally disabled. Passing tests cannot prove an unimplemented provider integration.
- The staging clone has no 12 approved plan-term price records or 18 approved add-on code offers; no independent admin business approval exists for missing terms. Do not fabricate approvals or multiply the monthly price.
- End-to-end sandbox/browser/admin authorization/restore/concurrency evidence and validated V2 gift upgrade or renewal fulfillment still need review.
- Paid test transactions remain explicitly waived at owner request. Unexecuted tests are recorded as waived, never passed.

**Current phase-7 classification: source functionality improved, full acceptance blocked by listed dependencies.** Sales flags, payment creation, migrations and Production remain unchanged.
