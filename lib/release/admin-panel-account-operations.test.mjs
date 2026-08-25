import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = process.cwd();
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), "utf8");

const mutateRoute = read("app/api/admin/admins/[id]/route.ts");
const createRoute = read("app/api/admin/admins/route.ts");
const client = read("app/admin/_components/AdminManagementClient.tsx");
const loginRoute = read("app/api/system/admin-session/route.ts");
const resetService = read("lib/auth/admin-password-reset.ts");
const adminApi = read("app/api/admin/[[...route]]/route.ts");

test("a panel account can be deleted without a linked user row", () => {
  // The only removal used to be PATCH `demoteToUser`, which needs `userId`; on a
  // database without that column every row reads back as standalone, so no admin
  // could be removed at all.
  assert.match(mutateRoute, /export async function DELETE/);
  assert.match(mutateRoute, /async function removeAdminAccount/);
  assert.match(mutateRoute, /revokeAllAdminSessions\(id, "admin_account_removed"\)/);
  assert.match(mutateRoute, /adminUser\.delete\(\{ where: \{ id \}, select: \{ id: true \} \}\)/);
  assert.match(mutateRoute, /actionType: "admin_deleted"/);
  assert.match(client, /method: "DELETE"/);
  assert.match(client, /حذف ادمین/);
});

test("admin deletion keeps the audit chain and the last super-admin intact", () => {
  // `actorAdminId` is hashed into every audit row, and the FK is already
  // ON DELETE SET NULL, so the application must never rewrite those rows.
  assert.doesNotMatch(mutateRoute, /adminAuditLog\.updateMany/);
  assert.match(mutateRoute, /before\.id === session\.adminId/);
  assert.match(mutateRoute, /role: "super_admin", status: "active"/);
  assert.match(mutateRoute, /حداقل یک سوپرادمین فعال باید باقی بماند/);
  assert.match(mutateRoute, /function isForeignKeyBlock/);
  assert.match(mutateRoute, /code === "P2003" \|\| code === "P2014" \|\| databaseCode === "23503"/);
  assert.match(mutateRoute, /isDatabaseSchemaDriftError\(error\)/);
});

test("the new-admin form asks for one identifier instead of listing every user", () => {
  assert.doesNotMatch(client, /api\/admin\/users\?pageSize/);
  assert.doesNotMatch(client, /users\.map\(/);
  assert.doesNotMatch(client, /type UserOption/);
  assert.match(client, /linkMode: "standalone" \| "existing"/);
  assert.match(client, /type="radio" name="admin-link-mode"/);
  assert.match(client, /حساب مستقل/);
  assert.match(client, /ارتقا از کاربر موجود/);
  assert.match(client, /شناسه کاربر/);
  assert.match(client, /draft\.linkMode === "existing" \? draft\.userId\.trim\(\) : ""/);
});

test("a typed identifier resolves to exactly one user before promotion", () => {
  assert.match(createRoute, /async function findUserByIdentifier/);
  assert.match(createRoute, /where: \{ id: identifier \}/);
  assert.match(createRoute, /where: \{ email: identifier\.toLowerCase\(\) \}/);
  assert.match(createRoute, /normalizeIranPhone\(identifier\)/);
  assert.match(createRoute, /where: \{ username: identifier \}/);
  assert.match(createRoute, /کاربری با این شناسه پیدا نشد/);
  assert.match(createRoute, /sourceUser\?\.adminAccount/);
  assert.match(createRoute, /const userId = sourceUser\?\.id \?\? null/);
});

test("the per-account MFA switch decides whether admin login sends a code", () => {
  // `ADMIN_REQUIRE_MFA` stays the fallback and the default for new accounts, but
  // ORing it over the flag kept mailing a code for an account the panel shows
  // as "خاموش".
  assert.match(loginRoute, /typeof admin\.mfaEnabled === "boolean"\s*\n?\s*\? admin\.mfaEnabled/);
  assert.match(loginRoute, /: process\.env\.ADMIN_REQUIRE_MFA === "true"/);
  assert.doesNotMatch(loginRoute, /admin\.mfaEnabled \|\| process\.env\.ADMIN_REQUIRE_MFA/);
  assert.match(loginRoute, /if \(requiresMfa\)/);
});

test("an admin password reset reports a pending migration instead of a 500", () => {
  assert.match(resetService, /export const PASSWORD_CREDENTIAL_SCHEMA_PENDING_MESSAGE/);
  assert.match(resetService, /status: 503 as const/);
  assert.match(resetService, /isDatabaseSchemaDriftError\(error\)/);
  // Joining the optional credential table makes the plain user lookup fail on a
  // database that has not created it yet.
  assert.doesNotMatch(resetService, /passwordCredential:\s*\{\s*select:/);
  assert.match(resetService, /tx\.userPasswordCredential\.findUnique/);
  assert.match(adminApi, /error_code: "USER_PASSWORD_SCHEMA_PENDING"/);
  assert.match(adminApi, /result\.status === 503 \? "USER_PASSWORD_SCHEMA_PENDING"/);
});
