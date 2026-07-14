import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("post-deploy smoke is non-destructive", () => {
  const source = read("scripts/postdeploy-smoke.mjs");
  assert.doesNotMatch(source, /method:\s*["'](?:POST|PUT|PATCH|DELETE)["']/);
  assert.match(source, /\/api\/health\/ready/);
  assert.match(source, /\/api\/hamrahi\?limit=1/);
});

test("load smoke has hard safety caps and explicit acknowledgement", () => {
  const source = read("scripts/load-smoke.mjs");
  assert.match(source, /ALLOW_LOAD_SMOKE/);
  assert.match(source, /Math\.min\(20/);
  assert.match(source, /Math\.min\(60_000/);
});

test("operational runbooks are present", () => {
  assert.ok(fs.existsSync(path.join(root, "docs/ops/PRODUCTION_RELEASE_RUNBOOK.md")));
  assert.ok(fs.existsSync(path.join(root, "docs/ops/INCIDENT_RESPONSE.md")));
});
