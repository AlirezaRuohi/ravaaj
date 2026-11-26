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
run(process.execPath, ["scripts/check-function-traces.mjs"]);

if (isProductionDeployment) {
  // A historical admin repair was previously applied to Production without its
  // three original migration records. Reconcile only that reviewed drift and
  // prove its full postconditions before Prisma is allowed to continue.
  run(process.execPath, ["scripts/assert-production-database-provider.mjs"]);
  run(process.execPath, ["scripts/reconcile-production-migrations.mjs"]);
  run(executable("prisma"), ["migrate", "deploy"]);
  run(process.execPath, ["scripts/check-service-consultation-schema.mjs"]);
  run(process.execPath, ["scripts/check-article-discussions-schema.mjs"]);
  run(executable("tsx"), ["scripts/verify-public-data-api-lockdown.ts"]);
  run(executable("tsx"), ["scripts/repair-personal-workspace-provisioning.ts"]);
  run(executable("tsx"), ["scripts/repair-legacy-card-transfer-billing-workspaces.ts"]);
  run(executable("tsx"), ["scripts/database-doctor.ts"]);
  run(executable("prisma"), ["migrate", "status"]);
  run(yarn, ["rawag-plus:preflight:production"]);
}

// Database verification is the final Production release gate. If it fails,
// vercel-build exits non-zero and the already-built output is never published.

 
// ONE-TIME isolated editorial-CMS staging bootstrap. This is never enabled in
// Production and is scoped to the release-gates Git branch in Vercel.
// The precheck refuses any database that already contains application tables.
if (process.env.BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-20261107"
  || process.env.BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-recovery-20261107") {
  if (process.env.VERCEL_ENV !== "preview"
    || process.env.VERCEL_GIT_COMMIT_REF !== "feat/blog-cms-phase6-release-gates"
    || !process.env.DATABASE_URL
    || !process.env.DIRECT_URL) {
    throw new Error("NO-GO: isolated staging bootstrap is restricted to the approved Preview branch with database URLs.");
  }
  if (process.env.BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-recovery-20261107") {
    // This one historical migration renames a particular production user's workspace.
    // It cannot run on a blank testing database; first prove no user data exists.
    run(process.execPath, ["scripts/blog-cms-isolated-staging-recovery-check.mjs"]);
    run(executable("prisma"), ["migrate", "resolve", "--applied", "20261023170000_rename_ferjad_creator_slug"]);
  } else {
    run(process.execPath, ["scripts/blog-cms-isolated-staging-precheck.mjs"]);
  }
  // Use only the official tracked migration chain and preserve its audit history.
  run(executable("prisma"), ["migrate", "deploy"]);
  run(executable("prisma"), ["migrate", "status"]);
  run(yarn, ["blog:release:preflight"]);
}


// ONE-TIME, disposable staging article fixture, independent of schema bootstrap.
// Existing production data is explicitly refused; full editorial preflight runs after.
if (process.env.BLOG_CMS_ISOLATED_STAGING_BOOTSTRAP === "approved-ravaaj-isolated-seed-20261107") {
  if (process.env.VERCEL_ENV !== "preview"
    || process.env.VERCEL_GIT_COMMIT_REF !== "feat/blog-cms-phase6-release-gates"
    || !process.env.DATABASE_URL || !process.env.DIRECT_URL) {
    throw new Error("NO-GO: isolated staging seed is forbidden outside the approved Preview branch.");
  }
  run(executable("prisma"), ["migrate", "status"]);
  run(process.execPath, ["scripts/blog-cms-isolated-staging-access.mjs"]);
  run(process.execPath, ["scripts/blog-cms-isolated-staging-seed.mjs"]);
  run(yarn, ["blog:release:preflight"]);
}

