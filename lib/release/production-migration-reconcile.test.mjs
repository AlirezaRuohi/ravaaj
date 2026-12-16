import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("production migration reconciliation is narrow, verified and history-safe", () => {
  const source = read("scripts/reconcile-production-migrations.mjs");
  const build = read("scripts/vercel-build.mjs");

  assert.match(source, /VERCEL_ENV !== "production"/);
  assert.match(source, /DATABASE_URL and DIRECT_URL are required/);
  assert.match(source, /20260822120000_link_admin_users_to_users/);
  assert.match(source, /20260822200000_admin_first_login_password/);
  assert.match(source, /20260823000000_admin_session_history/);
  assert.match(source, /assertNoForeignFailedMigration/);
  assert.match(source, /assertNoDuplicateAdminLinks/);
  assert.match(source, /assertNoOrphanAdminLinks/);
  assert.match(source, /assertNoOrphanAdminSessions/);
  assert.match(source, /CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_userId_key"/);
  assert.match(source, /admin_users_userId_fkey/);
  assert.match(source, /CREATE TABLE IF NOT EXISTS "admin_sessions"/);
  assert.match(source, /admin_sessions_adminId_fkey/);
  assert.match(source, /verifyAdminContract/);
  assert.match(source, /\["migrate", "resolve", "--applied", name\]/);
  assert.doesNotMatch(source, /(?:UPDATE|DELETE\s+FROM)\s+["']?_prisma_migrations/i);
  assert.doesNotMatch(source, /DROP\s+TABLE|TRUNCATE|migrate",\s*"reset"|db",\s*"push"/i);

  const release = read("scripts/db-release.mjs");
  const reconcile = release.indexOf('["scripts/reconcile-production-migrations.mjs"]');
  const migrate = release.indexOf('["migrate", "deploy"]');
  assert.ok(reconcile >= 0 && migrate > reconcile, "approved release reconciles known history before migrate deploy");
  assert.match(release, /DATABASE_RELEASE_APPROVED/);
  assert.match(build, /Database migrations, admin provisioning, repairs and release preflights belong to/);
});
