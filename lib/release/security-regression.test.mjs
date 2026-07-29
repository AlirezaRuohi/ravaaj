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

test("Vercel build cannot deploy production migrations", () => {
  const source = read("scripts/vercel-build.mjs");
  const packageJson = JSON.parse(read("package.json"));
  const releaseScript = packageJson.scripts?.["db:release"] ?? "";
  assert.doesNotMatch(source, /migrate deploy|db:release|db:repair|database-doctor/);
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
