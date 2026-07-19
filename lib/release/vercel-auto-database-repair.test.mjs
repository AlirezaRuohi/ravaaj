import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../../scripts/vercel-build.mjs", import.meta.url), "utf8");

test("Vercel production build automatically repairs the database", () => {
  assert.match(source, /process\.env\.VERCEL_ENV === "production"/);
  assert.match(source, /run\(yarn, \["db:repair"\]\)/);
  assert.match(source, /SKIP_AUTO_DB_REPAIR/);
});

test("automatic database repair runs after Prisma generation and before quality gates", () => {
  const generateIndex = source.indexOf('run(executable("prisma"), ["generate"])');
  const repairIndex = source.indexOf('run(yarn, ["db:repair"])');
  const qualityIndex = source.indexOf('run(yarn, ["quality:phase5"])');

  assert.ok(generateIndex >= 0, "Prisma generation must exist");
  assert.ok(repairIndex > generateIndex, "database repair must run after Prisma generation");
  assert.ok(qualityIndex > repairIndex, "quality gates must run after database repair");
});
