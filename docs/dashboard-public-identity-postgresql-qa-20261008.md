# Rawag public profile — isolated PostgreSQL migration and restore QA

Date: 2026-10-08
Source repository: `AlirezaRuohi/rawag`, PR #65
Migration: `prisma/migrations/20261008021500_person_public_portfolio_links/migration.sql`

## Execution environment
- Vercel Sandbox assigned to the Rawag project; a temporary, isolated PostgreSQL 18.6 instance, without Production database credentials or a connection to Production.
- Fresh database `rawag_full_schema_qa`; all 80 project migration SQL files applied in chronological order with PostgreSQL `ON_ERROR_STOP=1`.
- A separate, smaller fixture was also used to validate the portfolio SQL in isolation and repeat execution.
- The schema sequence was applied directly with `psql`, not using a full Prisma-generated migration ledger. This is a SQL rehearsal, not a claim of running `prisma migrate deploy` against Production.

## Full-schema data fixture and assertions (executed and passed)
- Seeded three users and three linked `user_public_profiles` rows **before** applying the final portfolio migration:
  - A legacy record with `portfolioUrl=https://old.example.org/portfolio`
  - A legacy `NULL` portfolio URL
  - A legacy whitespace-only portfolio URL
- Executed the exact additive portfolio SQL as migration #80.
- Asserted the old nonempty URL maps to `[{id:"legacy",title:"",url:"https://old.example.org/portfolio"}]`.
- Asserted both missing/blank legacy values become `[]`.
- Updated one previously migrated record to **explicit** `[]`; another record to two separately titled new portfolio links.
- Re-ran migration #80; verified explicit deletion stayed empty and the two-link array was not overwritten. Existing fixture users/profiles remained intact.
- Created a full custom-format `pg_dump` and restored it using `pg_restore --exit-on-error --no-owner --no-privileges` into **another** isolated database `rawag_full_restore_qa`.
- Re-ran all data assertions on the restored database, with success.

## Observed output
```json
{"tables":91,"constraints":1038,"users":3,"publicProfiles":3,"restored":true,"backupBytes":358863}
```

```
PASS: 80 SQL migrations, old/new portfolio fixture,
migration rerun, full-schema pg_dump and restore
```

## Verification limits and remaining acceptance gates
This proves the ordered migration SQL can be applied to a **fresh isolated PostgreSQL 18.6 schema**, that the portfolio backfill is compatible with representative legacy data, and that a full-schema backup restores correctly. It does **not** establish:
- Success of the same migration against an anonymized copy of existing Production data with unknown data anomalies.
- Production backup/restore, Production database connectivity, nor `scripts/verify-database-backup.ts` execution. None were attempted.
- Authenticated browser E2E runs, screenshot matrix for the editor, real-user headline persistence, focus/screen-reader verification, or actual payment and refund gateway settlement.
- That Preview has `DATABASE_URL`; the latest Preview build previously lacked this variable.

The PR should stay Draft and Production should remain unchanged until those additional gates are tested in an isolated environment with a real dev/test session.

## Existing Rawag backup verifier — executed against the isolated full schema

After full-schema restore testing, the **unmodified source** of `scripts/verify-database-backup.ts` was executed in the same sandbox using Node 22's TypeScript type stripping, and the isolated `rawag_full_schema_qa` PostgreSQL connection. No Production URL or credentials were passed to the script.

Observed terminal result:

```text
Backup و بازیابی کامل موفق بود (350 KiB).
{"tables":91,"constraints":1038,"users":3,"products":0,"needs":0,"campaigns":0,"payments":0,"adminRecords":0}
DROP DATABASE
PASS Rawag existing backup verification script in isolated database
```

The verifier created its own temporary restore database and removed it after validation. The separate full-schema restore, described above, additionally asserted the migrated portfolio records after restoration.

## Authenticated browser QA runner — added, NOT YET EXECUTED

`tests/mobile/public-profile-authenticated.spec.ts` now targets the actual SSR-protected editor route and real GET/PATCH endpoints. It only runs if the test runner explicitly provides `RAWAG_E2E_ISOLATED_DB=1` and a valid, safely stored test-account `RAWAG_E2E_STORAGE_STATE`. A separate `RAWAG_E2E_USERNAMELESS_STORAGE_STATE` is required for the no-username gate tests. The tests enforce the local base URL and use QA-only data, and restore the original profile payload in `finally`.

When the local Next.js application, isolated Postgres, isolated Redis, and both QA sessions are available, run:

```bash
RAWAG_E2E_ISOLATED_DB=1 \
RAWAG_E2E_STORAGE_STATE=/private/qa-profile-state.json \
RAWAG_E2E_USERNAMELESS_STORAGE_STATE=/private/qa-no-username-state.json \
yarn playwright test tests/mobile/public-profile-authenticated.spec.ts
```

The spec includes: 320/375/390/768/1024/1440 layouts, screenshot matrix for the three tabs, keyboard navigation, inline URL errors, real headline persistence and public rendering, a private draft without username, and two portfolio links plus one Instagram link persisting across refresh. These **are authored tests, not run tests**, and screenshot artifacts have **not** been collected.

A full manual screen-reader audit, true native 200% browser zoom, real payment/refund PSP sandbox outcomes, and anonymized Production-data migration rehearsal remain separate acceptance gates.
