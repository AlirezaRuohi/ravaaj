import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const route = readFileSync(new URL("../../app/api/admin/[[...route]]/route.ts", import.meta.url), "utf8");
const store = readFileSync(new URL("../admin/store.ts", import.meta.url), "utf8");
const listClient = readFileSync(new URL("../../app/admin/_components/UserAdminClient.tsx", import.meta.url), "utf8");
const detailClient = readFileSync(new URL("../../app/admin/_components/UserDetailClient.tsx", import.meta.url), "utf8");
const rbac = readFileSync(new URL("../auth/admin-rbac.ts", import.meta.url), "utf8");

test("super admin executes deletions directly while ordinary admins keep second approval", () => {
  assert.match(route, /if \(isSuperAdmin\(session\)\) \{\s*const result = await executeApprovedAdminDelete/);
  assert.match(route, /عملیات حذف مستقیماً توسط مدیر کل انجام شد/);
  assert.match(route, /actionKind: "admin\.specialized_delete"/);

  const directIndex = route.indexOf('if (isSuperAdmin(session)) {', route.indexOf('async function handleDELETE'));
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
  assert.match(listClient, /error=\{deleteError\}/);
  assert.match(detailClient, /error=\{deleteError\}/);
  assert.match(listClient, /role="alert"/);
  assert.match(listClient, /علت انجام نشدن حذف/);
  assert.match(listClient, /حداقل ۵ کاراکتر/);
  assert.match(detailClient, /status === "removed"/);
  assert.match(detailClient, /مشاهده بایگانی/);
  assert.match(listClient, /حذف و انتقال به بایگانی/);
  assert.match(route, /result\.message \?\? ""/);
});

test("generic sensitive actions bypass second approval for super admin", () => {
  assert.match(route, /bypassSecondApproval: isSuperAdmin\(session\)/);
  assert.match(route, /policy\.requiresSecondApproval && !isSuperAdmin\(session\)/);
  assert.match(route, /bypassSecondApproval: isSuperAdmin\(session\),\s*\n\s*ipAddress:/);
});

test("suspension permission alone cannot authorize user deletion", () => {
  assert.match(rbac, /users:\s*\{[^\n]*delete:\s*\["users\.delete"\]/);
  assert.doesNotMatch(rbac, /users:\s*\{[^\n]*delete:\s*\["users\.delete",\s*"users\.suspend"\]/);
});


test("super admin bypasses second approval for specialized sensitive updates and account merge", () => {
  const guardedUpdates = route.match(/if \(sensitiveFields\.length && !isSuperAdmin\(session\)\) \{/g) ?? [];
  assert.equal(guardedUpdates.length, 4);
  assert.match(route, /if \(isSuperAdmin\(session\)\) \{\s*const merged = await mergeUserAccounts/);
  assert.match(route, /secondApprovalBypassed: true/);
});
