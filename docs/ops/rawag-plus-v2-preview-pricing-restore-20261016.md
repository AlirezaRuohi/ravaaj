# Rawag Plus V2 — Preview pricing and database rehearsal (2026-10-16)

This is **Preview only**. No Production databases, payment gateways or paid entitlements were changed.

## Pricing catalog
- Account-scoped Discover: 198,000 IRT for 1 month.
- Workspace-scoped Growth: 890,000 IRT for 1 month.
- Peak: 1,790,000 IRT for 1 month.
- Term discounts: 3 months 5%; 6 months 10%; 12 months 20%, rounded to the nearest 1,000 IRT.
- One-time benefit quotas (boosts, LinkedIn, articles and consultation) **do not multiply by months**. Campaign quotas retain their monthly windows.
- The Preview-only database has 12 active plan term prices and 51 price rows spanning 18 add-on codes. Monthly/recurring addons have four term options; one-off services have a single baseline option.

| Service code | Preview 1-month or per-order baseline IRT |
| --- | ---: |
| ad-free | 108000 |
| prelaunch-chat | 22000 |
| partner-offers | 98000 |
| product-selection-guide | 49000 |
| personal-alerts | 14000 |
| priority-support | 32000 |
| content-boost | 500000 |
| feedback-forms-reactions | 34000 |
| advanced-conversation-management | 69000 |
| advanced-analytics-report | 168000 |
| special-badges-themes | 59000 |
| linkedin-introduction | 169000 |
| article-with-link | 259000 |
| followers-campaign | 48000 |
| message-credit | 29000 |
| extra-member | 78000 |
| extra-media-space | 49000 |
| launch-growth-review-session | 350000 |

These amounts are **Preview test configuration**, not authority to charge end users. Baseline rows for service variants such as SMS count, meeting length, and alternative boost durations do **not** imply those variants are purchasable yet. A future production approval must verify offer descriptions, units and cost of fulfillment. New baseline rows were inserted only into an empty Preview catalog with no overwriting of existing prices. Subsequent admin edits go through the audited admin interface.

## Database backup and restore rehearsal

Neon project: `rawag-v2-test`, database `rawag_v2_test`.
- Working Preview DB branch: `br-square-dew-b81sdm5y`. Schema: 112 tables, 1,415 columns, 456 indexes, 189 foreign keys.
- Independent **before-pricing copy**: `br-odd-boat-b83l8jq7`. Read-only comparison confirmed identical schema counts, 1 user and no prices.
- After pricing, working branch confirmed 12 plan rows + 51 add-on prices and the same schema counts, without affecting the preserved copy.
- Native Neon snapshot `snap-shy-lake-b8r7aipw` from the root branch `br-wandering-breeze-b85mh3xi`, restored independently as `br-green-bar-b8vycy3e`. Verification confirmed 0 tables on both root and restored copy. This exercises the snapshot restore workflow, **not** restoration of the 112-table Preview staging clone: Neon disallows snapshots on its child branch.
- All of this is on the isolated free Neon project; the live application's Production DB has not been touched.

## Migration ledger limitation

The repo contains 88 Prisma migration directories, but the 112-table Preview clone has no `_prisma_migrations` ledger. Therefore, it is unsafe to create synthetic records that pretend all migrations were executed, and a normal `prisma migrate deploy` has **not** been independently rehearsed on this clone. Before any future Production release, reconcile real Prisma migration history against the actual schema in a separate authorized environment and rehearse a restorable backup. Never use `db push`, `migrate reset` or speculative baseline rows on a connected customer DB.

## Verification and scope
- Pricing page reads only approved, active, IRT-currency plan/add-on prices from the server on each request, including each 1/3/6/12 month term.
- Page is `noindex,nofollow`; checkout, demos and the manual bank-transfer method keep their independent server-side financial gates.
- Manual user/admin tests are intentionally delegated to the owner and are **not recorded as passed** before they are executed.
