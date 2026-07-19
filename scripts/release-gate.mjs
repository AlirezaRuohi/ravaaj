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
for (const script of ["auth:normalize", "quality:phase5", "quality:phase6", "lint:ci", "typecheck", "test:unit", "postdeploy:smoke"]) {
  if (!scripts[script]) failures.push(`package.json: missing script '${script}'`);
}
if (packageJson.packageManager !== "yarn@1.22.22") {
  failures.push("package.json: packageManager must remain yarn@1.22.22");
}

const vercelBuildSource = read("scripts/vercel-build.mjs");
expectText("scripts/vercel-build.mjs", /normalize-auth-effect-state\.mjs/, "auth normalization must run before lint");
expectText("scripts/vercel-build.mjs", /quality:phase5/, "Phase 5 quality guard must run in Vercel build");
expectText("scripts/vercel-build.mjs", /quality:phase6/, "Phase 6 release gate must run in Vercel build");
expectText(
  "scripts/vercel-build.mjs",
  /process\.env\.VERCEL_ENV === ["']production["']/,
  "automatic database repair must be restricted to production deployments",
);
expectText(
  "scripts/vercel-build.mjs",
  /SKIP_AUTO_DB_REPAIR/,
  "automatic database repair must retain an emergency skip switch",
);
expectText(
  "scripts/vercel-build.mjs",
  /run\(yarn, \[\s*["']db:repair["']\s*\]\)/,
  "production deployments must call the guarded db:repair script",
);

const repairScript = String(scripts["db:repair"] ?? "");
if (!repairScript) {
  failures.push("package.json: missing script 'db:repair'");
} else {
  if (!/prisma\s+migrate\s+deploy/.test(repairScript)) {
    failures.push("package.json: db:repair must deploy only pending Prisma migrations");
  }
  if (!/database-doctor/.test(repairScript)) {
    failures.push("package.json: db:repair must verify the runtime database contract");
  }
  if (/migrate\s+reset|db\s+push|(?:^|\s)(?:db:seed|seed)(?:\s|$)/i.test(repairScript)) {
    failures.push("package.json: db:repair must not contain destructive database operations");
  }
}

expectAbsent(
  "scripts/vercel-build.mjs",
  /migrate\s+reset|db\s+push|prisma\/seed|ALLOW_DESTRUCTIVE_SEED/i,
  "Vercel build must never run destructive database operations",
);

const productionGuardIndex = vercelBuildSource.indexOf(
  "if (isProductionDeployment && !skipAutomaticDatabaseRepair)",
);
const repairCallIndex = vercelBuildSource.indexOf('run(yarn, ["db:repair"])');
const guardedElseIndex = vercelBuildSource.indexOf(
  "} else if (isProductionDeployment)",
  productionGuardIndex,
);
const prismaGenerateIndex = vercelBuildSource.indexOf('run(executable("prisma"), ["generate"])');
const firstQualityGateIndex = vercelBuildSource.indexOf('run(yarn, ["quality:phase5"])');

if (productionGuardIndex < 0 || repairCallIndex <= productionGuardIndex || guardedElseIndex <= repairCallIndex) {
  failures.push("scripts/vercel-build.mjs: db:repair must remain inside the production-only guard");
}
if (prismaGenerateIndex < 0 || repairCallIndex <= prismaGenerateIndex) {
  failures.push("scripts/vercel-build.mjs: Prisma Client generation must run before database repair");
}
if (firstQualityGateIndex < 0 || firstQualityGateIndex <= repairCallIndex) {
  failures.push("scripts/vercel-build.mjs: database repair must finish before quality gates");
}

expectText("app/api/campaign-settlements/[id]/process/route.ts", /hasPermission\([^\n]+settlements\.pay/, "settlement processing must require settlements.pay");
expectText("app/api/campaign-stop-requests/[id]/review/route.ts", /campaignStopRequiredPermissions/, "campaign stop review must derive financial permissions");
expectText("app/api/campaign-stop-requests/[id]/review/route.ts", /hasEveryPermission/, "campaign stop review must verify every required permission");
expectText("app/api/payments/route.ts", /idempotencyKey/, "payment creation must enforce idempotency");
expectText("app/api/cron/daily-maintenance/route.ts", /Bearer\s*\$\{secret\}/, "daily maintenance must verify the bearer secret");

const vercel = JSON.parse(read("vercel.json") || "{}");
const installCommand = String(vercel.installCommand ?? "");
if (!installCommand.includes("rm -f package-lock.json") || !installCommand.includes("yarn install --frozen-lockfile")) {
  failures.push("vercel.json: installCommand must remove stale package-lock.json and use frozen Yarn install");
}
const crons = Array.isArray(vercel.crons) ? vercel.crons : [];
if (crons.length !== 1 || crons[0]?.path !== "/api/cron/daily-maintenance") {
  failures.push("vercel.json: exactly one durable daily-maintenance cron must be configured");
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
