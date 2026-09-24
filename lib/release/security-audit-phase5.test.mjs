import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const proxy = read("proxy.ts");
const nextConfig = read("next.config.ts");
const smoke = read("scripts/postdeploy-smoke.mjs");

test("navigation pages reject mutation methods while preserving HEAD semantics", () => {
  assert.match(proxy, /request\.method !== "GET" && request\.method !== "HEAD"/);
  assert.match(proxy, /methodNotAllowed\(\["GET", "HEAD"\]\)/);
  assert.match(proxy, /status: 405/);
  assert.match(proxy, /Allow: allowed\.join/);
  assert.match(proxy, /request\.method === "GET" \|\| request\.method === "HEAD"/);
  assert.match(proxy, /methodNotAllowed\(\["GET", "HEAD", "POST"\]\)/);
});

test("selected API POST routes remain outside the page-method guard", () => {
  assert.match(proxy, /SENSITIVE_AUTH_BURST_LIMITS/);
  assert.match(proxy, /const isPageRequest = !normalizedPath\.startsWith\("\/api\/"\)/);
});

test("admin concealment is evaluated before the generic page-method guard", () => {
  const adminGate = proxy.indexOf('if (normalizedPath === "/admin" || normalizedPath.startsWith("/admin/"))');
  const pageGuard = proxy.indexOf("const isPageRequest = !normalizedPath.startsWith");
  assert.ok(adminGate >= 0);
  assert.ok(pageGuard > adminGate);
  assert.match(proxy.slice(adminGate, pageGuard), /request\.cookies\.has\(ADMIN_COOKIE\)/);
  assert.match(proxy.slice(adminGate, pageGuard), /methodNotAllowed\(\["GET", "HEAD"\]\)/);
});

test("deployed smoke retests the report HTTP-method scenario", () => {
  assert.match(smoke, /path: "\/me"[\s\S]*method: "OPTIONS"[\s\S]*statuses: \[405\]/);
  assert.match(smoke, /path: "\/me"[\s\S]*method: "POST"[\s\S]*statuses: \[405\]/);
  assert.match(smoke, /path: "\/products"[\s\S]*method: "PUT"[\s\S]*statuses: \[405\]/);
  assert.match(smoke, /path: "\/admin"[\s\S]*statuses: \[404\]/);
  assert.match(smoke, /else if \(check\.kind === "html"\)/);
  assert.match(smoke, /else if \(check\.kind !== "none"\)/);
  assert.match(smoke, /path: "\/"[\s\S]*method: "HEAD"[\s\S]*statuses: \[200\]/);
  assert.match(smoke, /requiredHeaders/);
  assert.match(smoke, /absentHeaders/);
});

test("application-owned framework disclosure remains minimized", () => {
  assert.match(nextConfig, /poweredByHeader:\s*false/);
  assert.doesNotMatch(nextConfig, /X-Powered-By/);
  assert.match(nextConfig, /X-Content-Type-Options/);
  assert.match(nextConfig, /Strict-Transport-Security/);

  // Vercel edge headers such as Server/X-Vercel-Id are platform-managed and
  // intentionally not spoofed or rewritten by application code.
  assert.doesNotMatch(proxy, /headers\.set\(["']Server["']/);
});
