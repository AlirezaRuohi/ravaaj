import assert from "node:assert/strict";
import test from "node:test";
import { WorkspaceMemberRole, WorkspaceType } from "@prisma/client";
import {
  assignableWorkspaceRolesForActor,
  canAssignWorkspaceRole,
  canManageWorkspaceMemberRole,
  workspaceRoleSatisfies,
  workspaceSupportsInternalMembers,
} from "./member-policy";

test("internal members are organization-only", () => {
  assert.equal(workspaceSupportsInternalMembers(WorkspaceType.organization), true);
  assert.equal(workspaceSupportsInternalMembers(WorkspaceType.personal), false);
});

test("owner can delegate non-owner roles but admin cannot create admin peers", () => {
  for (const role of [WorkspaceMemberRole.admin, WorkspaceMemberRole.content, WorkspaceMemberRole.finance]) {
    assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.owner, role), true);
  }
  assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.owner, WorkspaceMemberRole.owner), false);
  assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.admin, WorkspaceMemberRole.admin), false);
  assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.admin, WorkspaceMemberRole.content), true);
  assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.admin, WorkspaceMemberRole.finance), true);
  assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.content, WorkspaceMemberRole.finance), false);
  assert.equal(canAssignWorkspaceRole(WorkspaceMemberRole.finance, WorkspaceMemberRole.content), false);
  assert.deepEqual(assignableWorkspaceRolesForActor(WorkspaceMemberRole.admin), [WorkspaceMemberRole.content, WorkspaceMemberRole.finance]);
});

test("generic member management protects owner and limits admins to lower roles", () => {
  assert.equal(canManageWorkspaceMemberRole(WorkspaceMemberRole.owner, WorkspaceMemberRole.admin), true);
  assert.equal(canManageWorkspaceMemberRole(WorkspaceMemberRole.owner, WorkspaceMemberRole.owner), false);
  assert.equal(canManageWorkspaceMemberRole(WorkspaceMemberRole.admin, WorkspaceMemberRole.admin), false);
  assert.equal(canManageWorkspaceMemberRole(WorkspaceMemberRole.admin, WorkspaceMemberRole.content), true);
  assert.equal(canManageWorkspaceMemberRole(WorkspaceMemberRole.admin, WorkspaceMemberRole.finance), true);
});

test("existing roles satisfy only equivalent or strictly stronger requested access", () => {
  for (const requested of [WorkspaceMemberRole.owner, WorkspaceMemberRole.admin, WorkspaceMemberRole.content, WorkspaceMemberRole.finance]) {
    assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.owner, requested), true);
  }
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.admin, WorkspaceMemberRole.admin), true);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.admin, WorkspaceMemberRole.content), true);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.admin, WorkspaceMemberRole.finance), true);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.content, WorkspaceMemberRole.content), true);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.finance, WorkspaceMemberRole.finance), true);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.content, WorkspaceMemberRole.finance), false);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.finance, WorkspaceMemberRole.content), false);
  assert.equal(workspaceRoleSatisfies(WorkspaceMemberRole.content, WorkspaceMemberRole.admin), false);
});
