import { spawnSync } from "node:child_process";

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: process.cwd(),
    env: process.env,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// Hosting migration must not run the Vercel release script: that script
// reconciles migrations, deploys schema changes, and repairs production data.
if (process.env.CONTEXT === "production") {
  run(process.execPath, ["scripts/validate-production-env.mjs"]);
  // Store IDs alone rely on Vercel OIDC, which is not available on Netlify.
  const value = (name) => process.env[name]?.trim() ?? "";
  const missing = [];
  if (!value("BLOB_PRIVATE_READ_WRITE_TOKEN")) missing.push("BLOB_PRIVATE_READ_WRITE_TOKEN");
  if (!value("BLOB_PUBLIC_READ_WRITE_TOKEN") && !value("BLOB_READ_WRITE_TOKEN")) {
    missing.push("BLOB_PUBLIC_READ_WRITE_TOKEN or BLOB_READ_WRITE_TOKEN");
  }
  if (!value("RESEND_API_KEY")) missing.push("RESEND_API_KEY");
  if (!value("EMAIL_OTP_FROM")) missing.push("EMAIL_OTP_FROM");
  if (value("AUTH_EXPOSE_DEV_OTP").toLowerCase() === "true") {
    throw new Error("AUTH_EXPOSE_DEV_OTP must not be enabled in production.");
  }
  if (missing.length) {
    throw new Error("Netlify production configuration is incomplete: " + missing.join(", "));
  }
}

run(process.execPath, ["scripts/remove-generated-brand-icons.mjs"]);
// The standard build retains lint, types, unit tests, release gates,
// Prisma client generation, and next build. It does not run migrations.
run(process.platform === "win32" ? "yarn.cmd" : "yarn", ["build"]);
