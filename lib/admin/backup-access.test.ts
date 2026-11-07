import test from "node:test";
import assert from "node:assert/strict";
import { isBackupOwner, canOperateBackups, BACKUP_OWNER_ID } from "./backup-access";

const original = {
  adminId: BACKUP_OWNER_ID,
  email: "rohialireza111@gmail.com",
  role: "super_admin",
  mustChangePassword: false,
  mfaEnabled: true,
};
test("only the exact active database-backed admin identity passes owner checks", () => {
  assert.equal(isBackupOwner(original), true);
  assert.equal(isBackupOwner({ ...original, adminId: "other" }), false);
  assert.equal(isBackupOwner({ ...original, email: "other@example.com" }), false);
  assert.equal(isBackupOwner({ ...original, role: "admin" }), false);
  assert.equal(isBackupOwner({ ...original, mustChangePassword: true }), false);
  assert.equal(isBackupOwner(null), false);
});
test("backup operations require MFA, even for owner", () => {
  assert.equal(canOperateBackups(original), true);
  assert.equal(canOperateBackups({ ...original, mfaEnabled: false }), false);
  assert.equal(canOperateBackups({ ...original, mfaEnabled: undefined }), false);
});
