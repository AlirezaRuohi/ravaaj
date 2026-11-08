# Ravaaj: encrypted, independent Backblaze B2 backups (not Cloudflare)

Status: **not yet verified with a successful backup and independent restore rehearsal**. This provides an offsite encrypted `public`-schema dump ONLY.
It is **not a proven full Supabase disaster-recovery backup**, does NOT include managed
`auth` / `storage` schemas or uploaded Supabase Storage objects, and does NOT prove
restore. Admin /admin/backups must keep restore and manual buttons disabled.

## Why Backblaze B2
- First 10 GB of B2 storage is free according to Backblaze (usage beyond limits can cost money).
- Private buckets and bucket-restricted application keys.
- Native Backblaze B2 uploads via rclone (not the S3-compatibility layer); no Cloudflare dependency.
- Production PostgreSQL 17 source is read-only; local archive is encrypted with `age` before upload.
- Secret decryption key stays **outside** GitHub, Vercel and Backblaze.

## Owner setup (no passwords in issues, chat, commits or application logs)
1. In Backblaze B2 create the account and private bucket `ravaaj-prod-db-backups`
   (if name is unavailable choose a globally unique private name).
   Never make the bucket public. Configure billing caps/alerts and a lifecycle
   strategy; do not rely on keeping unlimited daily backups within 10 GB.
2. Create a **bucket-scoped** B2 Application Key for that bucket, with only the
   required Read + Write permissions (list/get/put). Do **not** use the master key.
   Backblaze calls the two credentials `keyID` and `applicationKey`.
3. On a trusted offline device install `age` and run:
   `age-keygen -o ravaaj-b2-backup-identity.txt`
   Keep the secret identity securely **offline, in two separate protected copies**.
   Extract the PUBLIC recipient `age1...` from the command output.
   Losing the private identity means uploaded files **cannot be restored**.
4. This repository is PRIVATE. GitHub Free does not support **environment
   secrets** for private repositories, so this workflow intentionally uses
   **repository-level secrets** (Actions) and a checked `master` ref.
   GitHub -> repository Settings -> Secrets and variables -> Actions -> Secrets
   -> New repository secret. Add these **repository secrets**:
   - `BACKUP_SOURCE_DATABASE_URL`: reviewed source connection string for Supabase
     production project `gwsamcgoxpszwkfhfbzk`, preferably a separate least-
     privileged backup-read role. Never use staging or paste this URL into chat.
   - `BACKBLAZE_B2_KEY_ID`: scoped B2 key ID.
   - `BACKBLAZE_B2_APPLICATION_KEY`: scoped B2 application key.
   For the native API, the bucket-scoped key must allow B2 `listBuckets`,
   `listFiles`, `readFiles` and `writeFiles` operations. If a permission
   error occurs, review key capabilities (not the database password).
   In the **Variables** tab -> New repository variable add:
   - The previous `BACKBLAZE_B2_ENDPOINT` variable is no longer read by this
     worker because it uses B2's native API. It can be left as is.
   - `BACKBLAZE_B2_BUCKET`: private bucket name.
   - `BACKUP_AGE_RECIPIENT`: PUBLIC `age1...` string only.
   The former `BACKBLAZE_B2_ENDPOINT` Variable is no longer read; it may be removed.
   Repository secrets are accessible to other eligible repository workflows:
   keep `master` protected and review workflow/CI changes carefully.
   The present workflow refuses execution except on `master`, and manual runs
   additionally require the actor `AlirezaRuohi`.
5. In the same GitHub Actions **Variables** tab, leave
   `BACKUP_B2_SCHEDULE_ENABLED=false` for manual tests. Set
   `BACKUP_B2_ENABLED=true` **only for an authorized manual smoke test**.
   The job is restricted to the `master` branch and manual dispatch by
   `AlirezaRuohi`. If unset or false, all jobs are skipped.
   **Daily scheduling is separately disabled by default**: do not set
   `BACKUP_B2_SCHEDULE_ENABLED=true` until a successful encrypted backup AND
   independent restore rehearsal have both been confirmed.
   After a manual smoke test, set `BACKUP_B2_ENABLED=false` again.
6. After the manual job completes, verify a new `.tar.age` object inside the
   private B2 bucket. The worker transfers encrypted data with rclone's
   Backblaze B2 **native** API, checks remote metadata (length + B2 SHA1), and
   during a manual run reads back the encrypted remote file and confirms its
   full **SHA256** matches the local encrypted archive. This verifies the
   ciphertext transfer, but NOT restoration or plaintext database integrity.
   It does not save or expose the age private identity on the CI runner.

## Restore and release gate — STILL REQUIRED
- Obtain an **independent PostgreSQL 17 test database**, never Production.
- Download a backup via a tightly scoped, audited B2 read credential.
- Decrypt **offline or in a dedicated protected restore runner** using the
  private `age` identity (never store it as a repository secret).
- Inspect the dump with `pg_restore --list`; restore to an empty separate DB
  with suitable extensions, then check row counts, constraints, the admin
  account and application read paths. Compare snapshots, log SHA/date/job ID.
- Test the blog migrations ONLY on that restored copy.
- Supabase Auth and Storage metadata/object restoration needs additional
  export procedures. Do not describe `public`-only dump as full recoverability.
- Until restore rehearsal is verified, `BLOG_CMS_RELEASE_APPROVAL` must remain
  unset and the Production blog remains NO-GO.
- A GitHub Actions scheduled workflow, not the Vercel request handler, performs
  the backup. The owner-only admin buttons are **not** wired to workflow dispatch
  by this PR; adding such dispatch requires extra security review and MFA recheck.

Workflow: `.github/workflows/backblaze-b2-backup.yml`.
Script: `scripts/backup/backblaze-b2-backup.sh`.
