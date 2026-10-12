import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const RELEASE_EVIDENCE = Object.freeze([
  ["RAWAG_PLUS_V2_APPROVED_RELEASE_SHA", "explicit product and financial release approval"],
  ["RAWAG_PLUS_V2_CI_PASSED_SHA", "successful trusted GitHub CI quality run"],
  ["RAWAG_PLUS_V2_STAGING_MIGRATION_SHA", "isolated staging migration and schema doctor"],
  ["RAWAG_PLUS_V2_STAGING_RESTORE_SHA", "staging snapshot backup and restore rehearsal"],
  ["RAWAG_PLUS_V2_PROVIDER_E2E_SHA", "verified live-provider payment and signed callback E2E"],
  ["RAWAG_PLUS_V2_ADMIN_PRICING_E2E_SHA", "authorized pricing edits for three plans and all 18 add-ons, historical snapshots, concurrent edits and server-side re-quoting"],
  ["RAWAG_PLUS_V2_REFUND_E2E_SHA", "repeated callback, refund and charge reversal E2E"],
  ["RAWAG_PLUS_V2_SCOPED_ENTITLEMENTS_SHA", "all 18 add-on benefit/usage adapters accepted"],
  ["RAWAG_PLUS_V2_PG_CONCURRENCY_SHA", "PostgreSQL quota, booking and usage race tests"],
  ["RAWAG_PLUS_V2_RBAC_SECURITY_SHA", "RBAC, privacy, CSRF, abuse and contact consent verification"],
  ["RAWAG_PLUS_V2_BROWSER_QA_SHA", "mobile RTL, keyboard, a11y and reduced-motion QA"],
  ["RAWAG_PLUS_V2_SEO_PERFORMANCE_SHA", "SEO, load, latency and telemetry QA"],
  ["RAWAG_PLUS_V2_OPERATIONS_CAPACITY_SHA", "approved support, boost and consultation capacity"],
  ["RAWAG_PLUS_V2_ROLLBACK_REHEARSAL_SHA", "rollback and customer continuity rehearsal"],
]);

export function assessPlusV2ReleaseEnvironment(env, { force = false } = {}) {
  const isProduction = env.VERCEL_ENV === "production";
  if (!isProduction && !force) return { production: false, passed: true, blocking: [], commit: null };
  const commit = String(env.VERCEL_GIT_COMMIT_SHA || "").toLowerCase();
  const blocking = [];
  if (!/^[0-9a-f]{40}$/.test(commit))
    blocking.push("VERCEL_GIT_COMMIT_SHA: missing exact 40-character Git SHA");
  for (const [key, description] of RELEASE_EVIDENCE) {
    const proof = String(env[key] || "").toLowerCase();
    if (!/^[0-9a-f]{40}$/.test(proof) || proof !== commit)
      blocking.push(`${key}: missing verified evidence for ${description}`);
  }
  const v2Switches = [
    "RAWAG_PLUS_V2_SALES_ENABLED", "RAWAG_PLUS_V2_DISCOVER_ENABLED",
    "RAWAG_PLUS_V2_GROWTH_ENABLED", "RAWAG_PLUS_V2_ADDONS_ENABLED",
    "RAWAG_PLUS_V2_ADDON_FULFILLMENT_ENABLED", "RAWAG_PLUS_V2_FULFILLMENT_ENABLED",
    "RAWAG_PLUS_V2_FEATURES_ENABLED", "RAWAG_PLUS_V2_QUOTAS_ENABLED",
    "RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED",
  ];
  if (v2Switches.some(key => String(env[key] || "").toLowerCase() === "true")) {
    if (!/^[a-z0-9_-]{3,64}$/i.test(String(env.RAWAG_PLUS_V2_APPROVED_COHORT || "")))
      blocking.push("RAWAG_PLUS_V2_APPROVED_COHORT: release needs an explicit named pilot cohort");
    const rollout = Number(env.RAWAG_PLUS_V2_ROLLOUT_PERCENT);
    if (!Number.isInteger(rollout) || rollout < 1 || rollout > 5)
      blocking.push("RAWAG_PLUS_V2_ROLLOUT_PERCENT: pilot must start at 1–5 percent");
    blocking.push("feature cohort enforcement must be independently reviewed before enabling sales");
  }
  return { production: isProduction, passed: blocking.length === 0, blocking, commit };
}
export function releaseGateStatusMessage(result) {
  if (result.passed) return "Rawag Plus V2 production release evidence approved.";
  return `Rawag Plus V2 release BLOCKED by ${result.blocking.length} missing conditions.\n` +
    result.blocking.map(reason => `- ${reason}`).join("\n");
}

const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const force = process.argv.includes("--check");
  const result = assessPlusV2ReleaseEnvironment(process.env, { force });
  if (!result.production && !force) {
    process.stdout.write("Rawag Plus V2 gate skipped outside production. No database changes made.\n");
  } else {
    process.stdout.write(releaseGateStatusMessage(result) + "\n");
    if (!result.passed) process.exitCode = 1;
  }
}
