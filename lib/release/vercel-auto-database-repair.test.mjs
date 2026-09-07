import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../scripts/vercel-build.mjs", import.meta.url), "utf8");
const workflow = await readFile(new URL("../../.github/workflows/release-database.yml", import.meta.url), "utf8");
const repair = await readFile(
  new URL("../../prisma/migrations/20260907043500_repair_core_operational_runtime_contract/migration.sql", import.meta.url),
  "utf8",
);

test("Vercel Production builds the artifact before verified database release", () => {
  const generateIndex = source.indexOf('run(executable("prisma"), ["generate"])');
  const qualityIndex = source.indexOf('run(yarn, ["quality:phase5"])');
  const unitIndex = source.indexOf('run(yarn, ["test:unit"])');
  const buildIndex = source.indexOf('run(executable("next"), ["build"])');
  const reconcileIndex = source.indexOf('run(process.execPath, ["scripts/reconcile-production-migrations.mjs"])');
  const migrateIndex = source.indexOf('run(executable("prisma"), ["migrate", "deploy"])');
  const doctorIndex = source.indexOf('run(executable("tsx"), ["scripts/database-doctor.ts"])');
  const statusIndex = source.indexOf('run(executable("prisma"), ["migrate", "status"])');

  assert.match(source, /process\.env\.VERCEL_ENV === "production"/);
  assert.match(source, /if \(isProductionDeployment\) \{[\s\S]*?reconcile-production-migrations\.mjs[\s\S]*?"migrate", "deploy"[\s\S]*?database-doctor\.ts[\s\S]*?"migrate", "status"[\s\S]*?\}/);
  assert.ok(generateIndex >= 0, "Prisma generation must exist");
  assert.ok(qualityIndex > generateIndex, "quality gates follow client generation");
  assert.ok(unitIndex > qualityIndex, "unit tests run before any database mutation");
  assert.ok(buildIndex > unitIndex, "the deployable Next artifact is proven before Production database mutation");
  assert.ok(reconcileIndex > buildIndex, "known migration-history drift is reconciled only after artifact build");
  assert.ok(migrateIndex > reconcileIndex, "Production migration runs only after verified reconciliation");
  assert.ok(doctorIndex > migrateIndex, "runtime schema doctor follows migration");
  assert.ok(statusIndex > doctorIndex, "migration status is verified after runtime doctor");
  assert.doesNotMatch(source, /migrate", "reset|db", "push|migrate\s+reset|db\s+push/);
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
