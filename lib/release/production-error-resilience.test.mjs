import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(`../../${relative}`, import.meta.url), "utf8");

test("Redis quota failures become controlled 503 auth responses", () => {
  const helper = read("lib/redis-errors.ts");
  const password = read("app/api/auth/password-login/route.ts");
  const otp = read("app/api/auth/request-otp/route.ts");
  const admin = read("app/api/system/admin-session/route.ts");

  assert.match(helper, /max requests limit exceeded/i);
  assert.match(helper, /status: 503/);
  assert.match(helper, /Retry-After/);
  assert.match(password, /isRedisDependencyError/);
  assert.match(otp, /OTP_STATE_STORE_UNAVAILABLE/);
  assert.match(admin, /ADMIN_AUTH_STATE_STORE_UNAVAILABLE/);
});

test("logout clears browser credentials even if Redis cleanup fails", () => {
  const user = read("lib/auth/session.ts");
  const admin = read("lib/auth/admin-auth.ts");

  const userLogout = user.slice(user.indexOf("export async function destroySession"));
  assert.ok(userLogout.indexOf("store.delete(USER_SESSION_COOKIE)") < userLogout.indexOf("await redis.get(key(id))"));
  const adminLogout = admin.slice(admin.indexOf("export async function adminLogout"));
  assert.ok(adminLogout.indexOf("store.delete(ADMIN_SESSION_COOKIE)") < adminLogout.indexOf("await redis.get(key(id))"));
  assert.match(adminLogout, /Promise\.allSettled/);
});

test("optional promotions degrade safely during schema rollout", () => {
  const route = read("app/api/promotions/active/route.ts");
  assert.match(route, /isDatabaseSchemaDriftError/);
  assert.match(route, /DATABASE_MIGRATION_REQUIRED/);
  assert.match(route, /items: \[\]/);
});

test("admin session reads no longer refresh two redundant Redis index commands", () => {
  const admin = read("lib/auth/admin-auth.ts");
  const sessionRead = admin.slice(
    admin.indexOf("async function resolveAdminSession"),
    admin.indexOf("export async function listAdminSessions"),
  );
  assert.match(sessionRead, /remainingSeconds/);
  assert.doesNotMatch(sessionRead, /redis\.sadd\(adminSessionsIndexKey/);
  assert.doesNotMatch(sessionRead, /redis\.expire\(adminSessionsIndexKey/);
  assert.match(admin, /getAdminSessionCached = cache/);
});


test("404 and 500 CTA hover is subtle, stable, and has no expanding circle", () => {
  const notFound = read("app/not-found.tsx");
  const error = read("app/error.tsx");

  assert.match(notFound, /href="\/"[\s\S]*className="primary-cta group inline-flex/);
  for (const page of [notFound, error]) {
    assert.match(page, /\.primary-cta:hover/);
    assert.match(page, /\.secondary-cta:hover/);
    assert.doesNotMatch(page, /primary-fill|secondary-fill|primary-pulse|secondary-pulse|primary-shine|secondary-shine/);
    assert.doesNotMatch(page, /transform: translateY\(-6px\) scale\(1\.025\)/);
  }
  assert.match(notFound, /cta-label">برگشت به خانه/);
  assert.doesNotMatch(notFound, /ravaj-back-link ravaj-back-link--wide/);
});
