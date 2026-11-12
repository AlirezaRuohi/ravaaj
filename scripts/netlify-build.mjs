import { spawnSync } from "node:child_process";

function value(name) {
  return process.env[name]?.trim() ?? "";
}

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Netlify must not invoke the Vercel release script: that script performs
// Vercel-specific production migration reconciliation and database repairs.
if (process.env.CONTEXT === "production") {
  run(process.execPath, ["scripts/validate-production-env.mjs"]);
  const missing = [];
  if (value("MEDIA_STORAGE_PROVIDER") !== "supabase-storage") {
    missing.push("MEDIA_STORAGE_PROVIDER=supabase-storage");
  }
  if (!value("SUPABASE_SECRET_KEY")) missing.push("SUPABASE_SECRET_KEY");
  if (!value("RESEND_API_KEY")) missing.push("RESEND_API_KEY");
  if (!value("EMAIL_OTP_FROM")) missing.push("EMAIL_OTP_FROM");
  if (!value("ADMIN_LOGIN_PATH")) missing.push("ADMIN_LOGIN_PATH");
  if (value("AUTH_EXPOSE_DEV_OTP").toLowerCase() === "true") {
    throw new Error("AUTH_EXPOSE_DEV_OTP must not be enabled in production.");
  }
  if (
    value("MEDIA_VIDEO_UPLOADS_ENABLED").toLowerCase() === "true" &&
    value("MEDIA_VIDEO_WORKER_ENABLED").toLowerCase() !== "true"
  ) {
    throw new Error("Video uploads cannot be enabled until the media worker is deployed.");
  }
  if (missing.length) {
    throw new Error("Netlify production configuration is incomplete: " + missing.join(", "));
  }
}

run(process.execPath, ["scripts/remove-generated-brand-icons.mjs"]);
// Keep the repository's full lint, type, unit-test, release-gate and Next build.
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["build"]);
