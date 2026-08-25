import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

const panel = read("app/(dashboard)/me/_components/AccountDashboardPanel.tsx");
const route = read("app/api/me/security/password/route.ts");
const helper = read("lib/auth/user-password.ts");
const compat = read("lib/auth/user-password-compat.ts");
const forcedChange = read("app/api/auth/password-change/route.ts");

test("account settings expose password change and recovery to normal users", () => {
  // Both flows existed as standalone pages, but nothing in the dashboard linked
  // to them, so a signed-in user had no way to reach either one.
  assert.match(panel, /id="account-password-card"/);
  assert.match(panel, /title="رمز عبور"/);
  assert.match(panel, /actionLabel=\{passwordState\.hasPassword \? "تغییر رمز" : "تعیین رمز"\}/);
  assert.match(panel, /href="\/auth\/password\/forgot"/);
  assert.match(panel, /بازیابی رمز عبور با کد پیامکی یا ایمیل/);
  assert.match(panel, /function AccountPasswordModal/);
  assert.match(panel, /fetch\("\/api\/me\/security\/password"/);
  assert.match(panel, /validatePasswordPolicy\(passwordForm\.next\)/);
  // The card lives in the security tab, whose own summary now advertises it.
  assert.match(panel, /label: "امنیت و احراز", description: "رمز عبور، تسویه و دستگاه‌ها"/);
});

test("the settings password action proves ownership before replacing a password", () => {
  assert.match(route, /export async function GET\(\)/);
  assert.match(route, /export async function POST\(request: Request\)/);
  assert.match(route, /CURRENT_PASSWORD_REQUIRED/);
  assert.match(route, /verifyUserPasswordById\(userId, currentPassword\)/);
  assert.match(route, /authenticatedWriteRateLimit\("account-password"/);
  assert.match(helper, /export async function verifyUserPasswordById/);
  assert.match(helper, /bcrypt\.compare\(rawPassword\.normalize\("NFKC"\), credential\.passwordHash\)/);
  // The forced rotation page keeps its own contract: it never asks for a
  // current password, so it must not be reused for account settings.
  assert.doesNotMatch(forcedChange, /currentPassword/);
});

test("an OTP-only account sets its first password without losing its session", () => {
  assert.match(helper, /export async function initializeUserPassword/);
  assert.match(helper, /userPasswordCredential\.create\(\{ data: \{ userId, passwordHash, changedAt \} \}\)/);
  assert.match(helper, /isCredentialAlreadyPresent/);
  assert.match(helper, /revokeOtherUserSessions\(userId\)/);
  // `setUserPassword` still revokes every session for the admin-driven reset.
  assert.match(helper, /revokeUserSessions\(userId\)/);
  assert.match(route, /initializeUserPassword\(userId, password\)/);
});

test("a database without the credential table degrades instead of returning 500", () => {
  assert.match(compat, /export async function readUserPasswordCredentialState/);
  assert.match(compat, /schemaReady: false/);
  assert.match(route, /USER_PASSWORD_SCHEMA_PENDING/);
  assert.match(route, /status: 503/);
  assert.match(route, /isDatabaseSchemaDriftError\(error\)/);
  assert.match(panel, /payload\.schemaReady === false \? "unavailable" : "ready"/);
  assert.match(panel, /disabled=\{passwordState\.status === "unavailable"\}/);
});
