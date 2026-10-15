import assert from "node:assert/strict";
import test from "node:test";
import { assessPhase11ProductionReadiness, PHASE11_PROOF_KEYS } from "../../scripts/phase11-release-gate.mjs";
import { readFileSync } from "node:fs";

const releaseSha = "a".repeat(40);
const successEnv = () => ({
  VERCEL_ENV: "production",
  VERCEL_GIT_COMMIT_REF: "master",
  VERCEL_GIT_COMMIT_SHA: releaseSha,
  RAWAG_PHASE11_APPROVED_RELEASE_SHA: releaseSha,
  RAWAG_PHASE11_GO_LIVE_APPROVED: "true",
  RAWAG_PHASE11_BACKUP_RESTORE_VERIFIED: "true",
  ...Object.fromEntries(PHASE11_PROOF_KEYS.map(([key]) => [key, releaseSha])),
});

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("phase 11 blocks Production by default, never auto-approves a Preview", () => {
  const result = assessPhase11ProductionReadiness({ VERCEL_ENV: "production" });
  assert.equal(result.ready, false);
  assert.ok(result.blockers.length >= PHASE11_PROOF_KEYS.length);
  const preview = assessPhase11ProductionReadiness({ VERCEL_ENV: "preview" });
  assert.equal(preview.checked, false);
  assert.equal(preview.ready, false);
  assert.equal(assessPhase11ProductionReadiness({ VERCEL_ENV: "preview" }, { force: true }).ready, false);
});

test("phase 11 only accepts independently approved exact master SHA and complete evidence", () => {
  const approved = successEnv();
  assert.deepEqual(assessPhase11ProductionReadiness(approved).blockers, []);
  assert.equal(assessPhase11ProductionReadiness(approved).ready, true);

  for (const property of ["VERCEL_GIT_COMMIT_REF", "VERCEL_GIT_COMMIT_SHA", "RAWAG_PHASE11_APPROVED_RELEASE_SHA", "RAWAG_PHASE11_GO_LIVE_APPROVED", "RAWAG_PHASE11_BACKUP_RESTORE_VERIFIED", ...PHASE11_PROOF_KEYS.map(([key]) => key)]) {
    const invalid = { ...approved };
    delete invalid[property];
    assert.equal(assessPhase11ProductionReadiness(invalid).ready, false, property + " absent must block");
  }
  assert.equal(assessPhase11ProductionReadiness({ ...approved, VERCEL_GIT_COMMIT_REF: "feat/unreviewed" }).ready, false);
  assert.equal(assessPhase11ProductionReadiness({ ...approved, RAWAG_PHASE11_APPROVED_RELEASE_SHA: "b".repeat(40) }).ready, false);
});

test("phase 11 disallows broad V2 payments and maintains existing independent finance gate", () => {
  const base = successEnv();
  assert.equal(assessPhase11ProductionReadiness({ ...base, RAWAG_PLUS_V2_SALES_ENABLED: "true" }).ready, false);
  assert.equal(assessPhase11ProductionReadiness({ ...base, RAWAG_PLUS_V2_SALES_ENABLED: "true",
    RAWAG_PLUS_V2_APPROVED_COHORT: "approved_pilot", RAWAG_PLUS_V2_ROLLOUT_PERCENT: "100" }).ready, false);
  assert.equal(assessPhase11ProductionReadiness({ ...base, RAWAG_PLUS_V2_SALES_ENABLED: "true",
    RAWAG_PLUS_V2_APPROVED_COHORT: "approved_pilot", RAWAG_PLUS_V2_ROLLOUT_PERCENT: "2" }).ready, true);

  const build = read("scripts/vercel-build.mjs");
  const gateIndex = build.indexOf('scripts/phase11-release-gate.mjs');
  const providerIndex = build.indexOf('scripts/plus-v2-production-gate.mjs');
  const migrationsIndex = build.indexOf('scripts/reconcile-production-migrations.mjs');
  assert.ok(gateIndex >= 0 && gateIndex < providerIndex && providerIndex < migrationsIndex);
  assert.match(build, /if \(isProductionDeployment\) \{/);
  assert.match(read("scripts/plus-v2-production-gate.mjs"), /RAWAG_PLUS_V2_PROVIDER_E2E_SHA/);
});

test("phase 11 release program is documented and never silently mutates Production on Preview", () => {
  const script = read("scripts/phase11-release-gate.mjs");
  const runbook = read("docs/ops/RAWAG_PHASE11_GO_LIVE.md");
  const packageJson = JSON.parse(read("package.json"));
  assert.match(script, /process\.exitCode = 1/);
  assert.doesNotMatch(script, /prisma\.|UPDATE\s|DELETE\sFROM|deploy --prod|vercel promote/i);
  assert.match(packageJson.scripts["release:phase11:check"], /phase11-release-gate.mjs --check/);
  assert.match(runbook, /Rollback/);
  assert.match(runbook, /NO-GO/);
  assert.match(runbook, /Phase 7/);
  assert.match(runbook, /Phase 10/);
});
