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

test("Vercel build deploys only guarded idempotent production migrations", () => {
  const source = read("scripts/vercel-build.mjs");
  const releaseGate = read("scripts/release-gate.mjs");
  const packageJson = JSON.parse(read("package.json"));
  const repairScript = packageJson.scripts?.["db:repair"] ?? "";

  const productionGuard = source.indexOf(
    "if (isProductionDeployment && !skipAutomaticDatabaseRepair)",
  );
  const repairCall = source.indexOf('run(yarn, ["db:repair"])');
  const guardedElse = source.indexOf("} else if (isProductionDeployment)", productionGuard);

  assert.ok(productionGuard >= 0, "database repair must be production-only");
  assert.ok(repairCall > productionGuard, "database repair must remain inside the production guard");
  assert.ok(guardedElse > repairCall, "preview and local builds must not execute database repair");
  assert.match(source, /SKIP_AUTO_DB_REPAIR/);
  assert.match(repairScript, /prisma migrate deploy/);
  assert.match(repairScript, /database-doctor/);
  assert.doesNotMatch(repairScript, /migrate reset|db push|seed/i);
  assert.doesNotMatch(source, /migrate reset|db push|prisma\/seed|ALLOW_DESTRUCTIVE_SEED/i);
  assert.match(releaseGate, /db:repair/);
  assert.match(releaseGate, /prisma\s\+migrate\s\+deploy|prisma\\s\+migrate\\s\+deploy/);
  assert.match(releaseGate, /SKIP_AUTO_DB_REPAIR/);
  assert.doesNotMatch(releaseGate, /must never mutate the production database/i);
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
