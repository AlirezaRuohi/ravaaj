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

// Branding is fully static: app/icon.ico is the browser favicon and the PWA
// uses the dedicated /icons/ravaj-pwa.svg launcher asset and /icons/ravaj.ico fallback.
// This step only removes obsolete conflicting files; it never generates,
// converts, resizes, or overwrites icons.
run(process.execPath, ["scripts/remove-generated-brand-icons.mjs"]);

if (process.env.VERCEL_ENV === "production" || process.env.VALIDATE_PRODUCTION_ENV === "true") {
  run(process.execPath, ["scripts/validate-production-env.mjs"]);
}

// Some older branches still contain three legacy auth components that update
// local state synchronously in effects. Normalize those exact effects before
// the strict React lint gate. The normalizer is idempotent and validates the
// resulting TypeScript before writing.
run(process.execPath, ["scripts/normalize-auth-effect-state.mjs"]);
run(executable("prisma"), ["generate"]);
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["quality:phase5"]);
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["lint:ci"]);
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["typecheck"]);
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["test:unit"]);
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["quality:phase6"]);
run(executable("next"), ["build"]);
