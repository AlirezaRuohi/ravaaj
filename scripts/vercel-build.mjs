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

run(executable("prisma"), ["generate"]);
run(executable("next"), ["build"]);
