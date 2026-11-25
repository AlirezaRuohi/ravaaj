import { execFile } from "node:child_process";
import { pathToFileURL } from "node:url";
import { promisify } from "node:util";

const runFile = promisify(execFile);
const archiveName = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z-[a-zA-Z0-9_-]+-[a-zA-Z0-9_-]+\.tar\.age$/;

export function evaluateBackupFreshness(entries, { now = Date.now(), maxAgeHours = 36 } = {}) {
  if (!Array.isArray(entries) || !Number.isFinite(maxAgeHours) || maxAgeHours <= 0) {
    return { ok: false, reason: "invalid-inventory-or-threshold" };
  }
  let newest = null;
  for (const entry of entries) {
    if (entry?.IsDir !== false || !Number.isSafeInteger(entry.Size) || entry.Size <= 1024) continue;
    const match = archiveName.exec(entry.Path);
    if (!match) continue;
    const [, year, month, day, hour, minute, second] = match;
    const stamp = `${year}-${month}-${day}T${hour}:${minute}:${second}.000Z`;
    const created = Date.parse(stamp);
    if (!Number.isFinite(created) || new Date(created).toISOString() !== stamp || created > now) continue;
    if (newest === null || created > newest) newest = created;
  }
  if (newest === null) return { ok: false, reason: "no-backup" };
  const lastObjectAt = new Date(newest).toISOString();
  return now - newest <= maxAgeHours * 3_600_000
    ? { ok: true, lastObjectAt }
    : { ok: false, reason: "stale-backup", lastObjectAt };
}

export async function checkBackblazeFreshness({ env = process.env, run = runFile, now = Date.now() } = {}) {
  const bucket = env.BACKBLAZE_B2_BUCKET?.trim();
  const account = env.BACKBLAZE_B2_READ_KEY_ID?.trim();
  const key = env.BACKBLAZE_B2_READ_APPLICATION_KEY?.trim();
  if (!account || !key || !/^[a-z0-9][a-z0-9-]{4,48}[a-z0-9]$/.test(bucket ?? "")) {
    return { ok: false, reason: "missing-or-invalid-read-configuration" };
  }
  const maxAgeHours = Number(env.BACKUP_MAX_AGE_HOURS ?? 36);
  if (!Number.isFinite(maxAgeHours) || maxAgeHours <= 0) {
    return { ok: false, reason: "invalid-inventory-or-threshold" };
  }

  try {
    const { stdout } = await run("rclone", [
      "--config", "/dev/null", "lsjson", `ravaajverify:${bucket}/production/public`,
      "--files-only", "--no-modtime", "--no-mimetype", "--include", "*.tar.age",
    ], {
      env: {
        ...env,
        RCLONE_CONFIG_RAVAAJVERIFY_TYPE: "b2",
        RCLONE_CONFIG_RAVAAJVERIFY_ACCOUNT: account,
        RCLONE_CONFIG_RAVAAJVERIFY_KEY: key,
      },
      timeout: 30_000,
      maxBuffer: 8 * 1024 * 1024,
    });
    return evaluateBackupFreshness(JSON.parse(stdout), { now, maxAgeHours });
  } catch {
    return { ok: false, reason: "inventory-unavailable" };
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const result = await checkBackblazeFreshness();
  console.log(JSON.stringify({ ...result, scope: "encrypted-object-metadata" }));
  process.exitCode = result.ok ? 0 : 1;
}
