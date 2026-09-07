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

  const phase6 = build.indexOf('run(yarn, ["quality:phase6"])');
  const reconcile = build.indexOf('run(process.execPath, ["scripts/reconcile-production-migrations.mjs"])');
  const migrate = build.indexOf('run(executable("prisma"), ["migrate", "deploy"])');
  assert.ok(phase6 >= 0 && reconcile > phase6, "reconciliation must run after all release gates");
  assert.ok(migrate > reconcile, "migrate deploy must run after known history drift is reconciled");
});
