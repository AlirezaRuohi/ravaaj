import { WorkspaceMemberRole, WorkspaceType } from "@prisma/client";

export const WORKSPACE_ASSIGNABLE_ROLES = [
  WorkspaceMemberRole.admin,
  WorkspaceMemberRole.content,
  WorkspaceMemberRole.finance,
] as const;

export type WorkspaceAssignableRole = (typeof WORKSPACE_ASSIGNABLE_ROLES)[number];

/**
 * Internal authorization belongs only to organization workspaces. A personal
 * workspace is the private acting identity of one human and must never become a
 * shared account through a membership invite.
 */
export function workspaceSupportsInternalMembers(type: WorkspaceType) {
  return type === WorkspaceType.organization;
}

/**
 * Role delegation is intentionally hierarchical:
 * - owner can grant admin/content/finance
 * - admin can grant only content/finance
 * - content/finance cannot grant any role
 * Ownership transfer is a separate high-risk flow and is never handled here.
 */
export function canAssignWorkspaceRole(
  actorRole: WorkspaceMemberRole | null | undefined,
  desiredRole: WorkspaceMemberRole | null | undefined,
) {
  if (!actorRole || !desiredRole || desiredRole === WorkspaceMemberRole.owner) return false;
  if (actorRole === WorkspaceMemberRole.owner) return true;
  return actorRole === WorkspaceMemberRole.admin &&
    (desiredRole === WorkspaceMemberRole.content || desiredRole === WorkspaceMemberRole.finance);
}

/** Generic member management never changes/removes the owner or the actor. */
export function canManageWorkspaceMemberRole(
  actorRole: WorkspaceMemberRole | null | undefined,
  targetRole: WorkspaceMemberRole | null | undefined,
) {
  if (!actorRole || !targetRole || targetRole === WorkspaceMemberRole.owner) return false;
  if (actorRole === WorkspaceMemberRole.owner) return true;
  return actorRole === WorkspaceMemberRole.admin &&
    (targetRole === WorkspaceMemberRole.content || targetRole === WorkspaceMemberRole.finance);
}

/**
 * Used when an invite is accepted by somebody who already has active access.
 * A stronger role can satisfy a weaker requested capability without silently
 * mutating the existing role. Incomparable roles (content vs finance) do not.
 */
export function workspaceRoleSatisfies(
  currentRole: WorkspaceMemberRole | null | undefined,
  requestedRole: WorkspaceMemberRole | null | undefined,
) {
  if (!currentRole || !requestedRole) return false;
  if (currentRole === WorkspaceMemberRole.owner) return true;
  if (currentRole === WorkspaceMemberRole.admin) {
    return requestedRole === WorkspaceMemberRole.admin ||
      requestedRole === WorkspaceMemberRole.content ||
      requestedRole === WorkspaceMemberRole.finance;
  }
  return currentRole === requestedRole;
}

export function assignableWorkspaceRolesForActor(actorRole: WorkspaceMemberRole | null | undefined) {
  return WORKSPACE_ASSIGNABLE_ROLES.filter((role) => canAssignWorkspaceRole(actorRole, role));
}
