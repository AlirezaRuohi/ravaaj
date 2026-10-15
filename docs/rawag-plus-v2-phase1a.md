# Rawag Plus V2 — Phase 1A: read-only entitlement foundation

This tranche intentionally does NOT implement checkout, payment fulfillment, activation endpoints, migrations on production, or changes to legacy `free` / `pro` grants.

## Added
- Additive Prisma tables `plus_v2_subscriptions` and `plus_v2_subscription_audit`.
- Account-bound `discover`, workspace-bound `growth`, dual-bound `peak`.
- Database range/shape constraints and exclusion of overlapping active/trialing periods, enforced with PostgreSQL `btree_gist`. This extension must be supported and rehearsed in the target DB **before** the migration is applied.
- Read-only `GET /api/me/revenue/plus-v2` scoped to an authenticated user and a workspace where they have active membership. Schema drift returns 503, never an invented free entitlement.
- Pure access resolver for discover + growth combinations; members of a workspace do not inherit the payer's account perks.
- UTC calendar-month service quota windows anchored to subscription period start, including annual billing. No pre-credit of all annual months.
- Unit tests for grants, expired periods, account/workspace isolation, overlaps and year-end date windows.

## Important safeguards
- This service is not wired into the legacy entitlement or payment flows.
- New Plus V2 entitlements are not used to grant live access until release gates pass.
- Adding a standalone `plus_v2_subscriptions` table deliberately avoids changing legacy `subscriptions`, subscriptions receipt history or payment callbacks.
- The database exclusion constraints protect within the V2 table. Phase 1B must additionally detect overlap with legacy paid `pro` periods before a V2 checkout or upgrade can activate.
- Phase 1B must implement serialized idempotent V2 purchase finalization, unique verified payment references, audit events, scope authorization, monthly and annual checkout validation, upgrade/proration/refund policies, and production migrations rehearsal before enabling any sale.
- A cancelled purchase/refund must change subscription status in the same durable transaction as the corresponding access revocation and auditable payment state.

Design notes: the current V2 preview UI is deliberately not modified by this backend tranche. Its major visual revision is deferred, using the upstream ui-ux-pro-max-skill rules recorded in AGENTS.md.
