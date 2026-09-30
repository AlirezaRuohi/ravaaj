import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DIRECT_URL یا DATABASE_URL تنظیم نشده است.");

function run(
  command: string,
  args: string[],
  capture = false,
  env: NodeJS.ProcessEnv = process.env,
) {
  return execFileSync(command, args, {
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    encoding: capture ? "utf8" : undefined,
    env,
  }) as string | Buffer;
}

function quotedIdentifier(value: string) {
  return `"${value.replaceAll('"', '""')}"`;
}

const source = new URL(databaseUrl);
const adminUrl = new URL(process.env.BACKUP_ADMIN_DATABASE_URL || databaseUrl);
adminUrl.pathname = process.env.BACKUP_ADMIN_DATABASE_URL
  ? new URL(process.env.BACKUP_ADMIN_DATABASE_URL).pathname
  : "/postgres";
adminUrl.search = "";
const restoreDbName = `rawag_restore_check_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
const restoreUrl = new URL(adminUrl);
restoreUrl.pathname = `/${restoreDbName}`;
const directory = mkdtempSync(join(tmpdir(), "rawag-backup-check-"));
const backupPath = join(directory, "rawag.dump");
let databaseCreated = false;

try {
  run("pg_dump", ["--format=custom", "--no-owner", "--file", backupPath, source.toString()]);
  const size = statSync(backupPath).size;
  if (size < 1024) throw new Error("فایل Backup غیرعادی کوچک است.");
  run("pg_restore", ["--list", backupPath]);

  run("psql", [
    adminUrl.toString(),
    "--set",
    "ON_ERROR_STOP=1",
    "--command",
    `CREATE DATABASE ${quotedIdentifier(restoreDbName)};`,
  ]);
  databaseCreated = true;

  run("pg_restore", [
    "--exit-on-error",
    "--no-owner",
    "--dbname",
    restoreUrl.toString(),
    backupPath,
  ]);

  const restoredEnv = {
    ...process.env,
    DATABASE_URL: restoreUrl.toString(),
    DIRECT_URL: restoreUrl.toString(),
  };
  const yarn = process.platform === "win32" ? "yarn.cmd" : "yarn";

  if (process.argv.includes("--migrate")) {
    console.log("Running migration rehearsal on restored database...");
    run(yarn, ["prisma", "migrate", "deploy"], false, restoredEnv);
  }
  if (process.argv.includes("--rawag-plus-preflight")) {
    console.log("Running Rawag Plus production preflight on restored database...");
    run(yarn, ["rawag-plus:preflight:production"], false, restoredEnv);
  }

  const verification = String(
    run(
      "psql",
      [
        restoreUrl.toString(),
        "--set",
        "ON_ERROR_STOP=1",
        "--tuples-only",
        "--no-align",
        "--command",
        `
          SELECT json_build_object(
            'tables', (SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public'),
            'constraints', (SELECT COUNT(*) FROM information_schema.table_constraints WHERE table_schema = 'public'),
            'users', (SELECT COUNT(*) FROM users),
            'products', (SELECT COUNT(*) FROM products),
            'needs', (SELECT COUNT(*) FROM needs),
            'campaigns', (SELECT COUNT(*) FROM campaigns),
            'payments', (SELECT COUNT(*) FROM payments),
            'adminRecords', (SELECT COUNT(*) FROM admin_records)
          );
        `,
      ],
      true,
    ),
  ).trim();
  const result = JSON.parse(verification) as { tables: number; constraints: number };
  if (result.tables < 10 || result.constraints < 10) {
    throw new Error("Restore انجام شد اما تعداد جدول‌ها یا Constraintها غیرعادی است.");
  }
  console.log(`Backup و بازیابی کامل موفق بود (${Math.round(size / 1024)} KiB).`);
  console.log(verification);
} finally {
  if (databaseCreated) {
    try {
      run("psql", [
        adminUrl.toString(),
        "--set",
        "ON_ERROR_STOP=1",
        "--command",
        `DROP DATABASE IF EXISTS ${quotedIdentifier(restoreDbName)} WITH (FORCE);`,
      ]);
    } catch (error) {
      console.error("پاک‌کردن دیتابیس موقت ناموفق بود:", error);
    }
  }
  rmSync(directory, { recursive: true, force: true });
}
