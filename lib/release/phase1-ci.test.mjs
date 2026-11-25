import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

const read = (file) => readFileSync(file, "utf8");

test("CI remains manually runnable and only supersedes runs for its own ref", () => {
  const workflow = read(".github/workflows/ci.yml");
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /pull_request:/);
  assert.match(workflow, /permissions:\s+contents: read/);
  assert.match(workflow, /group: ci-\$\{\{ github\.workflow \}\}-\$\{\{ github\.ref \}\}/);
  assert.match(workflow, /cancel-in-progress: true/);
  for (const gate of ["ci:quality", "ci:integration", "ci:e2e"]) {
    assert.ok(workflow.includes(`yarn ${gate}`));
  }
  const watchedBranches = workflow.match(/branches:\s*\[([^\]]+)\]/)?.[1].split(",").map((name) => name.trim());
  assert.deepEqual(watchedBranches, existsSync("railway.json") ? ["master", "main", "deploy/railway-20261115"] : ["master", "main"]);
});

test("the Railway release build inherits lint, typecheck and unit gates without a migration", () => {
  if (!existsSync("railway.json")) return;
  const { scripts } = JSON.parse(read("package.json"));
  const config = JSON.parse(read("railway.json"));
  assert.equal(config.build.buildCommand, "yarn build:railway");
  assert.equal(scripts["build:railway"], "yarn build");
  assert.match(scripts.build, /lint:ci.+typecheck.+test:unit.+next build/);
  assert.doesNotMatch(scripts.build, /migrate|db:release/);
  assert.equal(scripts.start, "node scripts/start-server.mjs");
  assert.equal(scripts["test:unit"], "node scripts/run-unit-tests.mjs");
});

test("the admin catalog describes consultation methods and authenticated binary downloads", () => {
  const { paths } = JSON.parse(read("lib/swagger/catalog/admin-6.json"));
  assert.deepEqual(Object.keys(paths["/api/admin/services/slots"]).sort(), ["get", "patch", "post"]);
  const download = paths["/api/admin/services/files/{id}"].get;
  assert.deepEqual(download.security, [{ rawagAdminSession: [] }]);
  assert.equal(download.parameters[0].in, "path");
  assert.equal(download.responses[200].content["application/pdf"].schema.format, "binary");
});
