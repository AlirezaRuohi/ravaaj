import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

const migration = read("prisma/migrations/20260825120000_repair_admin_account_runtime_contract/migration.sql");
const schemaHelpers = read("lib/auth/admin-schema.ts");
const createRoute = read("app/api/admin/admins/route.ts");
const mutateRoute = read("app/api/admin/admins/[id]/route.ts");
const auth = read("lib/auth/admin-auth.ts");

test("idempotent repair migration restores the whole admin account contract", () => {
  for (const column of ["userId", "mustChangePassword", "mfaEnabled"]) {
    assert.match(migration, new RegExp(`ADD COLUMN IF NOT EXISTS "${column}"`));
  }
  assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS "admin_users_userId_key"/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "admin_sessions"/);
  assert.match(migration, /admin_users_userId_fkey/);
  assert.match(migration, /admin_sessions_adminId_fkey/);
  // Re-running the file must stay safe, so no bare DDL is allowed.
  assert.doesNotMatch(migration, /ADD COLUMN "(?!IF)/);
  assert.doesNotMatch(migration, /^CREATE (UNIQUE )?INDEX "/m);
});

test("admin schema capabilities are probed from the database and fail open", () => {
  assert.match(schemaHelpers, /information_schema\.columns/);
  assert.match(schemaHelpers, /to_regclass\(current_schema\(\) \|\| '\.admin_sessions'\)/);
  assert.match(schemaHelpers, /return MIGRATED_ADMIN_SCHEMA/);
  assert.match(schemaHelpers, /export function forgetAdminSchemaCapabilities/);
});

test("admin creation writes only the columns the database actually has", () => {
  // Prisma inlines static `@default` values into every INSERT, so dropping a
  // field from `data` is not enough on a database that is one migration behind.
  assert.match(schemaHelpers, /export async function insertAdminUserForSchema/);
  assert.match(schemaHelpers, /capabilities\.linkedUserColumn, column: "userId"/);
  assert.match(schemaHelpers, /capabilities\.firstLoginColumn, column: "mustChangePassword"/);
  assert.match(schemaHelpers, /INSERT INTO "admin_users"/);
  assert.match(schemaHelpers, /"createdAt"/);
  assert.match(schemaHelpers, /"updatedAt"/);
  assert.match(createRoute, /insertAdminUserForSchema\(input, current\)/);
  assert.match(createRoute, /mustChangePassword: true/);
});

test("duplicate admin identities stay a 409 on the raw write path", () => {
  assert.match(schemaHelpers, /code === "P2010" && String\(meta\?\.code \?\? ""\) === "23505"/);
  assert.match(createRoute, /adminUniqueViolationField\(error\)/);
  assert.match(createRoute, /duplicate === "userId"/);
  assert.match(createRoute, /status: 409/);
  assert.match(createRoute, /isDatabaseSchemaDriftError\(error\)/);
  assert.match(createRoute, /status: 503/);
});

test("admin reads and updates pick their projection from the live schema", () => {
  assert.match(createRoute, /function adminSelectFor/);
  assert.match(createRoute, /adminListWithoutFirstLoginSelect/);
  assert.match(createRoute, /adminListLegacySelect/);
  assert.match(mutateRoute, /function mutationSelectFor/);
  assert.match(mutateRoute, /isMissingFirstLoginColumn\(error\) \|\| isMissingAdminLinkColumn\(error\)/);
  assert.match(auth, /if \(!capabilities\.firstLoginColumn\)/);
});

test("the first-login column probe cannot swallow an unrelated missing column", () => {
  const start = auth.indexOf("export function isMissingFirstLoginColumn");
  const end = auth.indexOf("export function isMissingAdminLinkColumn");
  const predicate = auth.slice(start, end);

  assert.ok(start >= 0 && end > start, "both drift predicates must exist");
  assert.match(predicate, /message\.includes\("mustChangePassword"\)/);
  const executable = predicate.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(executable, /code === "P2022"/);
});
