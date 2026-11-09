import assert from "node:assert/strict";
import test from "node:test";
import {
  checkEntityActionAccess,
  canAccessAdminRoute,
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


test("product analytics permissions keep audience access stricter than summary access", () => {
  const contentAdmin: AdminSession = {
    adminId: "admin-content",
    email: "content@example.test",
    name: "Content",
    role: "ادمین محتوا",
    permissions: [],
  };
  const analyst: AdminSession = {
    adminId: "admin-analyst",
    email: "analyst@example.test",
    name: "Analyst",
    role: "تحلیل‌گر",
    permissions: [],
  };
  assert.equal(hasPermission(contentAdmin, "view.analytics.products"), true);
  assert.equal(hasPermission(contentAdmin, "view.audience.products"), true);
  assert.equal(hasPermission(contentAdmin, "users.view"), false);
  const summaryOnly: AdminSession = {
    adminId: "admin-summary-only",
    email: "summary-only@example.test",
    name: "Summary only",
    role: "custom",
    permissions: ["view.analytics.products", "products.view"],
  };
  assert.equal(hasPermission(summaryOnly, "view.analytics.products"), true);
  assert.equal(hasPermission(summaryOnly, "view.audience.products"), false);
  assert.equal(hasPermission(analyst, "view.analytics.products"), true);
  assert.equal(hasPermission(analyst, "view.audience.products"), true);
  assert.equal(hasPermission(analyst, "users.view"), true);
  assert.equal(hasPermission(superAdmin, "view.analytics.products"), true);
  assert.equal(hasPermission(superAdmin, "view.audience.products"), true);
});

test("article navigation and editing use article-scoped permissions, not generic product access", () => {
  const writer: AdminSession = {
    adminId: "blog-editor", email: "editor@example.test", name: "Writer",
    role: "ادمین محتوا", permissions: [],
  };
  const reader: AdminSession = {
    adminId: "blog-reader", email: "reader@example.test", name: "Reader",
    role: "custom", permissions: ["articles.view"],
  };
  const productOnly: AdminSession = {
    adminId: "product-editor", email: "product@example.test", name: "Product editor",
    role: "custom", permissions: ["products.view", "products.edit_review"],
  };

  assert.equal(canAccessAdminRoute(writer, "articles", "read"), true);
  assert.equal(canAccessAdminRoute(writer, "articles", "create"), true);
  assert.equal(canAccessAdminRoute(writer, "articles", "delete"), true);
  assert.equal(canAccessAdminRoute(reader, "articles", "read"), true);
  assert.equal(canAccessAdminRoute(reader, "articles", "create"), false);
  assert.equal(canAccessAdminRoute(reader, "articles", "delete"), false);
  assert.equal(canAccessAdminRoute(productOnly, "articles", "read"), false);
  assert.equal(canAccessAdminRoute(productOnly, "articles", "update"), false);
  assert.equal(canAccessAdminRoute(superAdmin, "articles", "delete"), true);
});
