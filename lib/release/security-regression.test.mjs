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

test("Vercel Production migrations stay gated, verified and non-destructive", () => {
  const source = read("scripts/vercel-build.mjs");
  const packageJson = JSON.parse(read("package.json"));
  const releaseScript = packageJson.scripts?.["db:release"] ?? "";

  const unitIndex = source.indexOf('run(yarn, ["test:unit"])');
  const phase6Index = source.indexOf('run(yarn, ["quality:phase6"])');
  const buildIndex = source.indexOf('run(executable("next"), ["build"])');
  const reconcileIndex = source.indexOf('run(process.execPath, ["scripts/reconcile-production-migrations.mjs"])');
  const migrateIndex = source.indexOf('run(executable("prisma"), ["migrate", "deploy"])');
  const doctorIndex = source.indexOf('run(executable("tsx"), ["scripts/database-doctor.ts"])');
  const statusIndex = source.indexOf('run(executable("prisma"), ["migrate", "status"])');

  assert.match(source, /const isProductionDeployment = process\.env\.VERCEL_ENV === "production"/);
  assert.match(source, /validate-production-env/);
  assert.doesNotMatch(source, /process\.env\.(?:DATABASE_URL|DIRECT_URL)\s*=/);
  assert.match(
    source,
    /if \(isProductionDeployment\) \{[\s\S]*?reconcile-production-migrations\.mjs[\s\S]*?"migrate", "deploy"[\s\S]*?database-doctor\.ts[\s\S]*?"migrate", "status"[\s\S]*?\}/,
  );
  assert.ok(unitIndex >= 0, "unit tests must run before any Production migration");
  assert.ok(phase6Index > unitIndex, "release gates must run after unit tests");
  assert.ok(buildIndex > phase6Index, "Next artifact must build before any Production database mutation");
  assert.ok(reconcileIndex > buildIndex, "history reconciliation must wait for a successful application artifact");
  assert.ok(migrateIndex > reconcileIndex, "Production migration must run only after verified history reconciliation");
  assert.ok(doctorIndex > migrateIndex, "database doctor must verify the migrated runtime contract");
  assert.ok(statusIndex > doctorIndex, "Prisma migration status must be checked after database doctor");
  assert.doesNotMatch(source, /migrate", "reset|db", "push|db:repair|seed\.ts/);

  assert.match(releaseScript, /prisma migrate deploy/);
  assert.match(releaseScript, /database-doctor/);
  assert.doesNotMatch(releaseScript, /migrate reset|db push|seed/i);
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
