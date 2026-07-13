import assert from "node:assert/strict";
import test from "node:test";
import { cacheBustedMediaUrl, isDeploySafeMediaUrl, isLocalRuntimeUploadUrl, isTrustedPersistedMediaUrl, isVercelBlobUrl } from "./public-url";

test("production rejects runtime-local and browser-only media urls", () => {
  assert.equal(isDeploySafeMediaUrl("/uploads/media/2026/07/image/a.webp", true), false);
  assert.equal(isDeploySafeMediaUrl("blob:https://rawag.ir/id", true), false);
  assert.equal(isDeploySafeMediaUrl("http://localhost:3005/a.webp", true), false);
  assert.equal(isDeploySafeMediaUrl("http://192.168.1.4/a.webp", true), false);
});

test("production accepts bundled assets and public https media", () => {
  assert.equal(isDeploySafeMediaUrl("/images/products/a.webp", true), true);
  assert.equal(isDeploySafeMediaUrl("https://store.public.blob.vercel-storage.com/a.webp", true), true);
  assert.equal(isDeploySafeMediaUrl("https://cdn.example.com/a.webp", true), true);
});

test("local uploads are allowed only outside production", () => {
  assert.equal(isLocalRuntimeUploadUrl("/uploads/media/a.webp"), true);
  assert.equal(isDeploySafeMediaUrl("/uploads/media/a.webp", false), true);
  assert.equal(isVercelBlobUrl("https://store.public.blob.vercel-storage.com/a.webp"), true);
});

test("retry url keeps existing query parameters", () => {
  assert.equal(cacheBustedMediaUrl("https://cdn.example.com/a.webp", 10), "https://cdn.example.com/a.webp?ravaj_retry=10");
  assert.equal(cacheBustedMediaUrl("https://cdn.example.com/a.webp?x=1", 10), "https://cdn.example.com/a.webp?x=1&ravaj_retry=10");
});

test("persisted production media only accepts durable managed origins", () => {
  assert.equal(isTrustedPersistedMediaUrl("/images/products/a.webp", true), true);
  assert.equal(isTrustedPersistedMediaUrl("https://store.public.blob.vercel-storage.com/a.webp", true), true);
  assert.equal(isTrustedPersistedMediaUrl("https://rawag.ir/images/a.webp", true), true);
  assert.equal(isTrustedPersistedMediaUrl("https://temporary.example.com/signed/a.webp", true), false);
  assert.equal(isTrustedPersistedMediaUrl("https://temporary.example.com/signed/a.webp", false), true);
});
