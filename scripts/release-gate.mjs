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
// Historical CMS bootstrap commands are allowed only for an explicitly approved,
// isolated Preview deployment. Keep these checks separate from the Production
// release path so a guarded Preview migration is not misclassified as a Prod write.
for (const token of [
  "approved-ravaaj-isolated-20261107",
  "approved-ravaaj-isolated-recovery-20261107",
  "approved-ravaaj-isolated-seed-20261107",
]) {
  expectText("scripts/vercel-build.mjs", new RegExp(token), `isolated staging bootstrap token ${token} must remain explicit`);
}
expectText("scripts/vercel-build.mjs", /process\\.env\\.VERCEL_ENV !== "preview"/, "isolated staging bootstrap must reject Production");
expectText("scripts/vercel-build.mjs", /process\\.env\\.VERCEL_GIT_COMMIT_REF !== "feat\\/blog-cms-phase6-release-gates"/, "isolated staging bootstrap must remain pinned to its dedicated Preview branch");
expectText("scripts/vercel-build.mjs", /!process\\.env\\.DATABASE_URL[\\s\\S]*?!process\\.env\\.DIRECT_URL/, "isolated staging bootstrap must require both database URLs");
expectAbsent(
  "scripts/vercel-build.mjs",
  /reconcile-production-migrations\.mjs|database-doctor\.ts|rawag-plus:preflight:production|assert-production-database-provider\.mjs/,
  "Vercel application builds must not mutate or release the production database",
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

const dbRelease = read("scripts/db-release.mjs");
const releaseApprovalIndex = dbRelease.indexOf('DATABASE_RELEASE_APPROVED === "true"');
const releaseProviderGuardIndex = dbRelease.indexOf('scripts/assert-production-database-provider.mjs');
const releaseReconcileIndex = dbRelease.indexOf('scripts/reconcile-production-migrations.mjs');
const releaseMigrateIndex = dbRelease.indexOf('"migrate", "deploy"');
const releaseDoctorIndex = dbRelease.indexOf('scripts/database-doctor.ts');
const releaseStatusIndex = dbRelease.indexOf('"migrate", "status"');
const releaseAdminIndex = dbRelease.indexOf('"admin:ensure"');
if (releaseApprovalIndex < 0) failures.push("scripts/db-release.mjs: production database release must require explicit approval");
if (releaseProviderGuardIndex < 0 || (releaseReconcileIndex >= 0 && releaseProviderGuardIndex >= releaseReconcileIndex)) {
  failures.push("scripts/db-release.mjs: Production database provider must be checked before migration reconciliation");
}
if (releaseReconcileIndex < 0 || (releaseMigrateIndex >= 0 && releaseReconcileIndex >= releaseMigrateIndex)) {
  failures.push("scripts/db-release.mjs: migration-history reconciliation must run before Prisma migration deployment");
}
if (releaseMigrateIndex < 0 || (releaseDoctorIndex >= 0 && releaseMigrateIndex >= releaseDoctorIndex)) {
  failures.push("scripts/db-release.mjs: database doctor must run after migration deployment");
}
if (releaseDoctorIndex < 0 || (releaseStatusIndex >= 0 && releaseDoctorIndex >= releaseStatusIndex)) {
  failures.push("scripts/db-release.mjs: migration status must be checked after database doctor");
}
if (releaseStatusIndex < 0 || (releaseAdminIndex >= 0 && releaseStatusIndex >= releaseAdminIndex)) {
  failures.push("scripts/db-release.mjs: admin provisioning must remain after successful migration verification");
}

const databaseReleaseWorkflow = read(".github/workflows/release-database.yml");
const verifyBuildIndex = databaseReleaseWorkflow.indexOf("yarn ci:quality");
const deployMigrationIndex = databaseReleaseWorkflow.indexOf("yarn db:release");
const plusPreflightIndex = databaseReleaseWorkflow.indexOf("yarn rawag-plus:preflight:production");
const migrationStatusIndex = databaseReleaseWorkflow.indexOf("yarn prisma migrate status");
if (deployMigrationIndex < 0) failures.push(".github/workflows/release-database.yml: production migrations must run through yarn db:release");
if (verifyBuildIndex < 0 || (deployMigrationIndex >= 0 && verifyBuildIndex >= deployMigrationIndex)) {
  failures.push(".github/workflows/release-database.yml: application quality and build must pass before database release");
}
if (plusPreflightIndex < 0 || (deployMigrationIndex >= 0 && plusPreflightIndex <= deployMigrationIndex)) {
  failures.push(".github/workflows/release-database.yml: Rawag Plus production preflight must run after approved database release");
}
if (migrationStatusIndex < 0 || (plusPreflightIndex >= 0 && migrationStatusIndex <= plusPreflightIndex)) {
  failures.push(".github/workflows/release-database.yml: final migration status must be verified after Rawag Plus preflight");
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
