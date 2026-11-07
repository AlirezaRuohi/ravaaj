# Ravaaj: encrypted, independent Backblaze B2 backups (not Cloudflare)

Status: **DRAFT / NOT ENABLED**. This provides an offsite encrypted `public`-schema dump ONLY.
It is **not a proven full Supabase disaster-recovery backup**, does NOT include managed
`auth` / `storage` schemas or uploaded Supabase Storage objects, and does NOT prove
restore. Admin /admin/backups must keep restore and manual buttons disabled.

## Why Backblaze B2
- First 10 GB of B2 storage is free according to Backblaze (usage beyond limits can cost money).
- Private buckets and bucket-restricted application keys.
- S3-compatible uploads; no Cloudflare dependency.
- Production PostgreSQL 17 source is read-only; local archive is encrypted with `age` before upload.
- Secret decryption key stays **outside** GitHub, Vercel and Backblaze.

## Owner setup (no passwords in issues, chat, commits or application logs)
1. In Backblaze B2 create the account and private bucket `ravaaj-prod-db-backups`
   (if name is unavailable choose a globally unique private name).
   Record the exact Bucket **Endpoint**, `https://s3.<REGION>.backblazeb2.com`.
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
   In the **Variables** tab -> New repository variable add:
   - `BACKBLAZE_B2_ENDPOINT`: the bucket's exact HTTPS S3 endpoint.
   - `BACKBLAZE_B2_BUCKET`: private bucket name.
   - `BACKUP_AGE_RECIPIENT`: PUBLIC `age1...` string only.
   Repository secrets are accessible to other eligible repository workflows:
   keep `master` protected and review workflow/CI changes carefully.
   The present workflow refuses execution except on `master`, and manual runs
   additionally require the actor `AlirezaRuohi`.
5. In the same GitHub Actions **Variables** tab, set
   `BACKUP_B2_ENABLED=true` **only after** all earlier steps are complete,
   this PR is reviewed/merged, the source backup role is verified read-only,
   and a trusted restore rehearsal plan exists. Until then, leave it absent
   or set to `false`. Once enabled, run manually on the `master` branch
   as repository owner `AlirezaRuohi`, inspect the log, and verify B2.
6. After the job completes, verify a new encrypted object in the private B2
   bucket. The workflow verifies that the uploaded encrypted file has the same
   length and SHA-256 metadata as the locally encrypted object.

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
