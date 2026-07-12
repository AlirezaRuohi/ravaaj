import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const executable = (name) =>
  path.join(root, "node_modules", ".bin", `${name}${process.platform === "win32" ? ".cmd" : ""}`);

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

const migrationSetting = process.env.RUN_DATABASE_MIGRATIONS_ON_BUILD?.trim().toLowerCase();
const shouldMigrate =
  migrationSetting === "true" ||
  (process.env.VERCEL_ENV === "production" && migrationSetting !== "false");

if (shouldMigrate) {
  if (!process.env.DATABASE_URL || !process.env.DIRECT_URL) {
    console.error(
      "Production migration requires both DATABASE_URL and DIRECT_URL in Vercel Environment Variables.",
    );
    process.exit(1);
  }
  console.log("Applying pending Prisma migrations to the production database...");
  run(executable("prisma"), ["migrate", "deploy"]);
}

run(executable("prisma"), ["generate"]);
run(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "lint"]);
run(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "typecheck"]);
run(process.platform === "win32" ? "npm.cmd" : "npm", ["run", "test:unit"]);
run(executable("next"), ["build"]);
