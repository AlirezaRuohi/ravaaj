export type WorkspaceIdentityType = "personal" | "organization";
export type WorkspaceIdentityRole = "owner" | "admin" | "content" | "finance";
export type WorkspaceIdentityRelationship = "personal" | "owned" | "collaborating";
export type WorkspaceOrganizationType = "startup" | "company" | "brand" | "team" | "other" | null;

export type WorkspaceIdentityCapabilities = {
  manageContent: boolean;
  manageFinance: boolean;
  manageMembers: boolean;
  manageSettings: boolean;
};

const ROLE_LABELS: Record<WorkspaceIdentityRole, string> = {
  owner: "مالک",
  admin: "مدیر",
  content: "مسئول محتوا",
  finance: "مسئول مالی",
};

const ORGANIZATION_LABELS: Record<Exclude<WorkspaceOrganizationType, null>, string> = {
  startup: "استارتاپ",
  company: "شرکت",
  brand: "برند",
  team: "تیم",
  other: "مجموعه",
};

export function workspaceIdentityRelationship(
  type: WorkspaceIdentityType,
  role: WorkspaceIdentityRole,
): WorkspaceIdentityRelationship {
  if (type === "personal") return "personal";
  return role === "owner" ? "owned" : "collaborating";
}

export function workspaceIdentityCapabilities(role: WorkspaceIdentityRole): WorkspaceIdentityCapabilities {
  return {
    manageContent: role === "owner" || role === "admin" || role === "content",
    manageFinance: role === "owner" || role === "admin" || role === "finance",
    manageMembers: role === "owner" || role === "admin",
    manageSettings: role === "owner" || role === "admin",
  };
}

export function workspaceRoleLabel(role: WorkspaceIdentityRole | string) {
  return ROLE_LABELS[role as WorkspaceIdentityRole] ?? "عضو";
}

export function workspaceOrganizationLabel(type: WorkspaceOrganizationType | string | null | undefined) {
  if (!type) return "مجموعه";
  return ORGANIZATION_LABELS[type as Exclude<WorkspaceOrganizationType, null>] ?? "مجموعه";
}

export function workspaceRelationshipLabel(relationship: WorkspaceIdentityRelationship) {
  if (relationship === "personal") return "حساب شخصی من";
  if (relationship === "owned") return "مجموعه من";
  return "همکاری من";
}

export function workspaceCapabilityLabels(capabilities: WorkspaceIdentityCapabilities) {
  const labels: string[] = [];
  if (capabilities.manageSettings) labels.push("تنظیمات مجموعه");
  if (capabilities.manageMembers) labels.push("اعضا و دسترسی‌ها");
  if (capabilities.manageContent) labels.push("محتوا");
  if (capabilities.manageFinance) labels.push("امور مالی");
  return labels;
}

export function workspaceIdentitySortRank(relationship: WorkspaceIdentityRelationship) {
  if (relationship === "personal") return 0;
  if (relationship === "owned") return 1;
  return 2;
}
