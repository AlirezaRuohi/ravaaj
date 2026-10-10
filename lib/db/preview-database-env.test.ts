import assert from "node:assert/strict";
import test from "node:test";
import { configureSharedPreviewDatabase } from "./preview-database-env";

const sample = "postgresql://example.invalid/test";

test("opted-in services Preview reuses its existing configured database URL", () => {
  const env = {
    VERCEL_ENV: "preview",
    RAWAG_BETA_USE_SHARED_DATABASE: "true",
    POSTGRES_PRISMA_URL: sample,
  };
  assert.equal(configureSharedPreviewDatabase(env), true);
  assert.equal((env as typeof env & { DATABASE_URL?: string }).DATABASE_URL, sample);
});

test("Production is never aliased, even if accidentally opted in", () => {
  const env = { VERCEL_ENV: "production", RAWAG_BETA_USE_SHARED_DATABASE: "true", POSTGRES_PRISMA_URL: sample };
  assert.equal(configureSharedPreviewDatabase(env), false);
  assert.equal((env as typeof env & { DATABASE_URL?: string }).DATABASE_URL, undefined);
});

test("ordinary Preview branches without explicit opt-in are unchanged", () => {
  const env = { VERCEL_ENV: "preview", POSTGRES_PRISMA_URL: sample };
  assert.equal(configureSharedPreviewDatabase(env), false);
  assert.equal((env as typeof env & { DATABASE_URL?: string }).DATABASE_URL, undefined);
});

test("configured DATABASE_URL is never overwritten", () => {
  const env = {
    VERCEL_ENV: "preview",
    RAWAG_BETA_USE_SHARED_DATABASE: "true",
    POSTGRES_PRISMA_URL: sample,
    DATABASE_URL: "postgresql://another.invalid/test",
  };
  assert.equal(configureSharedPreviewDatabase(env), false);
  assert.equal(env.DATABASE_URL, "postgresql://another.invalid/test");
});

test("a missing connection string never creates a fake configuration", () => {
  const env = { VERCEL_ENV: "preview", RAWAG_BETA_USE_SHARED_DATABASE: "true" };
  assert.equal(configureSharedPreviewDatabase(env), false);
  assert.equal((env as typeof env & { DATABASE_URL?: string }).DATABASE_URL, undefined);
});
