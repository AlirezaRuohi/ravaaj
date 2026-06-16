import type { AdminSection } from "./admin-types";

export type AdminRole = "content" | "finance" | "support" | "super";

export const roleLabels: Record<AdminRole, string> = {
  content: "ادمین محتوا",
  finance: "ادمین مالی",
  support: "ادمین پشتیبانی",
  super: "ادمین ارشد",
};

export type AdminActionKey =
  | "view"
  | "edit_record"
  | "edit_nested"
  | "approve_content"
  | "reject_content"
  | "hide_comment"
  | "approve_media"
  | "reply_ticket"
  | "send_user_message"
  | "send_support_reply"
  | "send_refund_decision"
  | "send_report_result"
  | "send_finance_notice"
  | "send_violation_notice"
  | "send_creator_notice"
  | "send_manual_order_notice"
  | "send_bulk_notification"
  | "mark_message_read"
  | "mark_user_read"
  | "simulate_message_delivery"
  | "escalate_conversation"
  | "view_user_communications"
  | "send_notification"
  | "manual_user"
  | "manual_order"
  | "approve_order"
  | "refund_full"
  | "refund_partial"
  | "settlement_release"
  | "settlement_hold"
  | "finance_settings"
  | "contracts"
  | "violations"
  | "delegate_user_action"
  | "bulk_update"
  | "export_data"
  | "delete_nested"
  | "suspend_actor";

const contentSections: AdminSection[] = [
  "overview",
  "my_tasks",
  "inbox",
  "review",
  "products",
  "media",
  "needs",
  "hamrahi",
  "comments",
  "reports",
  "submissions",
  "files",
  "taxonomy",
  "landing",
  "versions",
  "merge_needs",
  "entity_links",
  "promotions",
  "logs",
  "settings",
];

const financeSections: AdminSection[] = [
  "overview",
  "my_tasks",
  "inbox",
  "payments",
  "refunds",
  "settlements",
  "orders",
  "manual_orders",
  "creator_finance",
  "finance_settings",
  "exports",
  "logs",
  "settings",
];

const supportSections: AdminSection[] = [
  "overview",
  "my_tasks",
  "inbox",
  "tickets",
  "reports",
  "users",
  "manual_users",
  "user_action_center",
  "manual_orders",
  "orders",
  "notifications",
  "message_templates",
  "sla",
  "relations",
  "fraud",
  "risk",
  "logs",
  "settings",
];

export const permissionMap: Record<AdminRole, { canView: AdminSection[] | "all"; canAct: AdminActionKey[] | "all"; forbidden: AdminActionKey[] }> = {
  content: {
    canView: contentSections,
    canAct: ["view", "edit_record", "edit_nested", "approve_content", "reject_content", "hide_comment", "approve_media", "send_creator_notice", "send_report_result", "mark_message_read", "mark_user_read", "view_user_communications", "bulk_update", "export_data"],
    forbidden: ["refund_full", "refund_partial", "settlement_release", "settlement_hold", "finance_settings", "manual_order", "approve_order", "contracts", "delegate_user_action", "send_refund_decision", "send_finance_notice", "send_bulk_notification"],
  },
  finance: {
    canView: financeSections,
    canAct: ["view", "edit_record", "edit_nested", "send_refund_decision", "send_finance_notice", "send_manual_order_notice", "mark_message_read", "mark_user_read", "simulate_message_delivery", "view_user_communications", "approve_order", "refund_full", "refund_partial", "settlement_release", "settlement_hold", "finance_settings", "bulk_update", "export_data"],
    forbidden: ["reject_content", "hide_comment", "approve_media", "manual_user", "delegate_user_action", "violations"],
  },
  support: {
    canView: supportSections,
    canAct: ["view", "edit_record", "edit_nested", "reply_ticket", "send_support_reply", "mark_message_read", "mark_user_read", "simulate_message_delivery", "escalate_conversation", "view_user_communications", "manual_user", "delegate_user_action", "bulk_update", "export_data"],
    forbidden: ["refund_full", "refund_partial", "send_refund_decision", "send_finance_notice", "send_report_result", "send_violation_notice", "send_creator_notice", "send_bulk_notification", "settlement_release", "settlement_hold", "approve_order", "manual_order", "finance_settings", "contracts"],
  },
  super: {
    canView: "all",
    canAct: "all",
    forbidden: [],
  },
};

export function canViewSection(role: AdminRole, section: AdminSection) {
  const rule = permissionMap[role];
  return rule.canView === "all" || rule.canView.includes(section);
}

export function canRunAction(role: AdminRole, action: AdminActionKey) {
  const rule = permissionMap[role];
  if (rule.forbidden.includes(action)) return false;
  return rule.canAct === "all" || rule.canAct.includes(action);
}

export function actionDeniedMessage(role: AdminRole, action: AdminActionKey) {
  if (canRunAction(role, action)) return "";
  return `این عملیات برای نقش «${roleLabels[role]}» مجاز نیست.`;
}

export function sectionDeniedMessage(role: AdminRole) {
  return `نقش «${roleLabels[role]}» اجازه مشاهده این بخش را ندارد.`;
}
