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


test("one-time recovery only bypasses the exact legacy workspace data migration on an empty staging database", () => {
  const build = read("scripts/vercel-build.mjs");
  const check = read("scripts/blog-cms-isolated-staging-recovery-check.mjs");
  assert.match(build, /BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-recovery-20261107"/);
  assert.match(build, /blog-cms-isolated-staging-recovery-check\.mjs/);
  assert.match(build, /"migrate", "resolve", "--applied", "20261023170000_rename_ferjad_creator_slug"/);
  for (const marker of ['"users"', '"admin_users"', '"workspaces"', '"products"', 'articleTableCount', 'finishedAt', 'rolledBackAt', 'NO-GO']) {
    assert.ok(check.includes(marker), marker);
  }
  assert.match(check, /BigInt\(value\) !== 0n/);
  assert.doesNotMatch(check, /\b(?:DROP|TRUNCATE|DELETE|UPDATE|INSERT)\b\s+(?:TABLE|FROM|INTO|[a-z_])/i);
});


test("one-time editorial fixtures require empty isolated Preview and preserve published/draft privacy", () => {
  const build = read("scripts/vercel-build.mjs");
  const fixture = read("scripts/blog-cms-isolated-staging-seed.mjs");
  assert.match(build, /approved-ravaaj-isolated-seed-20261107/);
  assert.match(build, /blog-cms-isolated-staging-seed\.mjs/);
  assert.match(fixture, /VERCEL_ENV !== "preview"/);
  assert.match(fixture, /VERCEL_GIT_COMMIT_REF !== expectedBranch/);
  assert.match(fixture, /"users", "admins", "workspaces", "products"/);
  assert.match(fixture, /articles > 0n && revisions > 0n/);
  assert.match(fixture, /"articles"/);
  assert.match(fixture, /"article_revisions"/);
  assert.match(fixture, /status: "published"/);
  assert.match(fixture, /status: "draft"/);
  assert.match(fixture, /articleRevision\.create/);
  assert.doesNotMatch(fixture, /\b(?:DROP|TRUNCATE)\b/i);
});


test("staging-only server role policies never disable RLS or grant anon access", () => {
  const access = read("scripts/blog-cms-isolated-staging-access.mjs");
  const build = read("scripts/vercel-build.mjs");
  assert.match(build, /blog-cms-isolated-staging-access\.mjs/);
  for (const key of ['VERCEL_ENV !== "preview"', 'VERCEL_GIT_COMMIT_REF', 'admin_records',
    'article_analytics_visits', 'CREATE POLICY', 'FOR ALL TO', 'role-scoped']) {
    assert.ok(access.includes(key), key);
  }
  assert.doesNotMatch(access, /(?:DISABLE ROW LEVEL SECURITY|BYPASSRLS|GRANT ALL TO PUBLIC)/i);
});
