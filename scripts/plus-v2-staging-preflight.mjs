import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export function getPostgresIdentity(url) {
  if (!url) return null;
  try {
    const value = new URL(url);
    if (!["postgres:", "postgresql:"].includes(value.protocol) || !value.hostname || !value.pathname.slice(1)) return null;
    return `${value.hostname.toLowerCase()}/${decodeURIComponent(value.pathname.slice(1))}`;
  } catch { return null; }
}
export function assessStagingPreflight(env) {
  const issues = [];
  if (env.VERCEL_ENV === "production") issues.push("Production environment is forbidden");
  const stage = String(env.RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY || "");
  const prod = String(env.RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY || "");
  const db = getPostgresIdentity(env.DATABASE_URL);
  const direct = env.DIRECT_URL ? getPostgresIdentity(env.DIRECT_URL) : db;
  if (!stage || !prod || stage === prod) issues.push("Distinct staging and production DB identities must be explicitly configured");
  if (!db || db !== stage || direct !== stage) issues.push("Connected DATABASE_URL and DIRECT_URL must both match verified staging DB identity");
  if (env.RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED !== "true") issues.push("Pilot flag must be explicitly enabled for preview testing");
  return { safe: issues.length === 0, issues, stagingIdentity: stage || null };
}
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const result = assessStagingPreflight(process.env);
  if (!result.safe) {
    process.stderr.write("Rawag Plus V2 staging preflight BLOCKED:\n" + result.issues.map(x => "- " + x).join("\n") + "\n");
    process.exitCode = 1;
  } else {
    process.stdout.write("Staging DB identity verified. Running read-only Prisma migration status...\n");
    const task = spawnSync(process.platform === "win32" ? "yarn.cmd" : "yarn", ["prisma", "migrate", "status"], {
      cwd: process.cwd(), env: process.env, stdio: "inherit", timeout: 120_000, shell: false,
    });
    if (task.error) {
      process.stderr.write("Unable to inspect migrations. No DB writes were attempted.\n");
      process.exitCode = 1;
    } else {
      process.exitCode = task.status ?? 1;
    }
  }
}
