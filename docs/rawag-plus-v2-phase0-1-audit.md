# Rawag Plus V2 — Phase 0/1 Audit and Phase 1B1 Implementation

Date: 2026-10-12 — isolated preview branch `feat/rawag-plus-v2-phase1b-safety-20261012`.

## Audited status

| Phase | Verdict | Observations |
| --- | --- | --- |
| Phase 0 — catalog, RTL design guardrails, non-purchasable preview, tests | Implemented in source / pending real cross-device visual acceptance | `plus-v2-contract`, contract tests, `AGENTS.md`, `/rawag-plus-preview` and assets exist. Legacy production remains untouched. |
| Phase 1A — separate read-only V2 subscriptions | Code present, not verified on production database | Scoped access resolver, additive subscription/audit tables, exclusion constraints, read-only endpoint, monthly UTC quota windows and tests. Production migration has **not** been applied or rehearsed here. |
| Phase 1B — full purchase lifecycle | **Incomplete**; this branch implements another protected internal tranche | Must still wire server-issued quotes, gateway verification, callback fulfillment, refunds, legacy interop and integration tests before accepting money. |
| Phase 2 — quotas/media/feedback | Not started under V2 | Do not equate legacy pro growth tools with V2 quota enforcement. |

## Added in 1B1

- Additive `plus_v2_prices` Prisma model and migration, supporting **1, 3, 6, 12 months**, without seed prices. Price rows cannot be marked active without approval timestamp; all rows default inactive.
- Pure price/period/scope policy, including exact quote to approved registry amount/version matching, UTC calendar month terms, legacy paid `pro` overlap refusal, V2 scope overlap handling and no automatic proration or content deletion on downgrade.
- Conservative uninterrupted paid membership month calculator, with tests for lapse and leap-year boundaries.
- **Internal only**, off-by-default `fulfillPlusV2VerifiedPayment`. A future trusted callback must call it only after provider verification and store a non-mock successful payment. The function verifies finance membership, matching approved DB pricing, serialized idempotency per payment, legacy overlap and V2 exclusion constraints; stores one V2 period and an audit event.
- Internal period-end cancellation; a verified refund can revoke access only if the existing payment system **already marked that payment refunded**. This code neither fabricates a successful payment nor initiates a refund.
- Unit/static guard tests (not a substitute for Postgres gateway/payment integration).

## Significant residual blockers (Phase 1 NOT complete)

1. **Checkout and gateway:** Live authorized gateway support, protected server-issued quote using the new price registry, linked payment creation and callback authorization are not yet wired to V2. Existing checkout only accepts legacy `pro` monthly and demo payments may be accepted in some existing test flows. We must never grant V2 access from those mock payments.
2. **Audit/provenance:** Provider refunds and receipt reconciliation need real payment provider integration and an auditable status flow. The internal refund revoker does not call a provider.
3. **Cross-system concurrency:** Existing legacy `pro` payment fulfillment is not yet locked against concurrent V2 activations across separate tables. V2 includes overlap checks, but both paths need a shared DB serialization mechanism before launch.
4. **Upgrade/cancellation:** Upgrades/downgrades are conservatively scheduled after current term; prorated changes are not implemented. End-of-period status updates, member-facing controls, and renewal policy require implementation.
5. **Database and quality:** PostgreSQL `btree_gist` support, migration rehearsals on a backup clone, provider idempotency replay tests, old `free`/`pro` regression, refund tests and rollback rehearsal are required. No migrations or real entitlement activation have been run on production.
6. **Scope semantics:** Term periods 3/6 months use the existing `monthly` enum with a `termMonths` metadata field as a **prepaid fixed term**, not a promise of monthly recurring billing. Final customer wording and auto-renewal must be reviewed before launch.

## Release gates

- `RAWAG_PLUS_V2_FULFILLMENT_ENABLED` must stay unset/false in production until the remaining blockers are addressed.
- `RAWAG_PLUS_SALES_ENABLED` controls the legacy flow and is **not** a V2 release gate; never conflate these flags.
- Preview storefront has no purchase links, payment CTAs or invented prices.
- The feature branch must not be merged or deployed to production without explicit release review.

## Next work

Finish Phase 1B provider-integrated checkout, concurrency and renewal/refund handling, then Phase 2 V2-specific member/media/feedback enforcement. The revised page banner should separately reuse Rawag's existing hero pattern without reopening paid flows.

## Phase 1B2 (2026-10-12): completed source-level safeguards

- Existing legacy checkout and V2 finalizer now serialize on the **same** `rawag-subscription:<workspaceId>` advisory transaction lock. When V2 fulfillment is explicitly enabled, the legacy `pro` path checks overlapping workspace-scoped growth/peak periods before granting an additional paid pro term. This check is gated to preserve legacy deployments whose V2 migration has not run.
- V2 fulfillment also checks a live, active, non-demo gateway row, in addition to payment success and verification. This is a **prerequisite only**, not proof of independent bank/provider verification; the future provider callback must verify external payment server-to-server.
- Read-only `GET /api/me/revenue/plus-v2/quote` validates plan, month term and authorization, returns an approved DB price (if present), and still explicitly returns `saleReady=false`. The `POST` rejects checkout with 409.
- `GET /api/me/revenue/plus-v2/subscriptions` shows only subscriptions purchased by the current user. `POST` sets `cancelAtPeriodEnd` with owner authentication, same-origin checking, rate limiting, and audit; it does **not** perform a refund or remove current paid access.

### What still prevents full Phase 1 acceptance

- No real live payment gateway adapter is implemented in `lib/payments/gateways.ts`: only `demo` is implemented; `zarinpal`, `idpay`, `nextpay` and `custom` are placeholders. A customer cannot safely pay until a gateway/provider and merchant credentials are selected, provider verification is implemented and tested, and genuine payment callbacks are tied to transaction fulfillment.
- The V2 quote endpoint is deliberately read-only. It does not issue payable orders. Payment can never become ready by toggling a single flag.
- Refund authorization/provider confirmation, callback replay and failed-fulfillment reconciliation require database-backed integration tests. A verified provider refund and V2 access revocation should be linked in a trusted workflow, without making up a refund.
- The production or isolated replica schema was not migrated in this work. Run `prisma migrate deploy` **only after** rehearsals, backup/restore and `btree_gist` capability verification.
- No paid V2 action or public sales claim is enabled. Phase 2 quota enforcement has not been started.

Until these blockers are resolved, describe Phase 1 as **backend foundation advanced but NOT complete**.
