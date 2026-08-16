import type { OrganizationType, VerificationStatus, WorkspaceMemberRole, WorkspaceType } from "@prisma/client";

export type WorkspaceSummary = {
  id: string;
  type: WorkspaceType;
  displayName: string;
  slug: string;
  avatar: string | null;
  bio: string | null;
  websiteUrl: string | null;
  role: WorkspaceMemberRole;
  organizationType: OrganizationType | null;
  verificationStatus: VerificationStatus | null;
};

export const CONTENT_WORKSPACE_ROLES = new Set<WorkspaceMemberRole>(["owner", "admin", "content"]);
export const FINANCE_WORKSPACE_ROLES = new Set<WorkspaceMemberRole>(["owner", "admin", "finance"]);
export const ADMIN_WORKSPACE_ROLES = new Set<WorkspaceMemberRole>(["owner", "admin"]);

export function canManageWorkspaceContent(role: WorkspaceMemberRole | null | undefined) {
  return Boolean(role && CONTENT_WORKSPACE_ROLES.has(role));
}

export function canManageWorkspaceFinance(role: WorkspaceMemberRole | null | undefined) {
  return Boolean(role && FINANCE_WORKSPACE_ROLES.has(role));
}

export function canManageWorkspaceMembers(role: WorkspaceMemberRole | null | undefined) {
  return Boolean(role && ADMIN_WORKSPACE_ROLES.has(role));
}
