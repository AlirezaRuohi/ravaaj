# Rawag Phase 5 — growth operations hardening (2026-10-15)

## Scope

- Growth/Peak monthly and once-per-purchase quotas remain governed by the approved V2 contract and guarded flags.
- Admins with `settings.manage` can configure concurrent capacity for seven-day boost placements and consultations from `/admin/plus-v2/growth`.
- Capacity is persisted in the existing `admin_records` table (`rawag_plus_v2_growth_capacity`), without a migration or deploy per price/capacity change.
- Update requests require matching `expectedUpdatedAt`, same-origin, session, rate limits and an audit record in the same transaction. Zero slots blocks new reservations without removing existing ones.
- Concurrent booking stays controlled by existing PostgreSQL advisory locks and serializable reservation logic.
- Follower campaign `deliveredRecipients` now increments by the number of newly recorded delivery rows, not by the pre-consent candidate list. A late opt-out is not counted as reached. Existing per-recipient deduplication and notification consent validation remain in place.
- No additional sales, paid fulfillment or campaign delivery flags are enabled by this change.

## Preview datasource

- The Vercel Preview branch `feat/rawag-phase34-integrated-20261015` uses a branch-scoped `DATABASE_URL` pointing at Neon project `rawag-v2-test`, branch `rawag-integration-test-20261015`.
- Production `DATABASE_URL` is unchanged. The Preview datasource is independent and may contain non-production test records; it must never be used for production payments.
- A new Preview deployment must complete after the environment variable is saved before `/pricing` can read it. Test the endpoint and inspect runtime logs.
- Public `/pricing` remains `noindex`, and the legacy preview redirect is preserved.

## Acceptance still required before going live

- Test actual concurrent reservations, cancellation, subscription expiration and booking dates on the Neon branch. Unit/static tests alone cannot prove isolation.
- Validate all 18 add-on fulfillment adapters, signed provider callbacks, returns/refunds, admin approvals and historical price snapshots.
- Test signed-in mobile/desktop RTL, accessibility and user consent without disclosing follower contact data.
- Review real staffing capacity and contracts; enablement of `RAWAG_PLUS_V2_GROWTH_ENABLED` must follow the production release gate.
- Never claim that a 200 preview response means that paid production features are live.
