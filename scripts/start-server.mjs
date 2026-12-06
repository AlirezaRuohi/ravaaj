import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { fileURLToPath } from "node:url";

// Railway supplies PORT dynamically; keep local development fallback at 3005.
const nextCli = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const port = process.env.PORT || "3005";
const localPort = Number(port);
const scheduleMaintenance = Boolean(process.env.RAILWAY_SERVICE_ID)
  && process.env.RAILWAY_ENVIRONMENT_NAME === "production"
  && Number.isInteger(localPort) && localPort >= 1 && localPort <= 65535;

// Only the supervisor and its Next child know this per-process credential.
const runnerToken = scheduleMaintenance ? randomBytes(32).toString("base64url") : "";
const child = spawn(process.execPath, [nextCli, "start", "-H", "0.0.0.0", "-p", port], {
  cwd: process.cwd(),
  env: { ...process.env, RAVAAJ_RAILWAY_MAINTENANCE_TOKEN: runnerToken },
  stdio: "inherit",
});

const RETRY_MS = 5 * 60_000;
let timer;
let stopping = false;

async function runMaintenance() {
  let delay = RETRY_MS;
  try {
    const response = await fetch(`http://127.0.0.1:${localPort}/api/cron/daily-maintenance`, {
      headers: { authorization: `Bearer ${runnerToken}`, accept: "application/json" },
      redirect: "error",
      signal: AbortSignal.timeout(65_000),
    });
    if (response.status === 200) {
      const result = await response.json();
      const next = Date.parse(result.nextRunAt);
      if (result.status === "healthy" && Number.isFinite(next)) {
        delay = Math.max(1000, next - Date.now());
      }
    } else if (response.status !== 202) {
      console.error("[daily-maintenance] Scheduled request failed:", response.status);
    }
  } catch {
    console.error("[daily-maintenance] Scheduled request could not be completed.");
  } finally {
    if (!stopping) timer = setTimeout(runMaintenance, delay).unref();
  }
}

if (scheduleMaintenance) timer = setTimeout(runMaintenance, 15_000).unref();

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    stopping = true;
    clearTimeout(timer);
    child.kill(signal);
  });
}

child.on("error", (error) => {
  console.error("[start] Failed to launch Next.js:", error);
  process.exit(1);
});

child.on("exit", (code, signal) => {
  process.exit(signal ? 1 : (code ?? 1));
});
