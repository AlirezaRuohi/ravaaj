import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pilotDatabaseIdentity, pilotEnvironmentAllowed, validatePilotGrant,
  PILOT_SOURCE, PILOT_MAX_DAYS, PlusV2PilotError } from "./plus-v2-pilot";

const candidate = {
  userId: "usr_test_12345", planKey: "discover", workspaceId: null, days: 3,
  reason: "تست کنترل کیفیت رواج",
};
const validEnv = {
  RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED: "true",
  VERCEL_ENV: "preview", NODE_ENV: "production",
  DATABASE_URL: "postgresql://testing:secret@staging.example.com:5432/rawag_stage",
  DIRECT_URL: "postgresql://testing:secret@staging.example.com:5432/rawag_stage",
  RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY: "staging.example.com/rawag_stage",
  RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY: "production.example.com/rawag",
};

test("seven day maximum, valid scoped plans and mandatory grant justification", () => {
  assert.equal(PILOT_SOURCE, "internal_preview");
  assert.equal(PILOT_MAX_DAYS, 7);
  assert.deepEqual(validatePilotGrant(candidate), candidate);
  assert.equal(validatePilotGrant({ ...candidate, planKey: "growth", workspaceId: "ws_test_12345" }).planKey, "growth");
  assert.equal(validatePilotGrant({ ...candidate, planKey: "peak", workspaceId: "ws_test_12345" }).planKey, "peak");
  const denied = [
    { ...candidate, days: 8 }, { ...candidate, days: 0 },
    { ...candidate, days: 2.5 }, { ...candidate, reason: "short" },
    { ...candidate, planKey: "free" }, { ...candidate, planKey: "pro" },
    { ...candidate, planKey: "growth" }, { ...candidate, planKey: "peak" },
    { ...candidate, workspaceId: "ws_test_12345" }, { ...candidate, userId: "no" },
  ];
  for (const item of denied) {
    assert.throws(() => validatePilotGrant(item), (e: unknown) => e instanceof PlusV2PilotError);
  }
});

test("preview is not sufficient: staging DB identity must be explicitly distinct", () => {
  assert.equal(pilotEnvironmentAllowed(validEnv), true);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, VERCEL_ENV: "production" }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, RAWAG_PLUS_V2_PILOT_GRANTS_ENABLED: "false" }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY:
    validEnv.RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, DATABASE_URL:
    "postgresql://testing:secret@production.example.com/rawag" }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, DIRECT_URL:
    "postgresql://testing:secret@production.example.com/rawag" }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, DATABASE_URL: undefined }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, RAWAG_PLUS_V2_PRODUCTION_DB_IDENTITY: undefined }), false);
  assert.equal(pilotEnvironmentAllowed({ ...validEnv, RAWAG_PLUS_V2_PILOT_STAGING_DB_IDENTITY: undefined }), false);
});

test("DB identity validation excludes credentials and allows only PostgreSQL URLs", () => {
  assert.equal(pilotDatabaseIdentity(validEnv.DATABASE_URL), "staging.example.com/rawag_stage");
  assert.equal(pilotDatabaseIdentity("https://staging.example.com/rawag_stage"), null);
  assert.equal(pilotDatabaseIdentity("postgres://user:pass@host.example/testdb"), "host.example/testdb");
  assert.equal(pilotDatabaseIdentity("postgresql://host.example/"), null);
  assert.equal(pilotDatabaseIdentity(undefined), null);
});

test("no mock successful payment and no Production access paths in pilot API", () => {
  const api = readFileSync(new URL("../../app/api/admin/plus-v2/pilot/route.ts", import.meta.url), "utf8");
  const ui = readFileSync(new URL("../../app/admin/plus-v2/pilot/PilotAdminClient.tsx", import.meta.url), "utf8");
  const service = readFileSync(new URL("./plus-v2-pilot.ts", import.meta.url), "utf8");
  assert.ok(api.includes("getAdminSession"));
  assert.ok(api.includes("isSameOriginMutation"));
  assert.ok(api.includes("consumeRateLimit"));
  assert.ok(api.includes('"super_admin"'));
  assert.ok(api.includes("pilotEnvironmentAllowed"));
  assert.ok(service.includes('sourcePaymentId: null'));
  assert.ok(service.includes('status: SubscriptionStatus.trialing'));
  assert.ok(service.includes("checkPlusV2Activation"));
  assert.ok(service.includes("LEGACY_PRO_OVERLAP"));
  assert.ok(service.includes("appendAdminAudit"));
  assert.ok(service.includes("internal_preview_revoked"));
  assert.ok(ui.includes("بدون دریافت وجه"));
  assert.ok(!api.includes("PaymentStatus.success"));
  assert.ok(!service.includes("payment.create"));
  assert.ok(!service.includes("amount: 0"));
});

test("regular purchase stays unavailable without payment provider", () => {
  const quote = readFileSync(new URL("../../app/api/me/revenue/plus-v2/quote/route.ts", import.meta.url), "utf8");
  const addon = readFileSync(new URL("../../app/api/me/revenue/plus-v2/addons/route.ts", import.meta.url), "utf8");
  assert.ok(quote.includes("PLUS_V2_CHECKOUT_DISABLED"));
  assert.ok(addon.includes("PAYMENT_PROVIDER_NOT_READY"));
});
