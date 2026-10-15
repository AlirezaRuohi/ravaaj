import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const failures = [];
const notes = [];

function read(relative) {
  const absolute = path.join(root, relative);
  if (!fs.existsSync(absolute)) {
    failures.push(`missing required file: ${relative}`);
    return "";
  }
  return fs.readFileSync(absolute, "utf8");
}

function expectText(relative, pattern, description) {
  const content = read(relative);
  if (content && !pattern.test(content)) failures.push(`${relative}: ${description}`);
}

function expectAbsent(relative, pattern, description) {
  const content = read(relative);
  if (content && pattern.test(content)) failures.push(`${relative}: ${description}`);
}

if (fs.existsSync(path.join(root, "package-lock.json"))) {
  failures.push("package-lock.json exists in a Yarn-only project");
}

const packageJson = JSON.parse(read("package.json") || "{}");
const scripts = packageJson.scripts ?? {};
for (const script of ["auth:normalize", "quality:phase5", "quality:phase6", "lint:ci", "typecheck", "test:unit", "postdeploy:smoke", "db:assert-production-provider", "rawag-plus:preflight:production"]) {
  if (!scripts[script]) failures.push(`package.json: missing script '${script}'`);
}
if (packageJson.packageManager !== "yarn@1.22.22") {
  failures.push("package.json: packageManager must remain yarn@1.22.22");
}

const vercelBuild = read("scripts/vercel-build.mjs");
expectText("scripts/vercel-build.mjs", /normalize-auth-effect-state\.mjs/, "auth normalization must run before lint");
expectText("scripts/vercel-build.mjs", /quality:phase5/, "Phase 5 quality guard must run in Vercel build");
expectText("scripts/vercel-build.mjs", /quality:phase6/, "Phase 6 release gate must run in Vercel build");
expectText(
  "scripts/vercel-build.mjs",
  /const isProductionDeployment = process\.env\.VERCEL_ENV === "production"/,
  "database migration must be restricted to Vercel Production",
);
expectText(
  "scripts/vercel-build.mjs",
  /if \(isProductionDeployment\) \{[\s\S]*?reconcile-production-migrations\.mjs[\s\S]*?"migrate", "deploy"[\s\S]*?database-doctor\.ts[\s\S]*?"migrate", "status"[\s\S]*?rawag-plus:preflight:production[\s\S]*?\}/,
  "Production migration must reconcile reviewed history drift, deploy, verify the runtime contract, verify migration status, then run the Rawag Plus production preflight",
);
expectText(
  "scripts/vercel-build.mjs",
  /assert-production-database-provider\.mjs[\s\S]*?reconcile-production-migrations\.mjs/,
  "Production database provider must be checked before migration reconciliation",
);
expectText(
  "scripts/assert-production-database-provider.mjs",
  /railway\.internal[\s\S]*?railway\.app[\s\S]*?rlwy\.net/,
  "Production database guard must block Railway hosts",
);
expectAbsent(
  "scripts/vercel-build.mjs",
  /"migrate",\s*"reset"|"db",\s*"push"|db:repair|prisma\/seed|seed\.ts/i,
  "Vercel build must never run destructive database commands or seed Production",
);

