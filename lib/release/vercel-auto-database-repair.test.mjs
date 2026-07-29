import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../scripts/vercel-build.mjs", import.meta.url), "utf8");
const workflow = await readFile(new URL("../../.github/workflows/release-database.yml", import.meta.url), "utf8");

test("Vercel build never mutates or diagnoses the database", () => {
  assert.match(source, /process\.env\.VERCEL_ENV === "production"/);
  assert.doesNotMatch(source, /migrate\s+deploy|db:release|db:repair|database-doctor/);
});

test("database release waits for a complete application verification job", () => {
  const generateIndex = source.indexOf('run(executable("prisma"), ["generate"])');
  const qualityIndex = source.indexOf('run(yarn, ["quality:phase5"])');
  assert.ok(generateIndex >= 0, "Prisma generation must exist");
  assert.ok(qualityIndex > generateIndex, "quality gates follow client generation");
  assert.match(workflow, /workflow_dispatch/);
  assert.match(workflow, /environment:\s*production-database/);
  assert.match(workflow, /needs:\s*verify-application/);
  assert.match(workflow, /yarn ci:quality/);
  assert.match(workflow, /yarn db:release/);
});
