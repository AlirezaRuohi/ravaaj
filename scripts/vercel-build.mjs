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

// Remove obsolete icon routes and prepare transparent PNG PWA assets before release tests.
run(process.execPath, ["scripts/remove-generated-brand-icons.mjs"]);
run(process.execPath, ["scripts/prepare-pwa-icons.mjs"]);

if (isProductionDeployment || process.env.VALIDATE_PRODUCTION_ENV === "true") {
  run(process.execPath, ["scripts/validate-production-env.mjs"]);
}

// Some older branches still contain three legacy auth components that update
// local state synchronously in effects. Normalize those exact effects before
// the strict React lint gate. The normalizer is idempotent and validates the
// resulting TypeScript before writing.
run(process.execPath, ["scripts/normalize-auth-effect-state.mjs"]);
run(executable("prisma"), ["generate"]);

// Prove the application is releasable before Production can mutate its database.
// Vercel publishes build output only after this script exits successfully, so a
// failed compile/type/bundle step cannot advance the Production schema.
run(yarn, ["quality:phase5"]);
run(yarn, ["lint:ci"]);
run(yarn, ["typecheck"]);
run(yarn, ["test:unit"]);
run(yarn, ["quality:phase6"]);
run(executable("next"), ["build"]);

// Explicitly gated ONE-TIME bootstrap for the isolated SEO PR Preview only.
// Never runs in Production or on other branches, and refuses any nonempty DB.
if (process.env.RAVAAJ_SEO_PREVIEW_BOOTSTRAP === "seo-pr209-fresh-db-once-20261106") {
  run(process.execPath, ["scripts/seo-preview-bootstrap.mjs"]);
}

if (isProductionDeployment) {
  // A historical admin repair was previously applied to Production without its
  // three original migration records. Reconcile only that reviewed drift and
  // prove its full postconditions before Prisma is allowed to continue.
  run(process.execPath, ["scripts/assert-production-database-provider.mjs"]);
  run(process.execPath, ["scripts/reconcile-production-migrations.mjs"]);
  run(executable("prisma"), ["migrate", "deploy"]);
  run(executable("tsx"), ["scripts/repair-personal-workspace-provisioning.ts"]);
  run(executable("tsx"), ["scripts/repair-legacy-card-transfer-billing-workspaces.ts"]);
  run(executable("tsx"), ["scripts/database-doctor.ts"]);
  run(executable("prisma"), ["migrate", "status"]);
  run(yarn, ["rawag-plus:preflight:production"]);
}

// Database verification is the final Production release gate. If it fails,
// vercel-build exits non-zero and the already-built output is never published.
