import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { RELEASE_EVIDENCE, assessPlusV2ReleaseEnvironment, verifyPlusV2VercelBuild } from "../../scripts/plus-v2-production-gate.mjs";

const read = (p) => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const sha = "0123456789abcdef0123456789abcdef01234567";

test("phase6 never changes Preview or local database", () => {
  assert.deepEqual(assessPlusV2ReleaseEnvironment({ VERCEL_ENV: "preview" }),
    { production: false, passed: true, blocking: [], commit: null });
  const source = read("scripts/plus-v2-production-gate.mjs");
  assert.match(source, /if \(!isProduction && !force\)/);
  assert.match(source, /outside production/);
});

test("phase6 blocks production without explicit reviewed evidence", () => {
  const result = assessPlusV2ReleaseEnvironment({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: sha });
  assert.equal(result.passed, false);
  assert.equal(result.blocking.length, RELEASE_EVIDENCE.length + 1);
  assert.ok(RELEASE_EVIDENCE.length >= 12);
  assert.equal(RELEASE_EVIDENCE.some(([key]) => key === "RAWAG_PLUS_V2_CI_PASSED_SHA"), false);
});

test("evidence is tied to the exact deployment SHA, not a branch or different commit", () => {
  const proof = Object.fromEntries(RELEASE_EVIDENCE.map(([key]) => [key, sha]));
  const result = assessPlusV2ReleaseEnvironment({
    VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: "ffffffffffffffffffffffffffffffffffffffff", ...proof,
  });
  assert.equal(result.passed, false);
  assert.ok(result.blocking.some(x => x.includes("STAGING_MIGRATION_SHA")));
  const pending = assessPlusV2ReleaseEnvironment({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: sha, ...proof });
  assert.equal(pending.passed, false);
  assert.ok(pending.blocking.some(x => x.includes("Vercel Preview evidence")));
  const valid = assessPlusV2ReleaseEnvironment({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: sha, ...proof },
    { verifiedVercelBuild: true });
  assert.equal(valid.passed, true);
});

test("pilot activation requires narrow cohort and never accepts global 100 percent rollout", () => {
  const proof = Object.fromEntries(RELEASE_EVIDENCE.map(([key]) => [key, sha]));
  const active = { VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: sha, ...proof,
    RAWAG_PLUS_V2_SALES_ENABLED: "true", RAWAG_PLUS_V2_ROLLOUT_PERCENT: "100" };
  const blocked = assessPlusV2ReleaseEnvironment(active, { verifiedVercelBuild: true });
  assert.equal(blocked.passed, false);
  assert.ok(blocked.blocking.some(x => x.includes("APPROVED_COHORT")));
  assert.ok(blocked.blocking.some(x => x.includes("ROLLOUT_PERCENT")));
  assert.ok(blocked.blocking.some(x => x.includes("independently reviewed")));
  const growthBlocked = assessPlusV2ReleaseEnvironment({ ...active,
    RAWAG_PLUS_V2_SALES_ENABLED: "false", RAWAG_PLUS_V2_GROWTH_ENABLED: "true" }, { verifiedVercelBuild: true });
  assert.equal(growthBlocked.passed, false);
  assert.ok(growthBlocked.blocking.some(x => x.includes("independently reviewed")));
});

test("phase6 is invoked BEFORE production migration, provider guard and reconciliation", () => {
  const build = read("scripts/vercel-build.mjs");
  const gate = build.indexOf('run(process.execPath, ["scripts/plus-v2-production-gate.mjs"])');
  const provider = build.indexOf('run(process.execPath, ["scripts/assert-production-database-provider.mjs"])');
  const reconcile = build.indexOf('run(process.execPath, ["scripts/reconcile-production-migrations.mjs"])');
  const migration = build.indexOf('run(executable("prisma"), ["migrate", "deploy"])');
  assert.ok(gate >= 0 && gate < provider && provider < reconcile && reconcile < migration);
  const script = read("scripts/plus-v2-production-gate.mjs");
  assert.doesNotMatch(script, /migrate deploy|prisma db push|db:reset|TRUNCATE|DROP TABLE/);
});

