# Rawag Plus V2 — Phase 5 Add-on Store Audit (2026-10-12)

## Branch and release scope

Source branch `feat/rawag-plus-v2-phase5-addons-20261012` is based on phase 4 Preview commit `7b194b46236a0e0455baf2bd2e002883cecdd62b`. Neither Production nor approved payment settings change here.

## Implemented as source code

- Contract catalog for all 18 independent add-ons; explicit account/workspace scope and fixed-term, consumable or capacity units. `PLUS_ADDON_RULES` must map exactly to `PLUS_ADDONS`.
- Checked included entitlement allowance across Free/Discover/Growth/Peak, including quota use where currently measurable, and blocked duplicate sale while plan allowance remains unused.
- Admin price versioning, separate approval, database-driven IRT amounts, 1/3/6/12-month offers and metadata. Unapproved or missing prices never become order prices.
- Additive tables for prices, orders, granular usage, audit and payment relation, and a dedicated `addon_purchase` purpose. Unique payment ID, order key and per-use idempotency plus database check constraints, RLS and revocation of public SQL grants.
- Internal finalizer checks genuine paid, non-mock, live-provider verified payments, order ownership and workspace identity, quote/price version, no refund and no double purchase of included allowance; records immutable payment provenance and term from verified time.
- Refund finalizer requires previously verified bank/provider refund and revokes unused access. Units already consumed stay in audit, they are not silently deleted.
- Authenticated storefront and individual read-only quotes, account order/receipt/usage timeline; admin price management page and links from customer/admin hubs.
- Verified non-refunded active stand-alone ad-free purchase now participates in the same private ad-policy endpoint as Discover. Other add-on benefit integrations are **not yet enabled**, until each capability and service path supports independently purchased usage.
- `RAWAG_PLUS_V2_ADDONS_ENABLED` and `RAWAG_PLUS_V2_ADDON_FULFILLMENT_ENABLED` default OFF. The public storefront intentionally returns checkout disabled; no invented prices, fake gateway activation or money collection.

## Mandatory blockers to fully accepting phase 5

1. Provider-supported Plus V2 checkout creation/callback with signed, server-derived quote and actual bank verification. No route currently creates an authenticated, valid `addon_purchase` payment; internal finalizer alone does not constitute live checkout.
2. Service adapters that consume add-on entitlements for **all 18** tools, including selection requests, messaging, campaigns, extended member/storage quotas, SMS with recipient consent and time-bound service scheduling; verify no duplicate use of included plan quota.
3. Staging PostgreSQL migration and integration tests for duplicate callbacks, serializable retries, consumption exhaustion, expiration, cancellation, refunded payment and order history, including legacy paid Pro ownership.
4. Mobile/RTL/a11y, browser-flow, privacy, contact data, payment UI and actual recipient testing; licensed staff capacity for paid human services.
5. GitHub CI, gateway rollout and business-approved price list. Avoid activation of either flag until all prior gates pass.

## Phase 6 transition policy

A Vercel Preview `READY` with passing unit tests confirms code/build readiness only, not the fully paid customer-journey acceptance stipulated in roadmap phase 5. The phase 6 *release readiness code checks* may be prepared separately, but production rollout must remain blocked pending the above independent gates.
