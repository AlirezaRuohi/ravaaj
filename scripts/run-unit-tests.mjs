import { spawnSync } from "node:child_process";

// Railpack sets NODE_ENV=production during the build. Unit tests must run in
// test mode so production-only runtime guards (for example REDIS_URL) do not
// execute while test doubles are being installed.
const yarn = process.platform === "win32" ? "yarn.cmd" : "yarn";
const result = spawnSync(yarn, ["test:unit:raw"], {
  cwd: process.cwd(),
  env: { ...process.env, NODE_ENV: "test" },
  stdio: "inherit",
});

if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
