# Rawag Plus V2 — Phase 4 growth services

Branch: `feat/rawag-plus-v2-phase4-growth-services-20261012`, based on Phase 3 commit `63db0cb`. Production branch untouched. This is a feature-flagged implementation; no live entitlement, payment, migration or campaign activation is claimed.

## Contract and service boundaries

- `RAWAG_PLUS_V2_GROWTH_ENABLED` is OFF by default. The service rejects mutations unless enabled and a verified Growth/Peak workspace subscription exists. No legacy Pro entitlement remapping.
- Maker roles allowed: owner, admin, content; finance-only collaborators do not manage growth content.
- 7-day boosts: Growth 1 and Peak 3 per anchored billing month. Review can schedule only a published product still belonging to the billed workspace. Admin chooses a future 7-day interval and checks overlap against the explicit nonzero `RAWAG_PLUS_V2_BOOST_SLOTS` capacity.
- LinkedIn: Growth 1 / Peak 2 requests per month. Real publication proof must be recorded before fulfillment.
- Article: Growth one in a three-month period after three uninterrupted months of Growth/Peak membership (excluding refunded/canceled periods); Peak one per month. Fulfillment requires an HTTPS publication proof.
- Follower campaigns: Growth 2 / 500 reserved recipients per month; Peak 6 / 2000. Reservations atomically check both counts. Only an explicitly consenting, still-following, active user with in-app channel allowed can receive an in-app notification. Per-recipient dedupe records and campaign cursor support bounded 50-candidate batches. No email, phone, SMS, or follower-contact export. Content is restricted to the chosen published product.
- Consultations: Growth 20 minutes; Peak 45 minutes. One per billing month. Admin books against `RAWAG_PLUS_V2_CONSULTATION_SLOTS` capacity, which must be configured. Pending requests and sessions at least 24 hours away can be canceled; no content or historical records are deleted.
- Price, plan limits and quota sources come from the existing typed catalog; no invented prices or conversions. No boost, view, engagement, sale or SEO-rank outcome is guaranteed.

## API, UI and persistence

- Maker `/me/revenue/plus-v2/growth` and `/api/me/revenue/plus-v2/growth`.
- Admin `/admin/plus-v2/growth` and `/api/admin/plus-v2/growth` behind `settings.manage`, rate limits, same-origin mutation checks and audit trails.
- Opt-in panel on signed-in published product detail pages and private `/api/plus-v2/growth/consent`; the panel appears only for existing workspace followers.
- Public, documented paid placement `/api/plus-v2/growth/boosts` rendered on home with separate sponsored disclosure, not mingled with organic ranking. Ad-free accounts suppress these placements.
- Additive Prisma migration `20261012133000_plus_v2_phase4_growth_services` has row constraints, unique idempotency keys, campaign delivery dedupe and fail-closed RLS.
- Cancellations of pending work release monthly reservations; scheduled sessions are only cancellable before the 24h window. Approved work is not silently refunded.
- Reserved human services remain in review/delivery queues even when the subscription expires.

## Acceptance checklist / not yet verified

The following release gates are mandatory before flipping the flag or declaring Phase 4 operationally done:

1. An isolated Rawag staging PostgreSQL instance loaded with a sanitized production-like snapshot. Run migration forward, rollback/restore rehearsal and schema doctor. Never use an unrelated Supabase project.
2. True DB integration tests for concurrent reservations, double idempotency keys, article continuity across monthly renewals, single available boost/consultation slot and 50-recipient delivery batches including opt-out races.
3. Signed-in browser walkthroughs on mobile 320/375/390/768 and desktop: plan activation, maker RBAC, pending/delivered/canceled states, explicit consent, in-app notification, owner transfer, ad-free suppression, privacy, Persian RTL and a11y.
4. Set and verify nonzero admin staffing and promotion capacity under reviewed environment configuration, not user inputs.
5. Verify GitHub CI quality runner, Vercel Preview READY for the final commit, and a real approved-provider Plus V2 payment path. Production promotion requires independent explicit authorization.

Phase 5 add-on checkout/entitlements must not begin until the Phase 4 acceptance checks succeed. No Production migrations, payments or feature switches are to be changed as part of this PR.
