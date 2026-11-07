import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = path => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("staging bootstrap requires explicit Preview-only branch-scoped opt-in after successful build", () => {
  const build = read("scripts/vercel-build.mjs");
  assert.match(build, /BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-20261107"/);
  assert.match(build, /VERCEL_ENV !== "preview"/);
  assert.match(build, /VERCEL_GIT_COMMIT_REF !== "feat\/blog-cms-phase6-release-gates"/);
  assert.match(build, /blog-cms-isolated-staging-precheck\.mjs/);
  assert.match(build, /\["migrate", "deploy"\]/);
  assert.match(build, /\["migrate", "status"\]/);
  assert.match(build, /\["blog:release:preflight"\]/);
  assert.ok(build.indexOf('run(executable("next"), ["build"]);') < build.indexOf("BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP"));
  assert.ok(build.indexOf('run(process.execPath, ["scripts/blog-cms-isolated-staging-precheck.mjs"])') < build.lastIndexOf('run(executable("prisma"), ["migrate", "deploy"])'));
});

test("isolated staging precheck rejects pre-existing tables and cannot drop or rewrite data", () => {
  const gate = read("scripts/blog-cms-isolated-staging-precheck.mjs");
  assert.match(gate, /pg_catalog\.pg_tables/);
  assert.match(gate, /tables\.length !== 0/);
  assert.match(gate, /NO-GO/);
  assert.doesNotMatch(gate, /\b(?:DROP|TRUNCATE|DELETE|UPDATE|INSERT)\b\s+(?:TABLE|FROM|INTO|[a-z_])/i);
});
