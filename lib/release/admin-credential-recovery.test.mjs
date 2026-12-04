import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");

const recovery = read("../auth/admin-password-recovery.ts");
const adminAuth = read("../auth/admin-auth.ts");
const recoveryRoute = read("../../app/api/admin/auth/password-recovery/route.ts");
const sessionRoute = read("../../app/api/system/admin-session/route.ts");

test("every admin password write pins its projection to the id", () => {
  const updates = recovery.match(/prisma\.adminUser\.update\(\{[^;]*?\}\);/gs) ?? [];
  assert.ok(updates.length >= 2, "the writer and its drift backstop must both be present");
  for (const update of updates) {
    // An unqualified `update()` returns every model scalar, so Postgres rejects
    // the statement on a database that is missing `userId`/`mustChangePassword`
    // — after the single-use recovery code was already consumed.
    assert.match(update, /select: \{ id: true \}/, "an admin password update must never project unmigrated columns");
  }
});

test("the payload drops mustChangePassword before the database can reject it", () => {
  assert.match(recovery, /async function persistAdminPasswordHash\(\s*adminId: string,\s*passwordHash: string,/);
  assert.match(recovery, /const capabilities = await readAdminSchemaCapabilities\(\);/);
  assert.match(recovery, /capabilities\.firstLoginColumn \? \{ passwordHash, mustChangePassword: false \} : \{ passwordHash \}/);
  assert.match(recovery, /if \(!isMissingFirstLoginColumn\(error\)\) throw error;/);
  assert.match(recovery, /forgetAdminSchemaCapabilities\(\);/);
});

test("both admin password entry points share that writer", () => {
  const calls = recovery.match(/await persistAdminPasswordHash\(adminId, await bcrypt\.hash\(validation\.password, 12\)(?:, admin)?\)/g) ?? [];
  assert.equal(calls.length, 2, "changeCurrentAdminPassword and resetAdminPassword must both go through the helper");
  assert.match(recovery, /revokeAllAdminSessions\(adminId, "password_changed"\)/);
  assert.match(recovery, /revokeAllAdminSessions\(adminId, "password_recovered"\)/);
});

test("a rejected admin login names its cause in the log, not in the response", () => {
  for (const reason of ["account_not_found", "account_not_active", "password_mismatch"]) {
    assert.match(adminAuth, new RegExp(`reason: "${reason}"`), `verifyAdminCredentials must log ${reason}`);
  }
  assert.match(adminAuth, /function maskAdminEmail\(email: string\)/);
  assert.match(adminAuth, /email: maskAdminEmail\(normalizedEmail\)/);
  assert.doesNotMatch(adminAuth, /console\.(warn|error|log)\([^)]*\bpassword\b[^)]*\)/, "no log line may carry password material");
  assert.match(sessionRoute, /reason: admin \? "account_not_active_at_mfa" : "account_missing_at_mfa"/);
  // The client-facing replies stay deliberately vague.
  assert.match(sessionRoute, /\{ message: "ایمیل یا رمز عبور صحیح نیست\." \}, \{ status: 401 \}/);
});

test("login accepts the same NFKC form the policy stores", () => {
  assert.match(recovery, /const validation = validatePasswordPolicy\(rawPassword\);/);
  assert.match(adminAuth, /password === password\.normalize\("NFKC"\) \? \[password\] : \[password, password\.normalize\("NFKC"\)\]/);
  assert.match(adminAuth, /for \(const candidate of candidates\) \{\s*\n\s*if \(await bcrypt\.compare\(candidate, admin\.passwordHash\)\) return admin;/);
});

test("a burned recovery code never returns as an opaque 500", () => {
  assert.match(recoveryRoute, /let result: Awaited<ReturnType<typeof resetAdminPassword>>;/);
  assert.match(recoveryRoute, /result = await resetAdminPassword\(verification\.adminId, resetBody\.data\.password\);/);
  assert.match(recoveryRoute, /const drift = isDatabaseSchemaDriftError\(error\);/);
  assert.match(recoveryRoute, /status: drift \? 503 : 500/);
  assert.match(recoveryRoute, /کد بازیابی مصرف شد/);
});
