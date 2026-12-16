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

// Normalize legacy auth effects before the strict React lint gate.
// The normalizer is idempotent and validates the resulting TypeScript before writing.
run(process.execPath, ["scripts/normalize-auth-effect-state.mjs"]);
run(executable("prisma"), ["generate"]);

// Vercel builds must be side-effect-free with respect to persistent production data.
// Database migrations, admin provisioning, repairs and release preflights belong to
// the explicitly approved GitHub Actions workflow: .github/workflows/release-database.yml.
run(yarn, ["quality:phase5"]);
run(yarn, ["lint:ci"]);
run(yarn, ["typecheck"]);
run(yarn, ["test:unit"]);
run(yarn, ["quality:phase6"]);
run(executable("next"), ["build"]);
run(process.execPath, ["scripts/check-function-traces.mjs"]);

// ONE-TIME isolated editorial-CMS staging bootstrap. Never enabled in Production;
// restricted to the dedicated Preview branch and requires an explicit approval token.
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
