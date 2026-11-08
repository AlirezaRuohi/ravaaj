#!/usr/bin/env bash
# Ravaaj production public-schema backup -> client-side age encryption -> private Backblaze B2.
# This is deliberately NOT a restore rehearsal and does not write to Production.
set -Eeuo pipefail
umask 077

fail() { printf 'Backup failed: %s\n' "$*" >&2; exit 1; }
for name in BACKUP_SOURCE_DATABASE_URL BACKBLAZE_B2_KEY_ID BACKBLAZE_B2_APPLICATION_KEY BACKBLAZE_B2_ENDPOINT BACKBLAZE_B2_BUCKET BACKUP_AGE_RECIPIENT; do
  [[ -n "${!name:-}" ]] || fail "missing required configuration: $name"
done
# A wrong database target must not silently produce a seemingly valid Production backup.
[[ "$BACKUP_SOURCE_DATABASE_URL" == *"gwsamcgoxpszwkfhfbzk"* ]] ||
  fail "database URL does not identify the reviewed Ravaaj Production Supabase project"
[[ "$BACKBLAZE_B2_ENDPOINT" =~ ^https://s3\.([a-z0-9-]+)\.backblazeb2\.com/?$ ]] ||
  fail "Backblaze endpoint must be a regional https://s3.REGION.backblazeb2.com URL"
b2_region="${BASH_REMATCH[1]}"
[[ "$BACKBLAZE_B2_BUCKET" =~ ^[a-z0-9][a-z0-9-]{4,48}[a-z0-9]$ ]] ||
  fail "invalid Backblaze bucket name"
[[ "$BACKUP_AGE_RECIPIENT" == age1* ]] || fail "BACKUP_AGE_RECIPIENT must be an age public recipient"
for tool in age aws sha256sum stat tar; do
  command -v "$tool" >/dev/null 2>&1 || fail "$tool is required"
done
# GitHub-hosted runners may have an older pg_dump first in PATH.
# Always use the reviewed PostgreSQL 17 client installed in the workflow.
pg17_bin="/usr/lib/postgresql/17/bin"
pg17_dump="$pg17_bin/pg_dump"
pg17_restore="$pg17_bin/pg_restore"
[[ -x "$pg17_dump" ]] || fail "PostgreSQL 17 pg_dump not installed at expected path"
[[ -x "$pg17_restore" ]] || fail "PostgreSQL 17 pg_restore not installed at expected path"
"$pg17_dump" --version | grep -Eq 'PostgreSQL\) 17\.' || fail "pg_dump PostgreSQL 17 required"
"$pg17_restore" --version | grep -Eq 'PostgreSQL\) 17\.' || fail "pg_restore PostgreSQL 17 required"
printf 'Selected backup tools: %s; %s\n' "$("$pg17_dump" --version)" "$("$pg17_restore" --version)"

workdir="$(mktemp -d)"
cleanup() { rm -rf -- "$workdir"; }
trap cleanup EXIT
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
run_id="${GITHUB_RUN_ID:-local}"
run_attempt="${GITHUB_RUN_ATTEMPT:-1}"
[[ "$run_id" =~ ^[0-9a-zA-Z_-]+$ && "$run_attempt" =~ ^[0-9a-zA-Z_-]+$ ]] ||
  fail "invalid run identifier"
object_key="production/public/${stamp}-${run_id}-${run_attempt}.tar.age"

# pg_dump is read-only. Limit scope to the application's public schema;
# auth/storage managed schemas and actual Storage objects are not covered.
"$pg17_dump" --format=custom --no-owner --no-acl --schema=public \
  --file="$workdir/database.dump" "$BACKUP_SOURCE_DATABASE_URL"
"$pg17_restore" --list "$workdir/database.dump" > "$workdir/archive.list"
dump_bytes="$(stat -c '%s' "$workdir/database.dump")"
(( dump_bytes >= 1024 )) || fail "dump is unexpectedly small"
toc_lines="$(wc -l < "$workdir/archive.list")"
(( toc_lines >= 30 )) || fail "dump archive contains too few TOC entries"
dump_sha="$(sha256sum "$workdir/database.dump" | cut -d' ' -f1)"
cat > "$workdir/manifest.txt" <<EOF
project=ravaaj
source_project_ref=gwsamcgoxpszwkfhfbzk
schema=public
format=pg_dump_custom
created_at_utc=$stamp
uncompressed_dump_bytes=$dump_bytes
toc_lines=$toc_lines
dump_sha256=$dump_sha
restore_rehearsal=not_run
EOF

# Encrypt the archive AND the internal manifest before any network upload.
tar -C "$workdir" -cf "$workdir/package.tar" database.dump manifest.txt
age -r "$BACKUP_AGE_RECIPIENT" -o "$workdir/package.tar.age" "$workdir/package.tar"
encrypted_bytes="$(stat -c '%s' "$workdir/package.tar.age")"
encrypted_sha="$(sha256sum "$workdir/package.tar.age" | cut -d' ' -f1)"
(( encrypted_bytes > 1024 )) || fail "encrypted backup is unexpectedly small"

export AWS_ACCESS_KEY_ID="$BACKBLAZE_B2_KEY_ID"
export AWS_SECRET_ACCESS_KEY="$BACKBLAZE_B2_APPLICATION_KEY"
export AWS_DEFAULT_REGION="$b2_region"
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
unset AWS_SESSION_TOKEN || true
b2_endpoint="${BACKBLAZE_B2_ENDPOINT%/}"
aws --endpoint-url "$b2_endpoint" s3api put-object \
  --bucket "$BACKBLAZE_B2_BUCKET" \
  --key "$object_key" \
  --body "$workdir/package.tar.age" \
  --metadata "encrypted-sha256=$encrypted_sha,backup-scope=public"

# Check remote object visibility, encrypted byte count and checksum metadata.
remote_bytes="$(aws --endpoint-url "$b2_endpoint" s3api head-object \
  --bucket "$BACKBLAZE_B2_BUCKET" --key "$object_key" \
  --query ContentLength --output text)"
remote_sha="$(aws --endpoint-url "$b2_endpoint" s3api head-object \
  --bucket "$BACKBLAZE_B2_BUCKET" --key "$object_key" \
  --query 'Metadata."encrypted-sha256"' --output text)"
[[ "$remote_bytes" == "$encrypted_bytes" && "$remote_sha" == "$encrypted_sha" ]] ||
  fail "B2 HEAD validation failed (do not mark this backup verified)"
printf 'Encrypted backup upload verified (scope=public, bytes=%s, sha256=%s, key=%s).\n' \
  "$encrypted_bytes" "$encrypted_sha" "$object_key"
printf 'Restore rehearsal NOT performed. Do not mark Production release backup gate GO.\n'
