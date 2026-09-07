import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const isProductionDeployment = process.env.VERCEL_ENV === "production";
const yarn = process.platform === "win32" ? "yarn.cmd" : "yarn";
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

// Branding stays fully static: app/icon.ico is the browser favicon.
// The install prompt uses /icons/ravaj-install.svg, while the launcher
// uses the dedicated /icons/ravaj-pwa.svg maskable asset.
// Remove only stale App Router metadata files left by older revisions.
run(process.execPath, ["scripts/remove-generated-brand-icons.mjs"]);

if (isProductionDeployment || process.env.VALIDATE_PRODUCTION_ENV === "true") {
  run(process.execPath, ["scripts/validate-production-env.mjs"]);
}

// Some older branches still contain three legacy auth components that update
// local state synchronously in effects. Normalize those exact effects before
// the strict React lint gate. The normalizer is idempotent and validates the
// resulting TypeScript before writing.
run(process.execPath, ["scripts/normalize-auth-effect-state.mjs"]);
run(executable("prisma"), ["generate"]);

// Never mutate Production before the entire application quality suite passes.
// All production migrations follow the expand/repair pattern, so if the later
// Next build fails the currently deployed application remains compatible with
// the already-expanded schema.
run(yarn, ["quality:phase5"]);
run(yarn, ["lint:ci"]);
run(yarn, ["typecheck"]);
run(yarn, ["test:unit"]);
run(yarn, ["quality:phase6"]);

if (isProductionDeployment) {
  // A historical admin repair was previously applied to Production without its
  // three original migration records. Reconcile only that reviewed drift and
  // prove its full postconditions before Prisma is allowed to continue.
  run(process.execPath, ["scripts/reconcile-production-migrations.mjs"]);
  run(executable("prisma"), ["migrate", "deploy"]);
  run(executable("tsx"), ["scripts/database-doctor.ts"]);
  run(executable("prisma"), ["migrate", "status"]);
}

run(executable("next"), ["build"]);
