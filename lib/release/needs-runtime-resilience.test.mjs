import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const routeSource = readFileSync(new URL("../../app/api/needs/route.ts", import.meta.url), "utf8") + readFileSync(new URL("../data/need-list.ts", import.meta.url), "utf8");
const needsSource = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const readySource = readFileSync(new URL("../../app/api/health/ready/route.ts", import.meta.url), "utf8");
const packageSource = JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8"));
const doctorSource = readFileSync(new URL("../../scripts/database-doctor.ts", import.meta.url), "utf8");
const migrationSource = readFileSync(
  new URL("../../prisma/migrations/20260719233000_repair_database_runtime_contract/migration.sql", import.meta.url),
  "utf8",
);

test("needs index remains available when optional enrichments fail", () => {
  assert.match(routeSource, /Promise\.allSettled/);
  assert.match(routeSource, /degradedReasons/);
  assert.match(routeSource, /ranking enrichment failed/);
  assert.match(routeSource, /solution enrichment failed/);
});

test("needs list tolerates every additive need column and has a legacy fallback", () => {
  assert.match(needsSource, /NEED_RUNTIME_COLUMNS/);
  assert.match(needsSource, /information_schema\.columns/);
  assert.match(needsSource, /listNeedsWithSchemaCompatibility/);
  assert.match(needsSource, /listLegacyNeedsFromAdminRecords/);
  assert.match(needsSource, /interaction enrichment failed; returning stored counters/);
  assert.match(needsSource, /AS "contentKind"/);
  assert.doesNotMatch(needsSource, /hasContentKind/);
  assert.doesNotMatch(needsSource, /hasCollectedAmount/);
});

test("readiness reports the complete needs runtime contract", () => {
  assert.match(readySource, /NEED_REQUIRED_COLUMNS/);
  assert.match(readySource, /missingColumns/);
  assert.match(readySource, /ستون‌های جاافتاده/);
  for (const column of ["id", "slug", "contentKind", "collectedAmount", "publishedAt", "updatedAt"]) {
    assert.match(readySource, new RegExp(`["]${column}["]`));
  }
});

test("database repair deploys migrations and verifies the full Prisma contract", () => {
  assert.equal(packageSource.scripts["db:doctor"], "prisma generate && tsx scripts/database-doctor.ts");
  const releaseRunner = readFileSync(new URL("../../scripts/db-release.mjs", import.meta.url), "utf8");
  assert.equal(packageSource.scripts["db:release"], "node scripts/db-release.mjs");
  assert.equal(packageSource.scripts.release, "yarn db:release");
  assert.match(releaseRunner, /\["migrate", "deploy"\]/);
  assert.match(releaseRunner, /\["scripts\/database-doctor\.ts"\]/);
  assert.match(releaseRunner, /\["admin:ensure"\]/);
  assert.ok(releaseRunner.indexOf('["migrate", "deploy"]') < releaseRunner.indexOf('["scripts/database-doctor.ts"]'));
  assert.ok(releaseRunner.indexOf('["scripts/database-doctor.ts"]') < releaseRunner.indexOf('["admin:ensure"]'));
  assert.match(doctorSource, /Prisma\.dmmf\.datamodel\.models/);
  assert.match(doctorSource, /missingTables/);
  assert.match(doctorSource, /missingColumns/);
  assert.match(doctorSource, /_prisma_migrations/);
});

test("idempotent repair migration restores the entire needs table contract", () => {
  assert.match(migrationSource, /CREATE TABLE IF NOT EXISTS "needs"/);
  for (const column of [
    "id", "slug", "title", "description", "status", "riskLevel", "contentKind",
    "authorUserId", "wantsCount", "testersCount", "willingToPayCount",
    "followerCount", "commentCount", "collectedAmount", "metadata",
    "publishedAt", "createdAt", "updatedAt",
  ]) {
    assert.match(migrationSource, new RegExp(`ADD COLUMN IF NOT EXISTS "${column}"`));
  }
  assert.match(migrationSource, /needs_counters_nonnegative/);
  assert.match(migrationSource, /needs_contentKind_status_updatedAt_idx/);
  assert.match(migrationSource, /needs_authorUserId_fkey/);
});


test("database doctor stays compatible with the project TypeScript target", () => {
  assert.doesNotMatch(doctorSource, /\b\d+n\b/);
  assert.match(doctorSource, /const ZERO_BIGINT = BigInt\(0\)/);
});
