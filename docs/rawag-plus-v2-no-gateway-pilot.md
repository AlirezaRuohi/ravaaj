# Rawag Plus V2 — Gateway-free Staging acceptance lane
Date: 2026-10-12

## Boundary: no payment provider

The owner has explicitly stated that there is **no connected payment gateway**. Therefore do not invent an external gateway, mark payments as `success`, record fake financial receipts, grant paid orders with amount zero, or show actionable paid checkout. Both existing POST purchase endpoints must keep returning their fail-closed 409 response. Provider payment/refund E2E remains deferred and **cannot be marked complete**. Existing subscription/gift/payment records in Production are not modified.

## Implemented for testing without a gateway

- A **preview-only, superadmin-only**, controlled trial grant at `/admin/plus-v2/pilot`, linked from the unified V2 pricing panel, with POST/GET at `/api/admin/plus-v2/pilot`.
- A trial is an honest `trialing` scoped `PlusV2Subscription`, with `accessSource = internal_preview`, `sourcePaymentId = null`, 1–7 days, cancel-at-end, and separate immutable admin plus subscription audit events. No financial purchase, no price snapshot and no automatic renewal.
- Trial grants require an existing active user. Workspace-scoped Growth/Peak requires that recipient already holds an active finance-authorized membership and has no overlapping legacy Pro. All V2 overlap rules are enforced using existing exclusion constraints; parallel conflicting requests fail.
- Explicit revocation is limited to a record with `accessSource=internal_preview` and no source payment, never a verified paid purchase. Revocation is audited. Expiration happens by end timestamp without deleting content, participants or history.
- Anti-abuse: CSRF/same-origin, admin authentication and *superadmin* role, per-admin rate limits, bounded JSON, reason for each grant/revoke, transaction locks and no-store headers.
- **Default OFF:** `RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED` must be explicitly enabled. Production is rejected even when the flag is set.
- **Independent Staging DB proof required**, not just a Preview domain: live `DATABASE_URL` (and `DIRECT_URL` if set) identities must match `RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY` and be different from `RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY`. All identities are `lowercase-hostname/database-name`, never credentials. No staging DB has been identified through connected Railway/Supabase projects, so **no flag was enabled and no actual trial was issued**.

## Staging operator workflow — prerequisites not executed

1. Provision a *new* isolated Rawag PostgreSQL Staging database, separate hostname/database from Production and unrelated projects. Create a sanitized snapshot with authorized test accounts only.
2. Set Preview-specific `DATABASE_URL` and `DIRECT_URL` to that Staging DB, not to any Production URI. Double-check the two host/database identities using a secure operator environment. Do not share credentials in chats, commits or logs.
3. Configure `RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY` to Production hostname/database **without passwords**, `RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY` to the verified Staging identity and `RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED=true` **only in staging preview**. If pooled and direct connection endpoints have different hostnames, the fail-closed check will reject them until the operator uses an explicitly verified consistent connection or the policy is reviewed.
4. Run `yarn release:plus-v2:staging-preflight`. This validates identity and runs only `prisma migrate status`; it does **not** apply changes.
5. After an independent backup and written approval, apply the reviewed V2 additive migrations to that Staging database using existing controlled migration procedures. Repeat the read-only preflight. Never `migrate reset`, `db push`, or restore into Production.
6. Turn on only the specific non-payment V2 feature flag under test, e.g. `RAWAG_PLUS_V2_DISCOVER_ENABLED=true` or `RAWAG_PLUS_V2_GROWTH_ENABLED=true`, in Staging Preview only. Keep all `RAWAG_PLUS_V2_*SALES*`, `RAWAG_PLUS_V2_*CHECKOUT*`, and payment fulfillment flags **OFF**.
7. Sign in as a designated test superadmin; grant a 1–7-day test plan to a designated Staging user (Grow/Peak needs a finance-authorized workspace). Check customer entitlement, maker roles, month-anchored quotas, scoped chat, consents, growth booking, ad suppression, downgrade and expiration. Test both revocation and repeated requests. Record QA artifacts and database audit IDs.
8. Run concurrency tests with two Staging connections, performance and RTL mobile/browser checks, backup/restore on a disposable staging clone, and verify rollback into last safe preview. Keep financial test scenarios as **blocked pending a real provider**.
9. Disable the pilot flag once testing concludes and revoke pilot grants explicitly beforehand if early deactivation is needed. Offboarding must not delete content; subscriptions automatically cease to grant access after their expiration.

## Known acceptance blockers

- **Staging is not available in the connected services**; Railway exposes projects unrelated to Rawag and the only connected Supabase project is not Rawag. None were modified.
- GitHub CI quality jobs on prior commits show failure with missing job logs; this is not equivalent to an application test failure or success. CI needs infrastructure/log access before approval.
- No live gateway, callback verification, chargeback or refund. No claim of real purchase, paid-fulfillment, or production sale.
- Not all 18 individual add-on benefit adapters are wired to independent credits/usage. No pilot trial simulates a paid add-on order.
- Manual mobile/RTL/keyboard/SEO/load, real DB concurrency, migration+restore rehearsals and gradual launch remain unverified.

## Required release decision

This PR is a **Preview code/testing path**, not Phase 1–6 operational completion. Keep it Draft and do not merge into Production before staging tests, CI, and explicit release approval. Production V2 release gate remains fail-closed and now also includes `RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED` in protected flags.
