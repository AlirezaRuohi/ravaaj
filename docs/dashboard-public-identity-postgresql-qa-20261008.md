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
