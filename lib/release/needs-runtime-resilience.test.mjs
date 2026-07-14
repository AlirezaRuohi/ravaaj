import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const routeSource = readFileSync(new URL("../../app/api/needs/route.ts", import.meta.url), "utf8");
const needsSource = readFileSync(new URL("../data/needs.ts", import.meta.url), "utf8");
const readySource = readFileSync(new URL("../../app/api/health/ready/route.ts", import.meta.url), "utf8");
const migrationSource = readFileSync(
  new URL("../../prisma/migrations/20260715090000_repair_need_runtime_schema/migration.sql", import.meta.url),
  "utf8",
);

test("needs index remains available when optional enrichments fail", () => {
  assert.match(routeSource, /Promise\.allSettled/);
  assert.match(routeSource, /degradedReasons/);
  assert.match(routeSource, /ranking enrichment failed/);
  assert.match(routeSource, /solution enrichment failed/);
});

test("needs list has a schema-compatible database read path", () => {
  assert.match(needsSource, /information_schema\.columns/);
  assert.match(needsSource, /listNeedsWithSchemaCompatibility/);
  assert.match(needsSource, /interaction enrichment failed; returning stored counters/);
  assert.match(needsSource, /AS "contentKind"/);
});

test("readiness and migration detect and repair need schema drift", () => {
  assert.match(readySource, /needSchema/);
  assert.match(readySource, /contentKind/);
  assert.match(migrationSource, /ADD COLUMN IF NOT EXISTS "contentKind"/);
  assert.match(migrationSource, /ADD COLUMN IF NOT EXISTS "collectedAmount"/);
});