const reconcileScript = "scripts/reconcile-production-migrations.mjs";
expectText(reconcileScript, /VERCEL_ENV !== "production"/, "migration reconciliation must fail closed outside Vercel Production");
for (const migration of [
  "20260822120000_link_admin_users_to_users",
  "20260822200000_admin_first_login_password",
  "20260823000000_admin_session_history",
]) {
  expectText(reconcileScript, new RegExp(migration), `reconciler must remain scoped to ${migration}`);
}
expectText(reconcileScript, /assertNoDuplicateAdminLinks/, "reconciler must reject duplicate admin-user links");
expectText(reconcileScript, /assertNoOrphanAdminLinks/, "reconciler must reject orphan admin-user links");
expectText(reconcileScript, /assertNoOrphanAdminSessions/, "reconciler must reject orphan admin sessions");
expectText(reconcileScript, /"migrate", "resolve", "--applied"/, "reconciler must use Prisma migrate resolve after verification");
expectAbsent(
  reconcileScript,
  /(?:UPDATE|DELETE\s+FROM)\s+["']?_prisma_migrations/i,
  "reconciler must never edit Prisma migration history with raw SQL",
);

const unitIndex = vercelBuild.indexOf('run(yarn, ["test:unit"])');
const phase6Index = vercelBuild.indexOf('run(yarn, ["quality:phase6"])');
const nextBuildIndex = vercelBuild.indexOf('run(executable("next"), ["build"])');
const providerGuardIndex = vercelBuild.indexOf('run(process.execPath, ["scripts/assert-production-database-provider.mjs"])');
const phase11ReleaseIndex = vercelBuild.indexOf('run(process.execPath, ["scripts/phase11-release-gate.mjs"])');
const plusV2ReleaseIndex = vercelBuild.indexOf('run(process.execPath, ["scripts/plus-v2-production-gate.mjs"])');
if (phase11ReleaseIndex < 0 || (nextBuildIndex >= 0 && phase11ReleaseIndex <= nextBuildIndex)) {
  failures.push("Phase 11 production approval must run after Next build and before any Production database mutation");
}
if (plusV2ReleaseIndex < 0 || (phase11ReleaseIndex >= 0 && plusV2ReleaseIndex <= phase11ReleaseIndex)) {
  failures.push("Existing Plus V2 payment evidence gate must remain after Phase 11 and before migration");
}

const reconcileIndex = vercelBuild.indexOf('run(process.execPath, ["scripts/reconcile-production-migrations.mjs"])');
const migrateIndex = vercelBuild.indexOf('run(executable("prisma"), ["migrate", "deploy"])');
const doctorIndex = vercelBuild.indexOf('run(executable("tsx"), ["scripts/database-doctor.ts"])');
const migrationStatusBuildIndex = vercelBuild.indexOf('run(executable("prisma"), ["migrate", "status"])');
const rawagPlusPreflightIndex = vercelBuild.indexOf('run(yarn, ["rawag-plus:preflight:production"])');
if (unitIndex < 0) failures.push("scripts/vercel-build.mjs: unit tests must run before Production migration");
if (phase6Index < 0 || (unitIndex >= 0 && phase6Index <= unitIndex)) {
  failures.push("scripts/vercel-build.mjs: Phase 6 must run after unit tests and before Production release");
}
if (nextBuildIndex < 0 || (phase6Index >= 0 && nextBuildIndex <= phase6Index)) {
  failures.push("scripts/vercel-build.mjs: Next artifact must build successfully before any Production database mutation");
}
if (providerGuardIndex < 0 || (nextBuildIndex >= 0 && providerGuardIndex <= nextBuildIndex)) {
  failures.push("scripts/vercel-build.mjs: Production database provider guard must run only after the application artifact is proven");
}
if (reconcileIndex < 0 || (providerGuardIndex >= 0 && reconcileIndex <= providerGuardIndex)) {
  failures.push("scripts/vercel-build.mjs: migration-history reconciliation must run after the Production database provider guard");
}
if (migrateIndex < 0 || (reconcileIndex >= 0 && migrateIndex <= reconcileIndex)) {
  failures.push("scripts/vercel-build.mjs: Production migration must run only after migration-history reconciliation");
}
if (doctorIndex < 0 || (migrateIndex >= 0 && doctorIndex <= migrateIndex)) {
  failures.push("scripts/vercel-build.mjs: database doctor must run immediately after migration deployment");
}
if (migrationStatusBuildIndex < 0 || (doctorIndex >= 0 && migrationStatusBuildIndex <= doctorIndex)) {
  failures.push("scripts/vercel-build.mjs: Prisma migration status must be checked after database doctor");
}
if (rawagPlusPreflightIndex < 0 || (migrationStatusBuildIndex >= 0 && rawagPlusPreflightIndex <= migrationStatusBuildIndex)) {
  failures.push("scripts/vercel-build.mjs: Rawag Plus production preflight must run after Prisma migration status");
}

const databaseReleaseWorkflow = read(".github/workflows/release-database.yml");
const deployMigrationIndex = databaseReleaseWorkflow.indexOf("yarn db:release");
const migrationStatusIndex = databaseReleaseWorkflow.indexOf("yarn prisma migrate status");
if (deployMigrationIndex < 0) {
  failures.push(".github/workflows/release-database.yml: production migrations must run through yarn db:release");
}
if (migrationStatusIndex < 0) {
  failures.push(".github/workflows/release-database.yml: migration status must be verified after deploy");
} else if (deployMigrationIndex >= 0 && migrationStatusIndex < deployMigrationIndex) {
  failures.push(".github/workflows/release-database.yml: prisma migrate status must not block pending migrations before db:release");
}

expectText("app/api/campaign-settlements/[id]/process/route.ts", /hasPermission\([^\n]+settlements\.pay/, "settlement processing must require settlements.pay");
expectText("app/api/campaign-stop-requests/[id]/review/route.ts", /campaignStopRequiredPermissions/, "campaign stop review must derive financial permissions");
expectText("app/api/campaign-stop-requests/[id]/review/route.ts", /hasEveryPermission/, "campaign stop review must verify every required permission");
expectText("app/api/payments/route.ts", /idempotencyKey/, "payment creation must enforce idempotency");
expectText("app/api/cron/daily-maintenance/route.ts", /Bearer\s*\$\{secret\}/, "daily maintenance must verify the bearer secret");
expectText("lib/maintenance/daily-maintenance.ts", /maintenance\.status-snapshot/, "daily maintenance must retain durable public status capture");
expectText("lib/maintenance/daily-maintenance.ts", /priority:\s*120/, "status snapshot must remain the highest-priority maintenance job");
expectText("lib/maintenance/daily-maintenance.ts", /capturePublicSystemStatus/, "daily maintenance must capture public status history");
if (fs.existsSync(path.join(root, "app/api/cron/status-snapshot/route.ts"))) {
  failures.push("app/api/cron/status-snapshot/route.ts: dedicated status cron must stay removed on Vercel Hobby");
}

const vercel = JSON.parse(read("vercel.json") || "{}");
const installCommand = String(vercel.installCommand ?? "");
if (!installCommand.includes("rm -f package-lock.json") || !installCommand.includes("yarn install --frozen-lockfile")) {
  failures.push("vercel.json: installCommand must remove stale package-lock.json and use frozen Yarn install");
}
const crons = Array.isArray(vercel.crons) ? vercel.crons : [];
if (crons.length !== 1) {
  failures.push("vercel.json: Vercel Hobby must keep exactly one durable daily cron job");
}
if (crons[0]?.path !== "/api/cron/daily-maintenance" || crons[0]?.schedule !== "23 2 * * *") {
  failures.push("vercel.json: the single Hobby cron must remain daily-maintenance at 23 2 * * *");
}

const migrationRoot = path.join(root, "prisma", "migrations");
if (!fs.existsSync(migrationRoot)) {
  failures.push("prisma/migrations is missing");
} else {
  const migrations = fs.readdirSync(migrationRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const seenPrefixes = new Set();
  for (const migration of migrations) {
    const prefix = migration.match(/^\d{14}/)?.[0];
    if (!prefix) failures.push(`migration has no 14-digit timestamp: ${migration}`);
    else if (seenPrefixes.has(prefix)) failures.push(`duplicate migration timestamp: ${prefix}`);
    else seenPrefixes.add(prefix);
    if (!fs.existsSync(path.join(migrationRoot, migration, "migration.sql"))) {
      failures.push(`migration.sql missing: ${migration}`);
    }
  }
  notes.push(`${migrations.length} migrations inspected`);
}

const envExample = read(".env.example");
for (const name of [
  "DATABASE_URL",
  "DIRECT_URL",
  "REDIS_URL",
  "SESSION_SECRET",
  "CRON_SECRET",
  "HEALTHCHECK_SECRET",
  "BLOB_READ_WRITE_TOKEN",
  "SMOKE_BASE_URL",
]) {
  if (!new RegExp(`^${name}=`, "m").test(envExample)) failures.push(`.env.example: ${name} is undocumented`);
}

for (const document of [
  "docs/ops/PRODUCTION_RELEASE_RUNBOOK.md",
  "docs/ops/INCIDENT_RESPONSE.md",
  "docs/ops/postdeploy-validate-constraints.sql",
  "docs/ops/postdeploy-validate-communications.sql",
]) {
  read(document);
}

if (failures.length) {
  console.error(`Phase 6 release gate failed with ${failures.length} issue(s):`);
  for (const failure of failures) console.error(`- ${failure}`);
  process.exit(1);
}
console.log(`Phase 6 release gate passed. ${notes.join("; ")}.`);
