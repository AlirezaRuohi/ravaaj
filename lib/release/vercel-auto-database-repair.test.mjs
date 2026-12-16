import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../scripts/vercel-build.mjs", import.meta.url), "utf8");
const workflow = await readFile(new URL("../../.github/workflows/release-database.yml", import.meta.url), "utf8");
const repair = await readFile(
  new URL("../../prisma/migrations/20260907043500_repair_core_operational_runtime_contract/migration.sql", import.meta.url),
  "utf8",
);

test("Vercel builds the application before the manually approved database release", async () => {
  const generateIndex = source.indexOf('run(executable("prisma"), ["generate"])');
  const qualityIndex = source.indexOf('run(yarn, ["quality:phase5"])');
  const unitIndex = source.indexOf('run(yarn, ["test:unit"])');
  const buildIndex = source.indexOf('run(executable("next"), ["build"])');
  const release = await readFile(new URL("../../scripts/db-release.mjs", import.meta.url), "utf8");
  assert.ok(generateIndex >= 0 && qualityIndex > generateIndex);
  assert.ok(unitIndex > qualityIndex && buildIndex > unitIndex);
  const ordinaryBuild = source.split("// ONE-TIME isolated editorial-CMS staging bootstrap.")[0];
  assert.doesNotMatch(ordinaryBuild, /migrate", "deploy|database-doctor\\.ts|repair-personal-workspace/);
  assert.match(source, /VERCEL_ENV !== "preview"/);
  assert.match(source, /BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-20261107"/);
  const reconcileIndex = release.indexOf('["scripts/reconcile-production-migrations.mjs"]');
  const migrateIndex = release.indexOf('["migrate", "deploy"]');
  const doctorIndex = release.indexOf('["scripts/database-doctor.ts"]');
  const statusIndex = release.indexOf('["migrate", "status"]');
  assert.ok(reconcileIndex >= 0 && migrateIndex > reconcileIndex);
  assert.ok(doctorIndex > migrateIndex && statusIndex > doctorIndex);
  assert.doesNotMatch(release, /migrate reset|db push|migrate", "reset|db", "push/i);
});

test("GitHub database workflow remains a manually gated fallback", () => {
  assert.match(workflow, /workflow_dispatch/);
  assert.doesNotMatch(workflow, /\n\s*push:\s*\n/);
  assert.match(workflow, /environment:\s*production-database/);
  assert.match(workflow, /needs:\s*verify-application/);
  assert.match(workflow, /yarn ci:quality/);
  assert.match(workflow, /yarn db:release/);
  assert.match(workflow, /ref: \$\{\{ inputs\.release_ref \}\}/);
});

test("core operational repair is additive and covers the production drift signatures", () => {
  assert.match(repair, /ADD COLUMN IF NOT EXISTS "platformFeeBps"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "maintenance_checkpoints"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "media_upload_sessions"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "media_assets"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "media_processing_jobs"/);
  assert.doesNotMatch(repair, /\bDROP TABLE\b|\bTRUNCATE\b/);
});
