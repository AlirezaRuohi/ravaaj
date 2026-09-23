import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

const makerData = read("lib/public-profiles/makers.ts");
const userSession = read("lib/auth/session.ts");
const adminSession = read("lib/auth/admin-auth.ts");
const sessionPolicy = read("lib/auth/session-policy.ts");
const sessionIsolation = read("lib/auth/session-isolation.ts");
const adminAccountRoute = read("app/api/admin/admins/[id]/route.ts");
const adminStore = read("lib/admin/store.ts");
const userPassword = read("lib/auth/user-password.ts");
const forcedPasswordChange = read("app/api/auth/password-change/route.ts");
const accountPassword = read("app/api/me/security/password/route.ts");

test("raw maker queries use the Prisma-mapped needs table", () => {
  assert.doesNotMatch(makerData, /FROM "Need"/);
  assert.match(makerData, /FROM "needs"/);
});

test("user and admin sessions have explicit absolute and idle expiry", () => {
  assert.match(sessionPolicy, /USER_SESSION_ABSOLUTE_SECONDS = 30 \* DAY/);
  assert.match(sessionPolicy, /ADMIN_SESSION_ABSOLUTE_SECONDS = 7 \* DAY/);
  assert.match(sessionPolicy, /USER_SESSION_IDLE_SECONDS/);
  assert.match(sessionPolicy, /ADMIN_SESSION_IDLE_SECONDS/);

  assert.match(userSession, /now - lastSeenAt > USER_SESSION_IDLE_SECONDS \* 1000/);
  assert.match(userSession, /now >= expiresAt \|\| idleExpired/);
  assert.match(adminSession, /now - lastSeenAt > ADMIN_SESSION_IDLE_SECONDS \* 1000/);
  assert.match(adminSession, /absoluteExpired \|\| idleExpired/);
});

test("user and admin credentials cannot coexist in one browser context", () => {
  assert.match(userSession, /clearConflictingAdminSession\(\)/);
  assert.match(adminSession, /clearConflictingUserSession\(\)/);
  assert.match(sessionIsolation, /store\.delete\(ADMIN_SESSION_COOKIE\)/);
  assert.match(sessionIsolation, /store\.delete\(USER_SESSION_COOKIE\)/);
  assert.match(sessionIsolation, /adm_sess:/);
  assert.match(sessionIsolation, /sess:/);
});

test("security-sensitive admin and user identity changes revoke active sessions", () => {
  assert.match(adminAccountRoute, /securityContextChanged/);
  assert.match(adminAccountRoute, /revokeAllAdminSessions/);
  assert.match(adminAccountRoute, /password_changed_by_admin/);
  assert.match(adminStore, /authenticationContextChanged/);
  assert.match(adminStore, /revokeUserSessions\(recordId\)/);
});

test("password replacement closes every user session and requires reauthentication", () => {
  const changeStart = userPassword.indexOf("export async function changeUserPassword");
  const authStart = userPassword.indexOf("export async function authenticateUserPassword");
  assert.ok(changeStart >= 0 && authStart > changeStart);
  const changeSource = userPassword.slice(changeStart, authStart);
  assert.match(changeSource, /revokeUserSessions\(userId\)/);
  assert.doesNotMatch(changeSource, /revokeOtherUserSessions\(userId\)/);

  assert.match(forcedPasswordChange, /await destroySession\(\)/);
  assert.match(forcedPasswordChange, /redirectTo: "\/auth"/);
  assert.match(accountPassword, /await destroySession\(\)/);
  assert.match(accountPassword, /redirectTo: "\/auth"/);
});