test("payment and add-on purchase paths remain fail-closed until independent E2E", () => {
  const addon = read("app/api/me/revenue/plus-v2/addons/route.ts");
  const sub = read("app/api/me/revenue/plus-v2/quote/route.ts");
  const logic = read("lib/revenue/plus-v2-addon-orders.ts");
  assert.ok(addon.includes('"PAYMENT_PROVIDER_NOT_READY"'));
  assert.ok(sub.includes('"PLUS_V2_CHECKOUT_DISABLED"'));
  assert.ok(logic.includes("PaymentPurpose.addon_purchase"));
  assert.ok(logic.includes("PaymentStatus.refunded"));
});

test("phase6 documentation records current blockers and stops unapproved rollout", () => {
  const audit = read("docs/rawag-plus-v2-phase6-readiness.md");
  assert.ok(audit.includes("Staging PostgreSQL"));
  assert.ok(audit.includes("GitHub CI"));
  assert.ok(audit.includes("Production"));
  assert.ok(audit.includes("Phase 5"));
  assert.ok(audit.includes("Production is unchanged"));
});

test("phase6 accepts trusted exact-commit READY Vercel Preview only", async () => {
  const env = {
    VERCEL_GIT_COMMIT_SHA: sha,
    VERCEL_ORG_ID: "team_abc123",
    VERCEL_PROJECT_ID: "prj_xyz123",
    RAWAG_PLUS_V2_VERCEL_PREVIEW_DEPLOYMENT_ID: "dpl_preview123",
    RAWAG_PLUS_V2_VERCEL_VERIFY_TOKEN: "test-secret",
  };
  const verifiedDeployment = {
    id: env.RAWAG_PLUS_V2_VERCEL_PREVIEW_DEPLOYMENT_ID,
    state: "READY", target: null, source: "git",
    project: { id: env.VERCEL_PROJECT_ID },
    meta: { githubCommitSha: sha, githubRepo: "rawag", githubOrg: "AlirezaRuohi" },
  };
  const client = (body, status = 200) => async (url, options) => {
    assert.equal(url, "https://api.vercel.com/v13/deployments/dpl_preview123?teamId=team_abc123");
    assert.equal(options.headers.Authorization, "Bearer test-secret");
    return { ok: status === 200, json: async () => body };
  };
  assert.equal((await verifyPlusV2VercelBuild(env, { fetchImpl: client(verifiedDeployment) })).verified, true);
  for (const different of [
    { ...verifiedDeployment, meta: { ...verifiedDeployment.meta, githubCommitSha: "f".repeat(40) } },
    { ...verifiedDeployment, target: "production" },
    { ...verifiedDeployment, target: "staging" },
    { ...verifiedDeployment, source: "cli" },
    { ...verifiedDeployment, state: "ERROR" },
    { ...verifiedDeployment, state: "ERROR", readyState: "READY" },
    { ...verifiedDeployment, state: "READY", readyState: "ERROR" },
    { ...verifiedDeployment, state: undefined },
    { ...verifiedDeployment, meta: { ...verifiedDeployment.meta, githubOrg: "AnotherOrg" } },
    { ...verifiedDeployment, project: { id: "prj_another" } },
    { ...verifiedDeployment, meta: { ...verifiedDeployment.meta, githubRepo: "another" } },
  ]) {
    assert.equal((await verifyPlusV2VercelBuild(env, { fetchImpl: client(different) })).verified, false);
  }
  assert.equal((await verifyPlusV2VercelBuild({ ...env, RAWAG_PLUS_V2_VERCEL_VERIFY_TOKEN: "" },
    { fetchImpl: client(verifiedDeployment) })).verified, false);
  assert.equal((await verifyPlusV2VercelBuild(env, { fetchImpl: client({}, 403) })).verified, false);
  assert.equal((await verifyPlusV2VercelBuild(env, { fetchImpl: async () => { throw Error("network unavailable"); } })).verified, false);
});

test("phase6 production build checks trusted Vercel API before database changes", () => {
  const gate = read("scripts/plus-v2-production-gate.mjs");
  assert.ok(gate.includes("verifyPlusV2VercelBuild(process.env)"));
  assert.ok(gate.includes("https://api.vercel.com/v13/deployments/"));
  assert.ok(gate.includes('deployment.target === null || deployment.target === "preview"'));
  assert.ok(gate.includes('deployment.source !== "git"'));
  assert.ok(!gate.includes('["RAWAG_PLUS_V2_CI_PASSED_SHA"'));
});
