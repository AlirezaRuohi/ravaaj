import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { assessStagingReadiness, validateStagingTarget, REQUIRED_V2_TABLES, REQUIRED_PLAN_TERMS } from "../../scripts/plus-v2-staging-readiness.mjs";

const repo = p => readFileSync(new URL("../../" + p, import.meta.url), "utf8");
const codes = [
  "ad-free", "prelaunch-chat", "partner-offers", "product-selection-guide", "personal-alerts",
  "priority-support", "content-boost", "feedback-forms-reactions", "advanced-conversation-management",
  "advanced-analytics-report", "special-badges-themes", "linkedin-introduction",
  "article-with-link", "followers-campaign", "message-credit", "extra-member",
  "extra-media-space", "launch-growth-review-session",
];

const complete = () => ({
  tables: [...REQUIRED_V2_TABLES, "_prisma_migrations"],
  expectedAddonCodes: codes,
  migrationCount: 88,
  pendingMigrations: 0,
  approvedPlanTerms: [...REQUIRED_PLAN_TERMS],
  approvedAddonCodes: [...codes],
  invalidPlanPrices: 0,
  invalidAddonPrices: 0,
  paidWithoutVerifiedPayment: 0,
});

test("phase 6 staging identity rejects production, non-test and missing database URLs", () => {
  const env = { VERCEL_ENV: "preview", DATABASE_URL: "postgresql://readonly:password@staging.db.neon.tech/rawag_v2_test?sslmode=require" };
  assert.deepEqual(validateStagingTarget(env), { passed: true, database: "rawag_v2_test" });
  assert.equal(validateStagingTarget({ ...env, VERCEL_ENV: "production" }).passed, false);
  assert.equal(validateStagingTarget({ ...env, DATABASE_URL: "postgresql://example:pass@staging.example.com/rawag" }).passed, false);
  assert.equal(validateStagingTarget({ ...env, DATABASE_URL: "postgresql://example:pass@prod.example.com/rawag_test" }).passed, false);
  assert.equal(validateStagingTarget({ ...env, DATABASE_URL: "" }).passed, false);
});

test("phase 6 requires all plan terms and all 18 independently approved add-on codes", () => {
  assert.equal(REQUIRED_PLAN_TERMS.length, 12);
  assert.equal(codes.length, 18);
  assert.equal(assessStagingReadiness(complete()).ready, true);
  const missingPlan = { ...complete(), approvedPlanTerms: REQUIRED_PLAN_TERMS.filter(x => x !== "peak:12") };
  assert.ok(assessStagingReadiness(missingPlan).blockers.includes("no approved active IRT plan price: peak:12"));
  const missingAddon = { ...complete(), approvedAddonCodes: codes.filter(x => x !== "ad-free") };
  assert.ok(assessStagingReadiness(missingAddon).blockers.includes("no approved active IRT add-on offer: ad-free"));
});

test("phase 6 blocks missing migration lineage and any unverified active order", () => {
  const noLedger = { ...complete(), tables: [...REQUIRED_V2_TABLES], migrationCount: 0 };
  assert.ok(assessStagingReadiness(noLedger).blockers.some(x => x.includes("_prisma_migrations")));
  assert.equal(assessStagingReadiness({ ...complete(), pendingMigrations: 1 }).ready, false);
  const missingHistory = { ...complete(), expectedMigrationNames: ["20261015120000_test"], appliedMigrationNames: [] };
  assert.ok(assessStagingReadiness(missingHistory).blockers.some(x => x.includes("not applied in staging")));
  assert.equal(assessStagingReadiness({ ...complete(), paidWithoutVerifiedPayment: 1 }).ready, false);
  assert.equal(assessStagingReadiness({ ...complete(), invalidAddonPrices: 1 }).ready, false);
});

test("phase 6 staging script only queries read-only catalog and enforces identity", () => {
  const source = repo("scripts/plus-v2-staging-readiness.mjs");
  assert.match(source, /SELECT current_database\(\) AS name/);
  assert.match(source, /information_schema.tables/);
  assert.match(source, /validateStagingTarget\(process.env\)/);
  assert.match(source, /\$disconnect\(\)/);
  assert.doesNotMatch(source, /\b(?:INSERT|UPDATE|DELETE|TRUNCATE|DROP|ALTER|CREATE\s+TABLE|migrate deploy|migrate reset)\b/i);
  const packageJson = JSON.parse(repo("package.json"));
  assert.equal(packageJson.scripts["release:plus-v2:staging-audit"], "node --import tsx scripts/plus-v2-staging-readiness.mjs");
});
