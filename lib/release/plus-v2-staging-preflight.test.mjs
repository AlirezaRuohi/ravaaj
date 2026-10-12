import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { assessStagingPreflight, getPostgresIdentity } from "../../scripts/plus-v2-staging-preflight.mjs";

const staging = {
  VERCEL_ENV: "preview",
  RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED: "true",
  DATABASE_URL: "postgresql://test:something@stage.example.org:5432/rawag_stage?schema=public",
  DIRECT_URL: "postgresql://test:something@stage.example.org:5432/rawag_stage?schema=public",
  RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY: "stage.example.org/rawag_stage",
  RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY: "prod.example.org/rawag_live",
};

test("Staging preflight accepts a separately identified PostgreSQL DB", () => {
  const result = assessStagingPreflight(staging);
  assert.equal(result.safe, true);
  assert.deepEqual(result.issues, []);
});

test("Staging preflight never mistakes Production for Preview", () => {
  assert.equal(assessStagingPreflight({ ...staging, VERCEL_ENV: "production" }).safe, false);
  assert.equal(assessStagingPreflight({ ...staging, DATABASE_URL:
    "postgresql://test:pwd@prod.example.org/rawag_live" }).safe, false);
  assert.equal(assessStagingPreflight({ ...staging, DIRECT_URL:
    "postgresql://test:pwd@prod.example.org/rawag_live" }).safe, false);
  assert.equal(assessStagingPreflight({ ...staging, RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY:
    staging.RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY }).safe, false);
  assert.equal(assessStagingPreflight({ ...staging, RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY: "" }).safe, false);
  assert.equal(assessStagingPreflight({ ...staging, RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED: "false" }).safe, false);
});

test("DB identity strips credentials and rejects unsupported URLs", () => {
  assert.equal(getPostgresIdentity(staging.DATABASE_URL), "stage.example.org/rawag_stage");
  assert.equal(getPostgresIdentity("https://stage.example.org/rawag_stage"), null);
  assert.equal(getPostgresIdentity("postgresql://stage.example.org"), null);
  assert.equal(getPostgresIdentity(undefined), null);
});

test("staging script is read-only and does not execute migrations or SQL mutations", () => {
  const script = readFileSync(new URL("../../scripts/plus-v2-staging-preflight.mjs", import.meta.url), "utf8");
  assert.match(script, /\["prisma", "migrate", "status"\]/);
  assert.doesNotMatch(script, /\["prisma", "migrate", "deploy"\]/);
  assert.doesNotMatch(script, /prisma migrate reset|db push|TRUNCATE|DROP TABLE/);
});

test("paid checkout remains provider-disabled even when preview trials are available", () => {
  const plan = readFileSync(new URL("../../app/api/me/revenue/plus-v2/quote/route.ts", import.meta.url), "utf8");
  const addon = readFileSync(new URL("../../app/api/me/revenue/plus-v2/addons/route.ts", import.meta.url), "utf8");
  assert.match(plan, /PLUS_V2_CHECKOUT_DISABLED/);
  assert.match(addon, /PAYMENT_PROVIDER_NOT_READY/);
});
