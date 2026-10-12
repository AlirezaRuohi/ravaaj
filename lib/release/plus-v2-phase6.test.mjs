import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { RELEASE_EVIDENCE, assessPlusV2ReleaseEnvironment } from "../../scripts/plus-v2-production-gate.mjs";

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
  assert.equal(result.blocking.length, RELEASE_EVIDENCE.length);
  assert.ok(RELEASE_EVIDENCE.length >= 12);
});

test("evidence is tied to the exact deployment SHA, not a branch or different commit", () => {
  const proof = Object.fromEntries(RELEASE_EVIDENCE.map(([key]) => [key, sha]));
  const result = assessPlusV2ReleaseEnvironment({
    VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: "ffffffffffffffffffffffffffffffffffffffff", ...proof,
  });
  assert.equal(result.passed, false);
  assert.ok(result.blocking.some(x => x.includes("STAGING_MIGRATION_SHA")));
  const valid = assessPlusV2ReleaseEnvironment({ VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: sha, ...proof });
  assert.equal(valid.passed, true);
});

test("pilot activation requires narrow cohort and never accepts global 100 percent rollout", () => {
  const proof = Object.fromEntries(RELEASE_EVIDENCE.map(([key]) => [key, sha]));
  const active = { VERCEL_ENV: "production", VERCEL_GIT_COMMIT_SHA: sha, ...proof,
    RAWAG_PLUS_V2_SALES_ENABLED: "true", RAWAG_PLUS_V2_ROLLOUT_PERCENT: "100" };
  const blocked = assessPlusV2ReleaseEnvironment(active);
  assert.equal(blocked.passed, false);
  assert.ok(blocked.blocking.some(x => x.includes("APPROVED_COHORT")));
  assert.ok(blocked.blocking.some(x => x.includes("ROLLOUT_PERCENT")));
  assert.ok(blocked.blocking.some(x => x.includes("independently reviewed")));
  const growthBlocked = assessPlusV2ReleaseEnvironment({ ...active,
    RAWAG_PLUS_V2_SALES_ENABLED: "false", RAWAG_PLUS_V2_GROWTH_ENABLED: "true" });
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
