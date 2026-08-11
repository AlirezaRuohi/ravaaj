import assert from "node:assert/strict";
import test from "node:test";
import {
  checkEntityActionAccess,
  hasEveryPermission,
  hasPermission,
  isGenericAdminActionEntity,
  isSuperAdmin,
  isKnownAdminEntity,
} from "./admin-rbac";
import type { AdminSession } from "./admin-auth";

const superAdmin: AdminSession = {
  adminId: "admin-super",
  email: "super@example.test",
  name: "Super",
  role: "super_admin",
  permissions: ["*"],
};

const limitedAdmin: AdminSession = {
  adminId: "admin-limited",
  email: "limited@example.test",
  name: "Limited",
  role: "support_agent",
  permissions: ["tickets.manage"],
};

test("RBAC fails closed for empty and unknown permission requirements", () => {
  assert.equal(hasPermission(limitedAdmin, []), false);
  assert.equal(hasEveryPermission(limitedAdmin, []), false);
  assert.equal(isKnownAdminEntity("totallyUnknownEntity"), false);
  const result = checkEntityActionAccess(limitedAdmin, "totallyUnknownEntity", "update");
  assert.notEqual(result, true);
  assert.notEqual(checkEntityActionAccess(superAdmin, "totallyUnknownEntity", "update"), true);
});

test("known generic entities use their mapped permissions", () => {
  assert.equal(isKnownAdminEntity("tickets"), true);
  assert.equal(isGenericAdminActionEntity("tickets"), true);
  assert.equal(checkEntityActionAccess(limitedAdmin, "tickets", "update"), true);
  assert.notEqual(checkEntityActionAccess(limitedAdmin, "payments", "delete"), true);
});

test("high-risk generic actions require their exact permission", () => {
  const financeViewer: AdminSession = {
    adminId: "admin-viewer",
    email: "viewer@example.test",
    name: "Viewer",
    role: "custom",
    permissions: ["payments.view", "payments.flag"],
  };
  assert.equal(checkEntityActionAccess(financeViewer, "payments", "fail"), true);
  assert.notEqual(checkEntityActionAccess(financeViewer, "payments", "refund"), true);
  assert.equal(checkEntityActionAccess(superAdmin, "payments", "refund"), true);
});

test("known but non-generic storage entities cannot use the generic mutation API", () => {
  assert.equal(isKnownAdminEntity("approvals"), true);
  assert.equal(isGenericAdminActionEntity("approvals"), false);
  assert.notEqual(checkEntityActionAccess(superAdmin, "approvals", "update"), true);
});


test("super admin role aliases are recognized for direct sensitive actions", () => {
  assert.equal(isSuperAdmin(superAdmin), true);
  assert.equal(isSuperAdmin({ role: "super admin" }), true);
  assert.equal(isSuperAdmin({ role: "سوپر ادمین" }), true);
  assert.equal(isSuperAdmin(limitedAdmin), false);
});

test("user suspension permission cannot be reused as delete permission", () => {
  const suspensionOnly: AdminSession = {
    adminId: "admin-suspension-only",
    email: "suspension@example.test",
    name: "Suspension",
    role: "custom",
    permissions: ["users.view", "users.suspend"],
  };
  assert.equal(checkEntityActionAccess(superAdmin, "users", "delete"), true);
  assert.notEqual(checkEntityActionAccess(suspensionOnly, "users", "delete"), true);
});
