import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../scripts/vercel-build.mjs", import.meta.url), "utf8");
const workflow = await readFile(new URL("../../.github/workflows/release-database.yml", import.meta.url), "utf8");
const repair = await readFile(
  new URL("../../prisma/migrations/20260907043500_repair_core_operational_runtime_contract/migration.sql", import.meta.url),
  "utf8",
);

test("Vercel build never mutates or diagnoses the database", () => {
  assert.match(source, /process\.env\.VERCEL_ENV === "production"/);
  assert.doesNotMatch(source, /migrate\s+deploy|db:release|db:repair|database-doctor/);
});

test("database release is automatic for Prisma changes and stays behind the production environment gate", () => {
  const generateIndex = source.indexOf('run(executable("prisma"), ["generate"])');
  const qualityIndex = source.indexOf('run(yarn, ["quality:phase5"])');
  assert.ok(generateIndex >= 0, "Prisma generation must exist");
  assert.ok(qualityIndex > generateIndex, "quality gates follow client generation");

  assert.match(workflow, /push:\s*\n\s*branches:\s*\n\s*-\s*master/);
  assert.match(workflow, /paths:[\s\S]*"prisma\/\*\*"/);
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /environment:\s*production-database/);
  assert.match(workflow, /needs:\s*verify-application/);
  assert.match(workflow, /yarn ci:quality/);
  assert.match(workflow, /yarn db:release/);
  assert.match(workflow, /inputs\.release_ref \|\| github\.sha/);
});

test("core operational repair is additive and covers the production drift signatures", () => {
  assert.match(repair, /ADD COLUMN IF NOT EXISTS "platformFeeBps"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "maintenance_checkpoints"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "media_upload_sessions"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "media_assets"/);
  assert.match(repair, /CREATE TABLE IF NOT EXISTS "media_processing_jobs"/);
  assert.doesNotMatch(repair, /\bDROP TABLE\b|\bTRUNCATE\b/);
});
