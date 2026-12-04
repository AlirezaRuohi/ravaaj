import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");

test("first-login administrator is taken directly to the security tab and cannot browse sidebar routes yet", () => {
  const account = read("app/admin/_components/AdminAccountClient.tsx");
  const layout = read("app/admin/layout.tsx");
  assert.match(account, /useState<AccountSection>\(admin\.mustChangePassword \? "security" : "profile"\)/);
  assert.match(account, /accountTabs\.filter\(\(tab\) => !admin\.mustChangePassword \|\| tab\.id === "security"\)/);
  assert.match(layout, /session\.mustChangePassword \? \[\] : allowedAdminSlugs\(session\)/);
  assert.match(layout, /if \(session\.mustChangePassword\) \{\s*redirect\("\/admin\/account\?firstLogin=1"\)/);
});

test("successfully changing initial password explains and triggers new admin login after sessions are revoked", () => {
  const account = read("app/admin/_components/AdminAccountClient.tsx");
  const api = read("app/api/admin/auth/password-change/route.ts");
  const recovery = read("lib/auth/admin-password-recovery.ts");
  assert.match(account, /window\.location\.replace\("\/admin"\)/);
  assert.match(account, /با رمز جدید وارد پنل شوی/);
  assert.match(api, /changeCurrentAdminPassword\(session\.adminId, password, currentPassword\)/);
  assert.match(recovery, /mustChangePassword: false/);
  assert.match(recovery, /revokeAllAdminSessions\(adminId, "password_changed"\)/);
});

test("role upgrade grants RBAC by database role and tells operator previous sessions must sign in again", () => {
  const management = read("app/admin/_components/AdminManagementClient.tsx");
  const patch = read("app/api/admin/admins/[id]/route.ts");
  const create = read("app/api/admin/admins/route.ts");
  const access = read("lib/auth/admin-rbac.ts");
  const session = read("lib/auth/admin-auth.ts");
  assert.match(patch, /revokeAllAdminSessions\(/);
  assert.match(patch, /reloginRequired: securityContextChanged/);
  assert.match(management, /json\.reloginRequired \? "warning" : "ok"/);
  assert.match(create, /ادمین جدید ساخته شد\. ادمین باید/);
  assert.match(access, /super_admin: \["\*"\]/);
  assert.match(session, /role: admin\.role/);
});
