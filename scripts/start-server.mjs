import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

// Railway supplies PORT dynamically; keep local development fallback at 3005.
const nextCli = fileURLToPath(new URL("../node_modules/next/dist/bin/next", import.meta.url));
const port = process.env.PORT || "3005";
const child = spawn(process.execPath, [nextCli, "start", "-H", "0.0.0.0", "-p", port], {
  cwd: process.cwd(),
  env: process.env,
  stdio: "inherit",
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => child.kill(signal));
}

child.on("error", (error) => {
  console.error("[start] Failed to launch Next.js:", error);
  process.exit(1);
});
child.on("exit", (code, signal) => {
  process.exit(signal ? 1 : (code ?? 1));
});
