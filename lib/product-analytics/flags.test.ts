import assert from "node:assert/strict";
import test from "node:test";
import {
  productAnalyticsAdminEnabled,
  productAnalyticsIngestionEnabled,
} from "./flags";

test("product analytics flags fail closed by default in Vercel production", () => {
  const env = { VERCEL_ENV: "production" };
  assert.equal(productAnalyticsIngestionEnabled(env), false);
  assert.equal(productAnalyticsAdminEnabled(env), false);
});

test("preview is enabled unless an explicit flag disables it", () => {
  assert.equal(productAnalyticsIngestionEnabled({ VERCEL_ENV: "preview" }), true);
  assert.equal(productAnalyticsIngestionEnabled({
    VERCEL_ENV: "preview",
    PRODUCT_ANALYTICS_INGESTION_ENABLED: "false",
  }), false);
});

test("production can be enabled explicitly and independently", () => {
  assert.equal(productAnalyticsIngestionEnabled({
    VERCEL_ENV: "production",
    PRODUCT_ANALYTICS_INGESTION_ENABLED: "true",
  }), true);
  assert.equal(productAnalyticsAdminEnabled({
    VERCEL_ENV: "production",
    PRODUCT_ANALYTICS_ADMIN_ENABLED: "1",
  }), true);
});
