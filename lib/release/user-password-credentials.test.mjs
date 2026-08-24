import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("user passwords live in a separate credential table for rollout safety", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20260820021500_user_password_credentials/migration.sql");
  assert.match(schema, /model UserPasswordCredential/);
  assert.match(schema, /@@map\("user_password_credentials"\)/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS "user_password_credentials"/);
  assert.doesNotMatch(schema.match(/model User \{[\s\S]*?@@map\("users"\)/)?.[0] ?? "", /passwordHash\s+String/);
});

test("missing optional password credentials do not break OTP session hydration", () => {
  const compat = read("lib/auth/user-password-compat.ts");
  const session = read("lib/auth/session.ts");
  const otp = read("app/api/auth/verify-otp/route.ts");

  assert.match(compat, /isDatabaseSchemaDriftError/);
  assert.match(compat, /return null/);
  assert.match(session, /findUserPasswordCredential\(userId\)/);
  assert.match(otp, /findUserPasswordCredential\(user\.id\)/);
  assert.doesNotMatch(session, /passwordCredential:\s*\{\s*select:/);
  assert.doesNotMatch(otp, /prisma\.userPasswordCredential\.findUnique/);
});

test("admin password reset is permission checked audited and revokes sessions", () => {
  const route = read("app/api/admin/[[...route]]/route.ts");
  const password = read("lib/auth/user-password.ts");
  assert.match(route, /parts\[2\] === "password"/);
  assert.match(route, /!isSuperAdmin\(session\) && !hasPermission\(session, "users\.credentials_reset"\)/);
  assert.match(route, /actionType: "user_password_reset"/);
  assert.doesNotMatch(route, /after:\s*\{[^}]*passwordHash/s);
  assert.match(password, /bcrypt\.hash/);
  assert.match(password, /revokeUserSessions\(userId\)/);
});

test("password login is optional alongside OTP and never creates a user", () => {
  const route = read("app/api/auth/password-login/route.ts");
  const helper = read("lib/auth/user-password.ts");
  const modal = read("components/auth/AuthModal.tsx");
  assert.match(route, /authenticateUserPassword/);
  assert.match(route, /createSession\(result\.user\.id/);
  assert.match(helper, /findUserPasswordCredential/);
  assert.doesNotMatch(helper, /user\.create/);
  assert.match(modal, /setStep\("password"\)/);
  assert.match(modal, /fetch\("\/api\/auth\/password-login"/);
});

test("users can recover or create a password through a rate-limited OTP flow", () => {
  const route = read("app/api/auth/password-recovery/route.ts");
  const recovery = read("lib/auth/user-password-recovery.ts");
  const modal = read("components/auth/AuthModal.tsx");
  const page = read("app/auth/password/forgot/PasswordRecoveryClient.tsx");
  assert.match(route, /user-password-recovery-ip/);
  assert.match(route, /verifyUserPasswordRecovery/);
  assert.match(route, /validateUserPassword/);
  assert.match(recovery, /user_password_recovery:/);
  assert.match(recovery, /MAX_ATTEMPTS = 5/);
  assert.match(recovery, /passwordResetRequest\.create/);
  assert.match(recovery, /userPasswordCredential\.upsert/);
  assert.match(recovery, /revokeUserSessions\(userId\)/);
  assert.match(modal, /\/auth\/password\/forgot/);
  assert.match(page, /action: "request"/);
  assert.match(page, /action: "reset"/);
});

test("admin user detail makes password reset prominent for super admin", () => {
  const client = read("app/admin/_components/UserDetailClient.tsx");
  const permissions = read("app/api/admin/_mock/ravaj-template-db.ts");
  assert.match(client, /roleKey === "super_admin"/);
  assert.match(client, /تغییر رمز عبور/);
  assert.match(client, /id="user-password-card"/);
  assert.match(client, /امنیت حساب و رمز عبور/);
  assert.match(client, /ثبت رمز جدید و بستن نشست‌ها/);
  assert.match(permissions, /users\.credentials_reset/);
});
