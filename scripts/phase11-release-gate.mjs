import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

export const PHASE11_PROOF_KEYS = Object.freeze([
  ["RAWAG_PHASE11_STAGING_DB_SHA", "isolated staging migrations, schema and price-catalog validation"],
  ["RAWAG_PHASE11_RESTORE_SHA", "staging backup/restore rehearsal and customer continuity plan"],
  ["RAWAG_PHASE11_RBAC_E2E_SHA", "real authenticated user/admin and cross-workspace isolation E2E"],
  ["RAWAG_PHASE11_FINANCIAL_E2E_SHA", "non-cost-bearing billing, cancellation, replay, refund and concurrency E2E"],
  ["RAWAG_PHASE11_BROWSER_QA_SHA", "RTL/mobile/desktop/accessibility browser execution"],
  ["RAWAG_PHASE11_SEO_PERFORMANCE_SHA", "live product indexability and measured performance review"],
  ["RAWAG_PHASE11_OPERATIONS_SHA", "support capacity, monitoring, incident and rollback owner review"],
  ["RAWAG_PHASE11_POSTDEPLOY_SMOKE_SHA", "approved read-only smoke/health checklist and postrelease review"],
]);

const sha40 = /^[a-f0-9]{40}$/;
const booleanTrue = (value) => String(value || "").toLowerCase() === "true";

export function assessPhase11ProductionReadiness(env, { force = false } = {}) {
  const production = env.VERCEL_ENV === "production";
  if (!production && !force) return {
    production: false, checked: false, ready: false,
    blockers: ["Preview only: no Production promotion or database migration was attempted."],
  };

  const sha = String(env.VERCEL_GIT_COMMIT_SHA || "").toLowerCase();
  const blockers = [];

  if (!production) blockers.push("Target environment must be Vercel Production.");
  if (String(env.VERCEL_GIT_COMMIT_REF || "") !== "master")
    blockers.push("Vercel release must originate from reviewed master, never an unmerged Draft feature PR.");
  if (!sha40.test(sha)) blockers.push("Missing exact VERCEL_GIT_COMMIT_SHA.");

  const approval = String(env.RAWAG_PHASE11_APPROVED_RELEASE_SHA || "").toLowerCase();
  if (!sha40.test(approval) || approval !== sha)
    blockers.push("RAWAG_PHASE11_APPROVED_RELEASE_SHA must independently approve the exact Git SHA.");
  if (!booleanTrue(env.RAWAG_PHASE11_GO_LIVE_APPROVED))
    blockers.push("RAWAG_PHASE11_GO_LIVE_APPROVED must be explicitly granted after human review.");

  for (const [key, title] of PHASE11_PROOF_KEYS) {
    const actual = String(env[key] || "").toLowerCase();
    if (!sha40.test(actual) || actual !== sha)
      blockers.push(`${key}: no accepted exact-SHA evidence for ${title}.`);
  }

  if (!booleanTrue(env.RAWAG_PHASE11_BACKUP_RESTORE_VERIFIED))
    blockers.push("RAWAG_PHASE11_BACKUP_RESTORE_VERIFIED: restore rehearsal not approved.");

  const v2Flags = [
    "RAWAG_PLUS_V2_SALES_ENABLED", "RAWAG_PLUS_V2_ADDONS_ENABLED",
    "RAWAG_PLUS_V2_ADDON_FULFILLMENT_ENABLED", "RAWAG_PLUS_V2_FULFILLMENT_ENABLED",
  ];
  if (v2Flags.some((key) => booleanTrue(env[key]))) {
    const cohort = String(env.RAWAG_PLUS_V2_APPROVED_COHORT || "");
    const percent = Number(env.RAWAG_PLUS_V2_ROLLOUT_PERCENT);
    if (!/^[a-z0-9_-]{3,64}$/i.test(cohort) || !Number.isInteger(percent) || percent < 1 || percent > 5)
      blockers.push("V2 payments/fulfillment must be restricted to an approved 1–5% cohort.");
  }

  return { production, checked: true, ready: blockers.length === 0, blockers, sha: sha40.test(sha) ? sha : null };
}

export function phase11StatusMessage(result) {
  if (result.ready) return "Rawag Phase 11 release evidence accepted; existing payment and migration gates still apply.";
  return "Rawag Phase 11 release BLOCKED by " + result.blockers.length + " condition(s):\n" +
    result.blockers.map((reason) => "- " + reason).join("\n");
}

const invoked = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invoked) {
  const result = assessPhase11ProductionReadiness(process.env, { force: process.argv.includes("--check") });
  process.stdout.write(phase11StatusMessage(result) + "\n");
  if (result.production || process.argv.includes("--check")) {
    if (!result.ready) process.exitCode = 1;
  }
}
