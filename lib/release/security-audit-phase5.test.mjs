import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const migration = read("prisma/migrations/20261109170000_public_data_api_lockdown/migration.sql");
const verifier = read("scripts/verify-public-data-api-lockdown.ts");
const productionBuild = read("scripts/vercel-build.mjs");
const ciMigration = read("scripts/ci-migrate-deploy.mjs");

test("public Data API lockdown enables default-deny RLS and removes browser-role grants", () => {
  assert.match(migration, /c\.relkind IN \('r', 'p'\)/);
  assert.match(migration, /ALTER TABLE %I\.%I ENABLE ROW LEVEL SECURITY/);
  assert.match(migration, /REVOKE ALL PRIVILEGES ON TABLE %I\.%I FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /REVOKE ALL PRIVILEGES ON SCHEMA public FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public/);
  assert.match(migration, /ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public/);
  assert.match(migration, /REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC, anon, authenticated/);
  assert.match(migration, /GRANT USAGE ON SCHEMA public TO postgres, service_role/);
  assert.match(migration, /NOTIFY pgrst, 'reload schema'/);
  assert.match(migration, /BEGIN;/);
  assert.match(migration, /COMMIT;/);
  assert.doesNotMatch(migration, /FORCE ROW LEVEL SECURITY/);
  assert.doesNotMatch(migration, /CREATE POLICY/);
  assert.doesNotMatch(migration, /FROM PUBLIC, anon, authenticated, service_role/);
});

test("production verifier checks browser denial and trusted Prisma/service-role continuity", () => {
  for (const contract of [
    "rlsEnabledOnEveryPublicTable",
    "anonymousSchemaAccessBlocked",
    "authenticatedSchemaAccessBlocked",
    "anonymousTableAccessBlocked",
    "authenticatedTableAccessBlocked",
    "trustedServerSchemaAccessPreserved",
    "currentPrismaTableAccessPreserved",
    "serviceRoleTableAccessPreserved",
    "serviceRoleFunctionAccessPreserved",
    "postgresFutureDefaultsLocked",
  ]) {
    assert.match(verifier, new RegExp(contract));
  }
  assert.match(verifier, /currentRoleBypassesRls/);
  assert.match(verifier, /currentRoleOwnershipGaps/);
  assert.match(verifier, /Production deployment must stop/);
});

test("CI provisions Supabase API roles and verifies the same migration contract", () => {
  assert.match(ciMigration, /CREATE ROLE anon NOLOGIN/);
  assert.match(ciMigration, /CREATE ROLE authenticated NOLOGIN/);
  assert.match(ciMigration, /CREATE ROLE service_role NOLOGIN BYPASSRLS/);
  assert.match(ciMigration, /GRANT ALL ON TABLES TO anon, authenticated, service_role/);
  assert.match(ciMigration, /runTsx\(\["scripts\/verify-public-data-api-lockdown\.ts"\]\)/);
});

test("Production migration verification runs immediately after Prisma migrate deploy", () => {
  const migrationIndex = productionBuild.indexOf(
    'run(executable("prisma"), ["migrate", "deploy"]);',
  );
  const verifierIndex = productionBuild.indexOf(
    'run(executable("tsx"), ["scripts/verify-public-data-api-lockdown.ts"]);',
  );
  const repairIndex = productionBuild.indexOf(
    'run(executable("tsx"), ["scripts/repair-personal-workspace-provisioning.ts"]);',
  );

  assert.ok(migrationIndex >= 0, "Production Prisma migration command must exist");
  assert.ok(verifierIndex > migrationIndex, "Lockdown verifier must run after migrations");
  assert.ok(repairIndex > verifierIndex, "Lockdown verifier must run before subsequent Production repairs");
});
