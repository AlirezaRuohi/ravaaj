import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("an expired admin session does not mutate cookies during login page rendering", () => {
  const auth = read("lib/auth/admin-auth.ts");
  const start = auth.indexOf("async function resolveAdminSession(");
  const end = auth.indexOf("const getAdminSessionCached", start);
  assert.ok(start >= 0 && end > start);
  const resolver = auth.slice(start, end);
  assert.equal((resolver.match(/clearInvalidAdminSessionCookie\(store\)/g) ?? []).length, 4);
  assert.doesNotMatch(resolver, /store\.delete\(ADMIN_SESSION_COOKIE\)/);
  assert.match(resolver, /if \(!raw\) \{/);
  assert.match(resolver, /if \(absoluteExpired \|\| idleExpired\) \{/);
  assert.match(resolver, /if \(!admin \|\| admin\.status !== "active"\) \{/);
  assert.match(auth, /store\.delete\(ADMIN_SESSION_COOKIE\);\s*if \(!id\) return;/);
});

test("expired sessions can access the configured login entry without enabling legacy URLs", () => {
  const proxy = read("proxy.ts");
  const adminLayout = read("app/admin/layout.tsx");
  const entryPage = read("app/system/admin-entry/page.tsx");
  assert.match(adminLayout, /if \(!session\) \{\s*redirect\(adminLoginPath\(\)\)/);
  assert.match(entryPage, /if \(session\) redirect\(/);
  assert.match(entryPage, /return <AdminLoginForm \/>/);
  assert.match(proxy, /normalizedPath === loginPath && request\.method === "GET"/);
  assert.match(proxy, /new URL\(INTERNAL_ADMIN_LOGIN_PAGE, request\.url\)/);
  assert.match(proxy, /normalizedPath === LEGACY_ADMIN_LOGIN_PAGE \|\| normalizedPath === LEGACY_ADMIN_LOGIN_API/);
  assert.match(proxy, /return conceal\(\)/);
});
