import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("Vercel build normalizes legacy auth effects before strict lint", () => {
  const source = read("scripts/vercel-build.mjs");
  assert.match(source, /normalize-auth-effect-state\.mjs/);
  assert.ok(source.indexOf("normalize-auth-effect-state.mjs") < source.indexOf('"lint:ci"'));
});

test("Vercel builds remain read-only and approved database releases own all mutations", () => {
  const source = read("scripts/vercel-build.mjs");
  const packageJson = JSON.parse(read("package.json"));
  const releaseScript = packageJson.scripts?.["db:release"] ?? "";
  const release = read("scripts/db-release.mjs");
  const workflow = read(".github/workflows/release-database.yml");
  assert.match(source, /VERCEL_ENV === "production"/);
  assert.match(source, /Vercel builds must be side-effect-free/);
  const ordinaryBuild = source.split("// ONE-TIME isolated editorial-CMS staging bootstrap.")[0];
  assert.doesNotMatch(ordinaryBuild, /migrate", "deploy|database-doctor\\.ts|repair-personal-workspace/);
  assert.match(source, /VERCEL_ENV !== "preview"/);
  assert.match(source, /BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-20261107"/);
  assert.match(releaseScript, /scripts\/db-release\.mjs/);
  assert.match(release, /DATABASE_RELEASE_APPROVED === "true"/);
  assert.match(release, /reconcile-production-migrations\.mjs/);
  assert.match(release, /migrate", "deploy/);
  assert.match(release, /verify-public-data-api-lockdown/);
  assert.match(release, /repair-personal-workspace-provisioning/);
  assert.match(release, /repair-legacy-card-transfer-billing-workspaces/);
  assert.match(release, /database-doctor/);
  assert.match(release, /migrate", "status/);
  assert.doesNotMatch(release, /migrate reset|db push|db:repair|seed\.ts/i);
  assert.match(workflow, /environment:\s*production-database/);
  assert.match(workflow, /DATABASE_RELEASE_APPROVED:/);
  assert.match(workflow, /default: master/);
});

test("financial admin routes retain explicit permissions", () => {
  assert.match(read("app/api/campaign-settlements/[id]/process/route.ts"), /settlements\.pay/);
  const stop = read("app/api/campaign-stop-requests/[id]/review/route.ts");
  assert.match(stop, /campaignStopRequiredPermissions/);
  assert.match(stop, /hasEveryPermission/);
});

test("payment and cron entry points retain replay and secret protection", () => {
  assert.match(read("app/api/payments/route.ts"), /idempotencyKey/);
  assert.match(read("app/api/cron/daily-maintenance/route.ts"), /authorization/);
  assert.match(read("app/api/cron/daily-maintenance/route.ts"), /CRON_SECRET/);
});
