import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const approved = process.env.DATABASE_RELEASE_APPROVED === "true";
if (!approved) {
  throw new Error("Production database release requires the reviewed-and-approved GitHub Actions environment.");
}

const bin = (name) => path.join(root, "node_modules", ".bin", `${name}${process.platform === "win32" ? ".cmd" : ""}`);

function run(command, args, label) {
  console.log(`\n[db:release] ${label}`);
  const result = spawnSync(command, args, {
    cwd: root,
    env: { ...process.env, DATABASE_RELEASE_APPROVED: "true" },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`[db:release] ${label} failed with exit code ${result.status ?? "unknown"}`);
}

// Generate the client in this isolated job before any script imports PrismaClient.
run(bin("prisma"), ["generate"], "Generate Prisma Client");

// Refuse an unexpected production database provider before inspecting or changing migration history.
run(process.execPath, ["scripts/assert-production-database-provider.mjs"], "Verify Production database provider");

// Reconcile only the explicitly allow-listed legacy migration history before deploying.
run(process.execPath, ["scripts/reconcile-production-migrations.mjs"], "Reconcile known migration history");

// Apply only tracked Prisma migrations; never reset, push, or seed production data.
run(bin("prisma"), ["migrate", "deploy"], "Deploy tracked migrations");

// Verify critical security and runtime contracts before any targeted data repair.
run(bin("tsx"), ["scripts/verify-public-data-api-lockdown.ts"], "Verify public Data API lockdown");
run(process.execPath, ["scripts/check-service-consultation-schema.mjs"], "Verify service consultation schema");

// Repairs are narrowly scoped, additive, and ordered by their dependencies.
run(bin("tsx"), ["scripts/repair-personal-workspace-provisioning.ts"], "Repair verified personal workspaces");
run(bin("tsx"), ["scripts/repair-legacy-card-transfer-billing-workspaces.ts"], "Repair verified legacy card-transfer billing workspaces");

// The doctor is the final broad Prisma/runtime and data-integrity gate.
run(bin("tsx"), ["scripts/database-doctor.ts"], "Verify complete database runtime contract");
run(bin("prisma"), ["migrate", "status"], "Confirm migration history");

// Admin provisioning remains last and is governed by the protected GitHub environment.
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["admin:ensure"], "Ensure production administrator");

console.log("\n[db:release] Approved production database release completed.");
