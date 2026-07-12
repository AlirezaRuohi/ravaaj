import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const databaseUrl = process.env.DIRECT_URL || process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DIRECT_URL یا DATABASE_URL تنظیم نشده است.");

const directory = mkdtempSync(join(tmpdir(), "rawag-backup-check-"));
const backupPath = join(directory, "rawag.dump");

try {
  execFileSync(
    "pg_dump",
    ["--format=custom", "--no-owner", "--file", backupPath, databaseUrl],
    { stdio: "inherit" },
  );
  const size = statSync(backupPath).size;
  if (size < 1024) throw new Error("فایل Backup غیرعادی کوچک است.");
  execFileSync("pg_restore", ["--list", backupPath], { stdio: "inherit" });
  console.log(`Backup قابل خواندن است (${Math.round(size / 1024)} KiB).`);
  console.log(
    "برای آزمون بازیابی کامل، این فایل را در یک دیتابیس موقت با pg_restore اجرا کنید.",
  );
} finally {
  rmSync(directory, { recursive: true, force: true });
}
