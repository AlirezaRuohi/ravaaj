import assert from "node:assert/strict";
import test from "node:test";
import { canAccessAdminRoute, hasPermission, requiredPermissionsForSlug } from "@/lib/auth/admin-rbac";
import type { AdminSession } from "@/lib/auth/admin-auth";

const supportAdmin: AdminSession = {
  adminId: "admin-support",
  email: "support@example.test",
  name: "Support",
  role: "ادمین پشتیبانی",
  permissions: [],
};

const inboxManager: AdminSession = {
  adminId: "admin-inbox",
  email: "inbox@example.test",
  name: "Inbox",
  role: "custom",
  permissions: ["inbox.view", "inbox.manage"],
};

const viewer: AdminSession = {
  adminId: "admin-viewer",
  email: "viewer@example.test",
  name: "Viewer",
  role: "custom",
  permissions: ["inbox.view"],
};

test("inbox route policy exists and fails closed without permissions", () => {
  const required = requiredPermissionsForSlug("inbox", "read");
  assert.ok(required.length > 0);
  assert.equal(canAccessAdminRoute(null, "inbox"), false);
  assert.equal(canAccessAdminRoute({ ...viewer, permissions: [] }, "inbox"), false);
});

test("support admins and explicit viewers can open the inbox", () => {
  assert.equal(canAccessAdminRoute(supportAdmin, "inbox"), true);
  assert.equal(canAccessAdminRoute(viewer, "inbox"), true);
  assert.equal(hasPermission(viewer, ["inbox.view", "tickets.manage"]), true);
});

test("only inbox.manage can change status or write notes and drafts", () => {
  assert.equal(hasPermission(viewer, ["inbox.manage", "tickets.manage"]), false);
  assert.equal(hasPermission(inboxManager, ["inbox.manage", "tickets.manage"]), true);
  assert.equal(hasPermission(supportAdmin, ["inbox.manage", "tickets.manage"]), true);
});

test("email replies need inbox.reply or communications.send_single", () => {
  assert.equal(hasPermission(viewer, ["inbox.reply", "communications.send_single"]), false);
  assert.equal(hasPermission({ ...inboxManager, permissions: ["inbox.reply"] }, ["inbox.reply", "communications.send_single"]), true);
  assert.equal(hasPermission({ ...viewer, permissions: ["communications.send_single"] }, ["inbox.reply", "communications.send_single"]), true);
});
