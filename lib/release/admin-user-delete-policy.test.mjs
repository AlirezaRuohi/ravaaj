import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const route = readFileSync(new URL("../../app/api/admin/[[...route]]/route.ts", import.meta.url), "utf8");
const store = readFileSync(new URL("../admin/store.ts", import.meta.url), "utf8");
const listClient = readFileSync(new URL("../../app/admin/_components/UserAdminClient.tsx", import.meta.url), "utf8");
const detailClient = readFileSync(new URL("../../app/admin/_components/UserDetailClient.tsx", import.meta.url), "utf8");
const rbac = readFileSync(new URL("../auth/admin-rbac.ts", import.meta.url), "utf8");

test("super admin user deletion executes directly while ordinary admins keep second approval", () => {
  assert.match(route, /isSuperAdmin/);
  assert.match(route, /slug === "users" && id && isSuperAdmin\(session\)/);
  assert.match(route, /کاربر مستقیماً توسط سوپر ادمین به حذف نمایشی منتقل شد/);
  assert.match(route, /actionKind: "admin\.specialized_delete"/);

  const directIndex = route.indexOf('slug === "users" && id && isSuperAdmin(session)');
  const approvalIndex = route.indexOf('actionKind: "admin.specialized_delete"', directIndex);
  assert.ok(directIndex >= 0 && approvalIndex > directIndex, "direct super-admin branch must run before approval creation");
});

test("user deletion is soft-only, reasoned, audited and cannot silently report a failed database update", () => {
  assert.match(route, /USER_DELETE_REASON_REQUIRED/);
  assert.match(route, /USER_HARD_DELETE_FORBIDDEN/);
  assert.match(store, /if \(mode === "hard"\)/);
  assert.match(store, /actionType: "user_soft_delete"/);
  assert.ok(store.includes('await prisma.user.update({ where: { id: recordId }, data: { status: "removed" } });'));
  assert.doesNotMatch(store, /prisma\.user\.update\(\{ where: \{ id: recordId \}, data: \{ status: "removed" \} \} \)\.catch\(\(\) => undefined\)/);
});

test("admin user deletion UI no longer promises unsupported hard deletion", () => {
  assert.doesNotMatch(listClient, /setMode\("hard"\)|mode === "hard"|onDelete\(user, mode, reason\)/);
  assert.match(listClient, /حذف امن و قابل حسابرسی/);
  assert.match(listClient, /JSON\.stringify\(\{ mode: "soft", reason \}\)/);
  assert.match(detailClient, /JSON\.stringify\(\{ mode: "soft", reason \}\)/);
  assert.doesNotMatch(listClient, /hardDeleted/);
  assert.doesNotMatch(detailClient, /hardDeleted/);
});

test("generic user delete action also bypasses second approval only for super admin", () => {
  assert.match(route, /bypassSecondApproval:\s*\n\s*isSuperAdmin\(session\)\s*&&\s*\n\s*entity === "users"/);
});

test("suspension permission alone cannot authorize user deletion", () => {
  assert.match(rbac, /users:\s*\{[^\n]*delete:\s*\["users\.delete"\]/);
  assert.doesNotMatch(rbac, /users:\s*\{[^\n]*delete:\s*\["users\.delete",\s*"users\.suspend"\]/);
});
