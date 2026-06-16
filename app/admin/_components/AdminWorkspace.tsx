"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent, ReactNode } from "react";
import {
  adminKpis,
  adminSections,
  defaultAdminStore,
  priorityLabels,
  statusLabels,
} from "../_data/admin-template-data";
import type {
  AdminAudience,
  AdminChannel,
  AdminCommunicationIntent,
  AdminDecisionLog,
  AdminPriority,
  AdminRecord,
  AdminSlaStatus,
  AdminSection,
  AdminStatus,
  AdminStore,
  DecisionAction,
} from "../_lib/admin-types";
import {
  actionDeniedMessage,
  canRunAction,
  canViewSection,
  roleLabels,
  sectionDeniedMessage,
  type AdminActionKey,
  type AdminRole,
} from "../_lib/permissions";
import { CaseSnapshotCard, ComplexCasePanel } from "./CaseOperationalSummary";

const STORAGE_KEY = "ravaj-admin-communication-inbox-v6";
const ROLE_KEY = "ravaj-admin-active-role-v1";

const statusTone: Record<AdminStatus, string> = {
  pending: "#d97706",
  approved: "#059669",
  published: "#7c3aed",
  needs_edit: "#ea580c",
  paused: "#0284c7",
  rejected: "#e11d48",
  resolved: "#0f766e",
  closed: "#64748b",
  answered: "#0ea5e9",
  escalated: "#dc2626",
  paid: "#16a34a",
  blocked: "#b91c1c",
  partially_refunded: "#b45309",
  refunded: "#2563eb",
  draft: "#64748b",
};

const priorityTone: Record<AdminPriority, string> = {
  critical: "#e11d48",
  high: "#ea580c",
  medium: "#b45309",
  low: "#059669",
};


const deliveryStatusLabels: Record<string, string> = {
  draft: "پیش‌نویس",
  queued: "در صف ارسال",
  sent: "ارسال‌شده",
  delivered: "تحویل‌شده",
  read: "خوانده‌شده",
  failed: "ناموفق",
};

const deliveryTone: Record<string, string> = {
  draft: "#64748b",
  queued: "#d97706",
  sent: "#2563eb",
  delivered: "#059669",
  read: "#7c3aed",
  failed: "#dc2626",
};


const communicationIntentLabels: Record<AdminCommunicationIntent, string> = {
  support_reply: "پاسخ پشتیبانی",
  ticket_reply: "پاسخ تیکت",
  request_reply: "پاسخ درخواست",
  refund_decision: "تصمیم بازگشت وجه",
  report_result: "نتیجه گزارش",
  finance_notice: "اطلاعیه مالی",
  violation_notice: "اخطار/محدودسازی",
  creator_notice: "پیام سازنده",
  bulk_notice: "پیام گروهی",
  manual_order_notice: "اطلاعیه سفارش دستی",
  internal_note: "یادداشت داخلی",
};

const channelLabels: Record<DeliveryChannel, string> = {
  in_app: "اعلان داخل سایت",
  sms: "پیامک",
  email: "ایمیل",
};

const escalationLabels: Record<string, string> = {
  support_lead: "سرپرست پشتیبانی",
  finance: "مالی",
  content: "محتوا",
  trust: "اعتماد و ریسک",
  arbitration: "داوری داخلی",
  super: "ادمین ارشد",
};

const smsLimit = 140;

const fallbackTemplates = [
  { id: "AUTO-TICKET-ANSWER", title: "پاسخ تیکت کاربر", audience: "user" as AdminAudience, subject: "پاسخ پشتیبانی رواج", channels: ["in_app"] as DeliveryChannel[], body: "درخواست شما بررسی شد. نتیجه و اقدام بعدی در ادامه آمده است." },
  { id: "AUTO-REQUEST-REPLY", title: "پاسخ درخواست محصول", audience: "user" as AdminAudience, subject: "پاسخ درخواست شما", channels: ["in_app"] as DeliveryChannel[], body: "درخواست شما دریافت و بررسی شد. پاسخ تیم رواج در ادامه آمده است." },
  { id: "AUTO-REPORT-RESULT", title: "نتیجه بررسی گزارش", audience: "user" as AdminAudience, subject: "نتیجه گزارش ثبت‌شده", channels: ["in_app"] as DeliveryChannel[], body: "گزارش شما بررسی شد و نتیجه رسیدگی در این پیام اعلام می‌شود." },
  { id: "AUTO-REFUND-DECISION", title: "نتیجه بازگشت وجه", audience: "user" as AdminAudience, subject: "نتیجه بررسی بازگشت وجه", channels: ["in_app", "sms"] as DeliveryChannel[], body: "درخواست بازگشت وجه شما بررسی شد. دلیل تصمیم و مرحله بعدی در ادامه آمده است." },
  { id: "AUTO-NEEDS-EDIT", title: "درخواست اصلاح", audience: "creator" as AdminAudience, subject: "درخواست اصلاح در رواج", channels: ["in_app"] as DeliveryChannel[], body: "برای ادامه بررسی، لطفاً موارد مشخص‌شده را اصلاح کنید." },
  { id: "AUTO-REPORT-INVALID", title: "گزارش وارد نبود", audience: "user" as AdminAudience, subject: "نتیجه بررسی گزارش شما", channels: ["in_app"] as DeliveryChannel[], body: "گزارش شما بررسی شد، اما براساس اطلاعات موجود تخلفی تأیید نشد. اگر مدرک تازه‌ای دارید، از طریق تیکت ارسال کنید." },
  { id: "AUTO-REPORT-ACTION", title: "گزارش منجر به اقدام شد", audience: "user" as AdminAudience, subject: "اقدام روی گزارش شما", channels: ["in_app"] as DeliveryChannel[], body: "گزارش شما بررسی شد و اقدام لازم روی محتوای مرتبط انجام شد. از همراهی شما ممنونیم." },
  { id: "AUTO-REFUND-APPROVED", title: "تأیید بازگشت وجه", audience: "user" as AdminAudience, subject: "بازگشت وجه شما تأیید شد", channels: ["in_app", "sms"] as DeliveryChannel[], body: "درخواست بازگشت وجه شما تأیید شد. مبلغ قابل بازگشت و زمان تقریبی واریز در همین پیام ثبت شده است." },
  { id: "AUTO-REFUND-REJECTED", title: "رد بازگشت وجه", audience: "user" as AdminAudience, subject: "نتیجه بررسی بازگشت وجه", channels: ["in_app"] as DeliveryChannel[], body: "درخواست بازگشت وجه شما بررسی شد اما با توجه به وضعیت سفارش/هدیه، امکان تأیید کامل وجود ندارد. دلیل تصمیم در ادامه آمده است." },
  { id: "AUTO-SLA-ESCALATION", title: "ارجاع به تیم ارشد", audience: "internal" as AdminAudience, subject: "ارجاع پرونده به تیم ارشد", channels: [] as DeliveryChannel[], body: "این پرونده به دلیل نزدیکی به نقض SLA یا حساسیت مالی/اعتمادی باید توسط تیم مقصد بررسی شود." },
];

const quickFilters = [
  { id: "all", label: "همه" },
  { id: "urgent", label: "فوری" },
  { id: "mine", label: "کارهای من" },
  { id: "risk", label: "دارای ریسک" },
  { id: "finance", label: "مالی" },
  { id: "waiting", label: "منتظر پاسخ" },
] as const;

type QuickFilter = (typeof quickFilters)[number]["id"];
type ViewMode = "cards" | "table";
type DetailTab = "basics" | "content" | "media" | "nested" | "activity" | "communications";
type SortKey = "score" | "status" | "priority" | "assignee" | "updatedAt";

type ToastItem = {
  id: string;
  title: string;
  body?: string;
  kind?: "ok" | "warn" | "error";
  undo?: AdminStore;
};

type DeliveryChannel = AdminChannel;

type ConfirmState = {
  title: string;
  body: string;
  impact: string[];
  action: AdminActionKey;
  danger?: boolean;
  requiresPublicReason?: boolean;
  publicReasonDefault?: string;
  channelsDefault?: DeliveryChannel[];
  onConfirm: (privateReason: string, publicReason?: string, channels?: DeliveryChannel[]) => void;
};

type RecordEditor = {
  title: string;
  summary: string;
  description: string;
  owner: string;
  assignee: string;
  category: string;
  amount: string;
  progress: string;
  status: AdminStatus;
  priority: AdminPriority;
  riskLevel: AdminRecord["riskLevel"];
  tags: string;
  riskFlags: string;
  nextStep: string;
};

function cx(...items: Array<string | false | undefined>) {
  return items.filter(Boolean).join(" ");
}

function nowFa() {
  return new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short" }).format(new Date());
}

function nowIso() {
  return new Date().toISOString();
}

function sectionHref(section: AdminSection) {
  return section === "overview" ? "/admin" : `/admin/${section}`;
}

function getSection(section: AdminSection) {
  return adminSections.find((item) => item.id === section) || adminSections[0];
}

function splitList(value: string) {
  return value
    .split(/[،,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function joinList(value: string[] | undefined) {
  return (value || []).join("، ");
}

function stringifyValue(value: unknown) {
  if (Array.isArray(value)) return value.join("، ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value ?? "");
}

function parseLikeOriginal(raw: string, original: unknown) {
  if (Array.isArray(original)) return splitList(raw);
  if (typeof original === "number") return Number(raw) || 0;
  if (typeof original === "boolean") return raw === "true" || raw === "بله";
  if (original && typeof original === "object") {
    try {
      return JSON.parse(raw) as unknown;
    } catch {
      return raw;
    }
  }
  return raw;
}

function isActionable(record: AdminRecord) {
  return ["pending", "needs_edit", "blocked", "escalated", "draft"].includes(record.status) || record.priority === "critical" || record.riskLevel === "زیاد" || record.riskLevel === "بحرانی";
}

function isAssignedToMe(record: AdminRecord) {
  return record.assignee.includes("ادمین") && isActionable(record);
}

function hasNestedActionNeeded(item: Record<string, unknown>) {
  const status = String(item.status || item.paymentStatus || item.orderStatus || "").toLowerCase();
  const priority = String(item.priority || "").toLowerCase();
  const score = Number(item.score || item.riskScore || 0);
  return (
    ["pending", "new", "open", "draft", "queued", "failed", "suspicious", "waiting_admin", "needs_payment_check", "needs_verification", "needs_update", "needs_real_image", "blocked", "escalated"].includes(status) ||
    ["critical", "high"].includes(priority) ||
    score >= 70 ||
    Boolean(item.nextAction || item.recommendedAction || item.missingFields)
  );
}


function needsReply(record: AdminRecord) {
  return Boolean(
    record.needsAdminReply ||
    record.unreadByAdmin ||
    (record.messages || []).some((message) => message.role === "user" && message.unreadByAdmin !== false) ||
    (record.requests || []).some((request) => ["new", "waiting_creator", "ticket_created"].includes(request.status) || request.unreadByAdmin) ||
    (record.reports || []).some((report) => ["open", "in_review"].includes(report.status) || report.unreadByAdmin) ||
    (record.section === "refunds" && ["pending", "needs_edit", "escalated"].includes(record.status))
  );
}

function responseScore(record: AdminRecord) {
  let score = decisionScore(record);
  if (record.needsAdminReply || record.unreadByAdmin) score += 24;
  if ((record.messages || []).some((message) => message.role === "user" && message.unreadByAdmin !== false)) score += 18;
  if (record.slaDueAt) score += 12;
  if (record.responsePriority === "critical") score += 18;
  if (record.responsePriority === "high") score += 10;
  return score;
}

function lastUserFacingText(record: AdminRecord) {
  return (record.messages || []).find((message) => message.role === "user")?.body ||
    (record.requests || []).find((request) => ["new", "waiting_creator", "ticket_created"].includes(request.status))?.body ||
    (record.reports || []).find((report) => ["open", "in_review"].includes(report.status))?.body ||
    "";
}

function normalizeFaDigits(value: string) {
  return value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function ownerPhone(record: AdminRecord) {
  return record.userPhone || record.userProfiles?.find((user) => user.name === record.owner)?.phone || record.manualRegistrations?.[0]?.phone || "09120000000";
}

function ownerEmail(record: AdminRecord) {
  return record.userEmail || record.userProfiles?.find((user) => user.name === record.owner)?.email || `user-${record.id.toLowerCase()}@ravaj.test`;
}

function conversationType(record: AdminRecord): "ticket" | "request" | "report" | "refund" | "order" | "general" {
  if (record.section === "tickets") return "ticket";
  if (record.section === "reports") return "report";
  if (record.section === "refunds") return "refund";
  if (["orders", "manual_orders", "payments"].includes(record.section)) return "order";
  if ((record.requests || []).length) return "request";
  return "general";
}

function communicationPermissionForIntent(intent: AdminCommunicationIntent, audience: AdminAudience): AdminActionKey {
  if (audience === "internal") return "edit_record";
  if (intent === "refund_decision") return "send_refund_decision";
  if (intent === "report_result") return "send_report_result";
  if (intent === "finance_notice") return "send_finance_notice";
  if (intent === "violation_notice") return "send_violation_notice";
  if (intent === "creator_notice") return "send_creator_notice";
  if (intent === "manual_order_notice") return "send_manual_order_notice";
  if (intent === "bulk_notice") return "send_bulk_notification";
  return "send_support_reply";
}

function statusFromSla(record: AdminRecord): AdminSlaStatus {
  if (record.status === "paused" || record.status === "closed") return "paused";
  if (record.priority === "critical" || String(record.slaDueAt || "").includes("گذشته")) return "breached";
  if (String(record.slaDueAt || "").includes("ساعت") || record.responsePriority === "high") return "near_breach";
  return "healthy";
}

function validateMessageBeforeSend(record: AdminRecord, input: { body: string; audience: AdminAudience; channels: DeliveryChannel[]; subject?: string; publicReason?: string; intent?: string; refundAmount?: string; reportOutcome?: string }) {
  const body = input.body.trim();
  const errors: string[] = [];
  if (!input.audience) errors.push("مخاطب انتخاب نشده است.");
  if (!body) errors.push("متن پیام خالی است.");
  if (input.audience !== "internal" && !input.channels.length) errors.push("حداقل یک کانال ارسال باید انتخاب شود.");
  if (input.channels.includes("email") && !input.subject?.trim()) errors.push("برای ایمیل، subject اجباری است.");
  if (input.channels.includes("sms")) {
    if (!ownerPhone(record)) errors.push("برای پیامک، شماره موبایل کاربر لازم است.");
    if (normalizeFaDigits(body).length > smsLimit) errors.push(`متن پیامک نباید بیشتر از ${smsLimit} کاراکتر باشد.`);
  }
  if (["refund_decision", "report_result", "request_reply", "ticket_reply", "support_reply"].includes(String(input.intent)) && input.audience !== "internal" && !input.publicReason?.trim()) errors.push("برای این پیام، دلیل/متن عمومی قابل نمایش به کاربر اجباری است.");
  if (input.intent === "refund_decision" && !input.refundAmount?.trim()) errors.push("برای تصمیم refund، مبلغ یا محدوده بازگشت وجه را ثبت کن.");
  if (input.intent === "report_result" && !input.reportOutcome?.trim()) errors.push("برای گزارش، نتیجه بررسی را انتخاب کن.");
  return errors;
}

function channelPreview(record: AdminRecord, subject: string, body: string, channels: DeliveryChannel[]) {
  return channels.map((channel) => ({
    channel,
    title: channel === "sms" ? `SMS به ${ownerPhone(record)}` : channel === "email" ? `Email به ${ownerEmail(record)}` : "اعلان داخل سایت",
    body: channel === "sms" ? body.slice(0, smsLimit) : channel === "email" ? `${subject || "بدون موضوع"}\n\n${body}` : body,
    helper: channel === "sms" ? `${normalizeFaDigits(body).length}/${smsLimit} کاراکتر` : channel === "email" ? "Subject و body برای ایمیل" : "نمای کارت اعلان در حساب کاربر",
  }));
}

type TimelineEvent = {
  id: string;
  createdAt: string;
  createdAtIso?: string;
  title: string;
  body: string;
  kind: "message" | "delivery" | "communication" | "notification" | "log" | "official_decision" | "read_state";
  step?: number;
  messageId?: string;
  conversationId?: string;
  actor?: string;
  status?: string;
  channel?: string;
  publicFacing?: boolean;
};


function timelineDateScore(value?: string) {
  if (!value) return 0;
  if (value === "همین حالا") return Date.now();
  if (value.includes("امروز")) return Date.now() - 60_000;
  const parsed = Date.parse(value);
  if (!Number.isNaN(parsed)) return parsed;
  const digits = normalizeFaDigits(value);
  const numberParts = digits.match(/\d+/g)?.join("") || "0";
  return Number(numberParts.slice(0, 12)) || 0;
}

function timelineMeta(event: TimelineEvent) {
  if (event.kind === "delivery") return { icon: event.status === "failed" ? "!" : event.status === "read" ? "✓✓" : "→", label: "تحویل پیام", tone: event.status === "failed" ? "danger" : event.status === "read" ? "success" : "info" };
  if (event.kind === "read_state") return { icon: "👁", label: "خوانده‌شدن", tone: "success" };
  if (event.kind === "official_decision") return { icon: "⚖", label: "تصمیم رسمی", tone: event.status === "rejected" || event.status === "failed" ? "danger" : "purple" };
  if (event.kind === "message") return { icon: event.actor?.includes("کاربر") ? "U" : event.publicFacing ? "✉" : "•", label: event.publicFacing ? "پیام قابل مشاهده" : "یادداشت داخلی", tone: event.publicFacing ? "purple" : "muted" };
  if (event.kind === "communication") return { icon: "↗", label: "ارسال ارتباط", tone: "purple" };
  if (event.kind === "notification") return { icon: "🔔", label: "اعلان", tone: "cyan" };
  return { icon: "⌁", label: "لاگ تصمیم", tone: event.publicFacing ? "amber" : "muted" };
}

function timelineReadableStatus(event: TimelineEvent) {
  return event.status ? (deliveryStatusLabels[event.status] || statusLabels[event.status as AdminStatus] || event.status) : "ثبت‌شده";
}

function conversationKpis(record: AdminRecord, logs: AdminDecisionLog[] = []) {
  const events = collectTimelineEvents(record, logs);
  const publicEvents = events.filter((event) => event.publicFacing).length;
  const failed = events.filter((event) => event.status === "failed").length;
  const unreadUser = Boolean(record.unreadByUser || (record.conversations || []).some((conversation) => conversation.unreadByUser));
  const unreadAdmin = Boolean(record.unreadByAdmin || (record.conversations || []).some((conversation) => conversation.unreadByAdmin));
  return { total: events.length, publicEvents, failed, unreadUser, unreadAdmin };
}

function conversationScanSummary(record: AdminRecord, logs: AdminDecisionLog[] = []) {
  const events = collectTimelineEvents(record, logs);
  const isUserMessage = (event: TimelineEvent) => event.kind === "message" && Boolean(event.actor === record.owner || event.actor?.includes("کاربر") || event.actor?.includes("گزارش‌دهنده") || event.actor?.includes("حامی") || event.title.includes("درخواست کاربر"));
  const isAdminReply = (event: TimelineEvent) => event.publicFacing && Boolean(event.kind === "communication" || event.kind === "official_decision" || event.actor?.includes("ادمین") || event.actor?.includes("رواج") || event.actor?.includes("پشتیبانی"));
  const latestUser = events.find(isUserMessage);
  const latestAdmin = events.find(isAdminReply);
  const latestDelivery = events.find((event) => event.kind === "delivery" || event.kind === "notification" || event.kind === "communication");
  const latestFailed = events.find((event) => event.status === "failed");
  const sla = statusFromSla(record);
  const nextStep = record.needsAdminReply ? "اول پاسخ عمومی بده" : record.unreadByAdmin ? "پیام کاربر را بخوان" : record.unreadByUser ? "تحویل/خوانده‌شدن را پیگیری کن" : record.nextStep;
  return { events, latestUser, latestAdmin, latestDelivery, latestFailed, sla, nextStep };
}

function filterEmptyGuide(filter: "all" | "public" | "delivery" | "failed" | "audit") {
  if (filter === "public") return "برای این پرونده هنوز پیام قابل مشاهده برای کاربر ثبت نشده؛ از کارت پاسخ سریع یا تصمیم رسمی استفاده کن.";
  if (filter === "delivery") return "هنوز delivery/notification برای این پرونده ساخته نشده؛ پیام عمومی باید حداقل یک کانال ارسال داشته باشد.";
  if (filter === "failed") return "پیام ناموفق در این فیلتر وجود ندارد؛ اگر کاربر پاسخی نگرفته، وضعیت delivery را از Outcome بررسی کن.";
  if (filter === "audit") return "لاگ تصمیم برای این پرونده در فیلتر فعلی وجود ندارد؛ بعد از تغییر وضعیت یا تصمیم رسمی، لاگ اینجا می‌آید.";
  return "اولین پاسخ سریع یا تصمیم رسمی را ثبت کن تا Timeline ساخته شود.";
}

type TimelineGroup = { key: string; label: string; hint: string; tone: string; events: TimelineEvent[] };

function timelineGroupMeta(event: TimelineEvent) {
  if (event.kind === "message" && !event.actor?.includes("ادمین") && !event.actor?.includes("رواج") && !event.actor?.includes("پشتیبانی")) return { key: "user", label: "پیام‌ها و ورودی‌های کاربر", hint: "آخرین چیزی که کاربر یا گزارش‌دهنده گفته است", tone: "user" };
  if (event.kind === "official_decision") return { key: "decision", label: "تصمیم‌های رسمی", hint: "Refund، Report، رد/تأیید یا تصمیم قابل استناد", tone: "decision" };
  if (event.kind === "communication" || (event.kind === "message" && event.publicFacing)) return { key: "admin", label: "پاسخ‌های ادمین", hint: "پیام‌هایی که برای کاربر/سازنده قابل مشاهده‌اند", tone: "admin" };
  if (event.kind === "delivery" || event.kind === "notification" || event.kind === "read_state") return { key: "delivery", label: "ارسال، تحویل و خوانده‌شدن", hint: "queued / delivered / read / failed", tone: "delivery" };
  return { key: "audit", label: "لاگ‌ها و یادداشت‌های داخلی", hint: "تصمیمات داخلی، تغییر وضعیت و audit", tone: "audit" };
}

function groupTimelineEvents(events: TimelineEvent[]): TimelineGroup[] {
  const order = ["user", "admin", "decision", "delivery", "audit"];
  const map = new Map<string, TimelineGroup>();
  events.forEach((event) => {
    const meta = timelineGroupMeta(event);
    if (!map.has(meta.key)) map.set(meta.key, { ...meta, events: [] });
    map.get(meta.key)!.events.push(event);
  });
  return Array.from(map.values()).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
}

function timelineCompactBody(body: string) {
  const clean = body.replace(/\s+/g, " ").trim();
  return clean.length > 180 ? `${clean.slice(0, 180)}…` : clean;
}

function latestPublicMessage(record: AdminRecord) {
  const messages = [
    ...(record.communications || []).map((item) => ({ at: item.createdAt, body: item.body, to: item.recipient, status: item.deliveryStatus || item.status, channels: item.channels })),
    ...(record.conversations || []).flatMap((conversation) => conversation.messages.filter((message) => message.audience !== "internal").map((message) => ({ at: message.createdAt, body: message.body, to: conversation.userName, status: message.deliveryStatus, channels: message.channels }))),
  ];
  return messages.sort((a, b) => timelineDateScore(b.at) - timelineDateScore(a.at))[0];
}
function collectTimelineEvents(record: AdminRecord, logs: AdminDecisionLog[] = []): TimelineEvent[] {
  const events: TimelineEvent[] = [];
  (record.conversations || []).forEach((conversation) => {
    conversation.messages.forEach((message) => events.push({
      id: `timeline-message-${conversation.id}-${message.id}`,
      createdAt: message.createdAt,
      createdAtIso: (message as any).createdAtIso,
      conversationId: conversation.id,
      messageId: message.id,
      title: communicationIntentLabels[message.intent] || message.subject || "پیام",
      body: message.body,
      kind: "message",
      actor: message.author,
      status: message.deliveryStatus,
      publicFacing: message.audience !== "internal",
    }));
    conversation.deliveries.forEach((delivery) => events.push({
      id: `timeline-delivery-${conversation.id}-${delivery.id}`,
      createdAt: delivery.readAt || delivery.deliveredAt || delivery.sentAt || delivery.queuedAt,
      createdAtIso: (delivery as any).readAtIso || (delivery as any).deliveredAtIso || (delivery as any).sentAtIso || (delivery as any).queuedAtIso,
      conversationId: conversation.id,
      messageId: delivery.messageId,
      title: `${channelLabels[delivery.channel]} · ${deliveryStatusLabels[delivery.status]}`,
      body: delivery.failedReason || `گیرنده: ${delivery.recipient}`,
      kind: "delivery",
      status: delivery.status,
      channel: delivery.channel,
      publicFacing: true,
    }));
  });
  (record.communications || []).forEach((item) => events.push({
    id: `timeline-comm-${item.id}`,
    createdAt: item.readAt || item.deliveredAt || item.createdAt,
    createdAtIso: (item as any).readAtIso || (item as any).deliveredAtIso || (item as any).createdAtIso,
    conversationId: (item as any).conversationId,
    messageId: (item as any).messageId,
    title: communicationIntentLabels[(item.intent as AdminCommunicationIntent) || "support_reply"] || item.subject,
    body: item.body,
    kind: "communication",
    actor: item.sentBy,
    status: item.deliveryStatus || item.status,
    channel: item.channels.join(" / "),
    publicFacing: item.audience !== "internal",
  }));
  (record.notifications || []).forEach((item) => events.push({
    id: `timeline-notification-${item.id}`,
    createdAt: item.readAt || item.deliveredAt || item.createdAt,
    createdAtIso: (item as any).readAtIso || (item as any).deliveredAtIso || (item as any).createdAtIso,
    conversationId: (item as any).conversationId,
    messageId: (item as any).messageId,
    title: `${channelLabels[item.channel as DeliveryChannel] || item.channel} · ${item.title}`,
    body: item.body,
    kind: "notification",
    status: item.status,
    channel: item.channel,
    publicFacing: item.audience !== "admin" && item.audience !== "internal",
  }));
  (record.messages || []).forEach((message) => events.push({
    id: `timeline-thread-${message.id}`,
    createdAt: message.readAt || message.deliveredAt || message.createdAt,
    createdAtIso: (message as any).readAtIso || (message as any).deliveredAtIso || (message as any).createdAtIso,
    messageId: message.id,
    title: message.internal ? "یادداشت داخلی thread" : "پیام thread",
    body: message.body,
    kind: "message",
    actor: message.author,
    status: message.deliveryStatus || (message.unreadByAdmin ? "unread" : "sent"),
    channel: message.channels?.join(" / "),
    publicFacing: !message.internal,
  }));
  logs.filter((log) => log.recordId === record.id).forEach((log) => events.push({
    id: `timeline-log-${log.id}`,
    createdAt: log.createdAt,
    createdAtIso: (log as any).createdAtIso,
    title: `اقدام ادمین: ${log.action}`,
    body: log.publicReason ? `عمومی: ${log.publicReason}` : log.reason,
    kind: "log",
    actor: log.actor,
    status: log.to,
    channel: log.channels?.join(" / "),
    publicFacing: Boolean(log.publicReason),
  }));
  return events.slice().sort((a, b) => timelineDateScore(b.createdAtIso || b.createdAt) - timelineDateScore(a.createdAtIso || a.createdAt));
}

function deliveryOutcome(record: AdminRecord) {
  const deliveries = [
    ...(record.communications || []).map((item) => item.deliveryStatus || item.status),
    ...(record.notifications || []).map((item) => item.status),
    ...(record.conversations || []).flatMap((conversation) => conversation.deliveries.map((delivery) => delivery.status)),
  ];
  const failed = deliveries.filter((status) => status === "failed").length;
  const read = deliveries.filter((status) => status === "read").length;
  const delivered = deliveries.filter((status) => status === "delivered" || status === "read").length;
  const queued = deliveries.filter((status) => status === "queued" || status === "draft").length;
  return { total: deliveries.length, failed, delivered, read, queued };
}

function latestActionOutcome(record: AdminRecord, logs: AdminDecisionLog[]) {
  const latestLog = logs.filter((log) => log.recordId === record.id).sort((a, b) => timelineDateScore(b.createdAt) - timelineDateScore(a.createdAt))[0];
  const latestCommunication = [...(record.communications || [])].sort((a, b) => timelineDateScore(b.createdAt) - timelineDateScore(a.createdAt))[0];
  const latestVisibleMessage = latestPublicMessage(record);
  const outcome = deliveryOutcome(record);
  return { latestLog, latestCommunication, latestVisibleMessage, outcome };
}

function relatedUserHistory(record: AdminRecord, records: AdminRecord[]) {
  const identifiers = new Set<string>();
  const add = (value?: string | number) => {
    const normalized = String(value ?? "").trim().toLowerCase();
    if (normalized) identifiers.add(normalized);
  };
  add(record.id);
  add((record as any).userId);
  add(record.owner);
  add(ownerPhone(record));
  add(ownerEmail(record));
  (record.userProfiles || []).forEach((profile) => { add(profile.id); add(profile.name); add(profile.phone); add(profile.email); });

  const isRelated = (item: AdminRecord) => {
    const candidates = [item.id, (item as any).userId, item.owner, ownerPhone(item), ownerEmail(item), item.title, ...(item.userProfiles || []).flatMap((profile) => [profile.id, profile.name, profile.phone, profile.email])];
    return candidates.some((candidate) => identifiers.has(String(candidate ?? "").trim().toLowerCase()));
  };

  return records.filter(isRelated).flatMap((item) => [
    ...(item.communications || []).map((comm) => ({ ...comm, sourceTitle: item.title, sourceId: item.id, sourceSection: item.section })),
    ...(item.conversations || []).flatMap((conv) => conv.messages.map((msg) => ({ id: msg.id, recipient: conv.userName, audience: msg.audience, channels: msg.channels, subject: msg.subject, body: msg.body, status: msg.deliveryStatus, deliveryStatus: msg.deliveryStatus, createdAt: msg.createdAt, createdAtIso: (msg as any).createdAtIso, sentBy: msg.author, sourceTitle: item.title, sourceId: item.id, sourceSection: item.section }))),
    ...(item.notifications || []).map((notification) => ({ id: notification.id, recipient: notification.deliveredTo || item.owner, audience: notification.audience as AdminAudience, channels: notification.channel === "system" ? [] : [notification.channel as AdminChannel], subject: notification.title, body: notification.body, status: notification.status, deliveryStatus: notification.status, createdAt: notification.createdAt, createdAtIso: (notification as any).createdAtIso, sentBy: "سیستم", sourceTitle: item.title, sourceId: item.id, sourceSection: item.section })),
  ]).sort((a, b) => timelineDateScore((b as any).createdAtIso || b.createdAt) - timelineDateScore((a as any).createdAtIso || a.createdAt));
}

function isFinanceSection(section: AdminSection) {
  return ["payments", "refunds", "settlements", "finance_settings", "creator_finance", "orders", "manual_orders"].includes(section);
}

function recordsForSection(records: AdminRecord[], section: AdminSection) {
  if (section === "overview" || section === "logs" || section === "settings") return records;
  if (section === "my_tasks") return records.filter(isAssignedToMe);
  if (section === "inbox") return records.filter(needsReply);
  if (section === "review") return records.filter(isActionable);
  if (section === "risk") return records.filter((record) => record.priority === "critical" || record.riskLevel === "زیاد" || record.riskLevel === "بحرانی");
  return records.filter((record) => record.section === section);
}

function decisionScore(record: AdminRecord) {
  let score = record.priority === "critical" ? 92 : record.priority === "high" ? 76 : record.priority === "medium" ? 58 : 34;
  if (["blocked", "escalated", "draft"].includes(record.status)) score += 8;
  if (record.riskLevel === "بحرانی" || record.riskLevel === "زیاد") score += 7;
  return Math.min(score, 99);
}

function decisionLabel(record: AdminRecord) {
  if (["payments", "refunds", "settlements", "orders", "manual_orders"].includes(record.section)) return "تصمیم مالی/سفارش";
  if (["tickets", "reports", "arbitration", "delays"].includes(record.section)) return "رسیدگی فوری";
  if (["products", "needs", "comments", "files", "submissions"].includes(record.section)) return "بررسی محتوا";
  if (["creators", "contracts", "trust_scores", "violations"].includes(record.section)) return "اعتماد و محدودیت";
  return "عملیات ادمین";
}

function actionKeyForDecision(action: DecisionAction, section?: AdminSection): AdminActionKey {
  const finance = section ? isFinanceSection(section) : false;
  switch (action) {
    case "refund_full":
      return "refund_full";
    case "refund_partial":
      return "refund_partial";
    case "settlement_release":
      return "settlement_release";
    case "settlement_hold":
      return "settlement_hold";
    case "manual_register":
      return "manual_user";
    case "manual_order":
      return "manual_order";
    case "order_approve":
      return "approve_order";
    case "delegate_user_action":
      return "delegate_user_action";
    case "bulk_update":
      return "bulk_update";
    case "export_data":
      return "export_data";
    case "reject":
      return finance ? "settlement_hold" : "reject_content";
    case "approve":
    case "publish":
      return finance ? "approve_order" : "approve_content";
    case "pause":
      return finance ? "settlement_hold" : "edit_record";
    case "close":
    case "resolve":
    case "escalate":
    case "request_creator_response":
    case "warn_user":
      return section === "tickets" || section === "reports" || section === "users" ? "reply_ticket" : "edit_record";
    case "media":
      return "approve_media";
    case "comment":
      return "hide_comment";
    case "reply":
      return "reply_ticket";
    case "report":
    case "request":
    case "evidence":
    case "milestone":
      return "edit_nested";
    case "note":
    case "needs_edit":
    default:
      return "edit_record";
  }
}

function isDangerStatus(status: AdminStatus) {
  return ["rejected", "blocked", "refunded", "paused"].includes(status);
}

function toEditor(record: AdminRecord): RecordEditor {
  return {
    title: record.title,
    summary: record.summary,
    description: record.description,
    owner: record.owner,
    assignee: record.assignee,
    category: record.category,
    amount: record.amount || "",
    progress: String(record.progress ?? 0),
    status: record.status,
    priority: record.priority,
    riskLevel: record.riskLevel,
    tags: joinList(record.tags),
    riskFlags: joinList(record.riskFlags),
    nextStep: record.nextStep,
  };
}

function editorChanged(a: RecordEditor, b: RecordEditor) {
  return JSON.stringify(a) !== JSON.stringify(b);
}

function makeLog(source: AdminRecord, role: AdminRole, data: Omit<AdminDecisionLog, "id" | "createdAt" | "actor" | "recordId" | "recordTitle" | "section">): AdminDecisionLog {
  return {
    id: `LOG-${Date.now()}-${Math.round(Math.random() * 9999)}`,
    recordId: source.id,
    recordTitle: source.title,
    section: source.section,
    actor: roleLabels[role],
    createdAt: nowFa(),
    createdAtIso: nowIso(),
    ...data,
  };
}

function useAdminStore(role: AdminRole) {
  // Keep the first server render and the first client render identical.
  // localStorage is loaded only after hydration to avoid SSR/client text mismatches.
  const [store, setStore] = useState<AdminStore>(defaultAdminStore);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as AdminStore;
      if (!Array.isArray(parsed.records) || !Array.isArray(parsed.logs)) return;
      setStore(parsed);
    } catch {
      setStore(defaultAdminStore);
    }
  }, []);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [pendingKey, setPendingKey] = useState<string>("");

  function pushToast(toast: Omit<ToastItem, "id">) {
    const item: ToastItem = { id: `TOAST-${Date.now()}-${Math.random()}`, ...toast };
    setToasts((current) => [item, ...current].slice(0, 4));
    window.setTimeout(() => setToasts((current) => current.filter((toastItem) => toastItem.id !== item.id)), 6000);
  }

  function dismissToast(id: string) {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }

  function undo(snapshot: AdminStore, toastId: string) {
    if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    setStore(snapshot);
    dismissToast(toastId);
    pushToast({ title: "تغییر برگشت داده شد", kind: "ok" });
  }

  function commit(actionKey: string, transform: (current: AdminStore) => AdminStore, message: string, permission: AdminActionKey = "edit_record") {
    if (!canRunAction(role, permission)) {
      pushToast({ title: "دسترسی کافی نیست", body: actionDeniedMessage(role, permission), kind: "error" });
      return false;
    }
    setStore((current) => {
      const previous = current;
      const next = transform(current);
      if (typeof window !== "undefined") window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      const toastId = `TOAST-${Date.now()}-${Math.random()}`;
      const toast: ToastItem = { id: toastId, title: message, body: "ذخیره شد و در لاگ ثبت شد.", kind: "ok", undo: previous };
      setToasts((items) => [toast, ...items].slice(0, 4));
      window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== toastId)), 7000);
      return next;
    });
    setPendingKey(actionKey);
    window.setTimeout(() => setPendingKey(""), 380);
    return true;
  }

  function patchRecord(recordId: string, patch: Partial<AdminRecord>, reason: string, action: DecisionAction = "note", audience: AdminAudience = "internal") {
    return commit(
      `record-${recordId}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const nextRecord: AdminRecord = {
          ...source,
          ...patch,
          updatedAt: "همین حالا",
          internalNotes: reason ? [reason, ...source.internalNotes] : source.internalNotes,
        };
        return {
          records: current.records.map((record) => (record.id === recordId ? nextRecord : record)),
          logs: [makeLog(source, role, { action, from: source.status, to: nextRecord.status, reason: reason || "به‌روزرسانی رکورد", audience }), ...current.logs],
        };
      },
      "رکورد به‌روزرسانی شد",
      actionKeyForDecision(action, patch.section)
    );
  }

  function changeStatus(record: AdminRecord, status: AdminStatus, privateReason: string, action: DecisionAction, audience: AdminAudience = "internal", publicReason = "", channels: DeliveryChannel[] = ["in_app"]) {
    return commit(
      `status-${record.id}-${status}`,
      (current) => {
        const source = current.records.find((item) => item.id === record.id);
        if (!source) return current;
        const publicText = publicReason.trim();
        const privateText = privateReason.trim() || `تغییر وضعیت به ${statusLabels[status]}`;
        const recipient = audience === "creator" ? source.owner : source.owner;
        const notificationItems = publicText && audience !== "internal" ? channels.map((channel) => ({
          id: `NTF-${Date.now()}-${channel}`,
          audience,
          channel,
          title: `به‌روزرسانی وضعیت ${source.type}`,
          body: publicText,
          status: "sent" as const,
          createdAt: nowFa(),
          deliveredTo: recipient,
          publicReason: publicText,
          privateNote: privateText,
        })) : [];
        const communication = publicText && audience !== "internal" ? [{
          id: `COMMS-${Date.now()}`,
          recipient,
          audience,
          channels,
          subject: `تصمیم ادمین درباره ${source.title}`,
          body: publicText,
          status: "sent" as const,
          createdAt: nowFa(),
          sentBy: roleLabels[role],
          publicReason: publicText,
          privateNote: privateText,
          linkedEntity: source.id,
        }] : [];
        const messageItems = publicText && audience !== "internal" ? [{
          id: `MSG-${Date.now()}`,
          author: roleLabels[role],
          role: "admin" as const,
          body: publicText,
          createdAt: "همین حالا",
          internal: false,
          deliveredToUser: audience === "user" || audience === "public",
          channels,
          publicReason: publicText,
        }] : [];
        const nextRecord: AdminRecord = {
          ...source,
          status,
          updatedAt: "همین حالا",
          publicResponseTemplate: publicText || source.publicResponseTemplate,
          internalNotes: [privateText, ...source.internalNotes],
          notifications: [...notificationItems, ...(source.notifications || [])],
          communications: [...communication, ...(source.communications || [])],
          messages: [...messageItems, ...(source.messages || [])],
        };
        return {
          records: current.records.map((item) => (item.id === record.id ? nextRecord : item)),
          logs: [makeLog(source, role, { action, from: source.status, to: status, reason: publicText || privateText, audience, publicReason: publicText || undefined, privateReason: privateText, channels }), ...current.logs],
        };
      },
      publicReason && audience !== "internal" ? "وضعیت تغییر کرد و پیام کاربر ارسال شد" : "وضعیت رکورد تغییر کرد",
      actionKeyForDecision(action, record.section)
    );
  }

  function patchContent(recordId: string, key: string, value: string) {
    return commit(
      `content-${recordId}-${key}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const previous = String(source.content[key] || "—");
        const reason = `فیلد «${key}» از «${previous}» به «${value}» تغییر کرد`;
        const nextRecord: AdminRecord = { ...source, content: { ...source.content, [key]: value }, updatedAt: "همین حالا", internalNotes: [reason, ...source.internalNotes] };
        return { records: current.records.map((record) => (record.id === recordId ? nextRecord : record)), logs: [makeLog(source, role, { action: "note", from: previous, to: value, reason, audience: "internal" }), ...current.logs] };
      },
      "فیلد محتوا ذخیره شد",
      "edit_record"
    );
  }

  function appendContent(recordId: string, key: string, value: string) {
    if (!key.trim()) return false;
    return patchContent(recordId, key.trim(), value);
  }

  function removeContent(recordId: string, key: string, reason: string) {
    return commit(
      `remove-content-${recordId}-${key}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const previous = String(source.content[key] || "—");
        const nextContent = { ...source.content };
        delete nextContent[key];
        const nextRecord: AdminRecord = { ...source, content: nextContent, updatedAt: "همین حالا", internalNotes: [reason, ...source.internalNotes] };
        return { records: current.records.map((record) => (record.id === recordId ? nextRecord : record)), logs: [makeLog(source, role, { action: "note", from: previous, to: "حذف شد", reason, audience: "internal" }), ...current.logs] };
      },
      "فیلد حذف شد",
      "edit_record"
    );
  }

  function patchNested(recordId: string, listKey: keyof AdminRecord, itemId: string, patch: Record<string, unknown>, reason: string, action: DecisionAction = "note", permission: AdminActionKey = "edit_nested") {
    return commit(
      `nested-${recordId}-${String(listKey)}-${itemId}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const list = source[listKey];
        if (!Array.isArray(list)) return current;
        const changed = list.map((item) => {
          const typed = item as Record<string, unknown>;
          if (typed && String(typed.id) === itemId) return { ...typed, ...patch };
          return item;
        });
        const nextRecord = { ...source, [listKey]: changed, updatedAt: "همین حالا", internalNotes: [reason, ...source.internalNotes] } as AdminRecord;
        return { records: current.records.map((record) => (record.id === recordId ? nextRecord : record)), logs: [makeLog(source, role, { action, from: String(listKey), to: JSON.stringify(patch), reason, audience: "internal" }), ...current.logs] };
      },
      "زیرآیتم به‌روزرسانی شد",
      permission
    );
  }

  function appendNested(recordId: string, listKey: keyof AdminRecord, item: Record<string, unknown>, reason: string) {
    return commit(
      `append-${recordId}-${String(listKey)}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const list = source[listKey];
        if (!Array.isArray(list)) return current;
        const nextRecord = { ...source, [listKey]: [item, ...list], updatedAt: "همین حالا", internalNotes: [reason, ...source.internalNotes] } as AdminRecord;
        return { records: current.records.map((record) => (record.id === recordId ? nextRecord : record)), logs: [makeLog(source, role, { action: "note", from: "—", to: String(item.id || "new"), reason, audience: "internal" }), ...current.logs] };
      },
      "زیرآیتم اضافه شد",
      "edit_nested"
    );
  }

  function removeNested(recordId: string, listKey: keyof AdminRecord, itemId: string, reason: string) {
    return commit(
      `remove-${recordId}-${String(listKey)}-${itemId}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const list = source[listKey];
        if (!Array.isArray(list)) return current;
        const nextRecord = { ...source, [listKey]: list.filter((item) => String((item as unknown as Record<string, unknown>).id) !== itemId), updatedAt: "همین حالا", internalNotes: [reason, ...source.internalNotes] } as AdminRecord;
        return { records: current.records.map((record) => (record.id === recordId ? nextRecord : record)), logs: [makeLog(source, role, { action: "note", from: itemId, to: "حذف شد", reason, audience: "internal" }), ...current.logs] };
      },
      "زیرآیتم حذف شد",
      "delete_nested"
    );
  }

  function addNote(recordId: string, body: string, audience: AdminAudience = "internal") {
    const reason = body.trim();
    if (!reason) return false;
    return patchRecord(recordId, {}, reason, "note", audience);
  }

  function sendUserCommunication(recordId: string, input: { body: string; audience: AdminAudience; channels: DeliveryChannel[]; subject?: string; publicReason?: string; privateNote?: string; templateId?: string; statusAfterSend?: AdminStatus; intent?: string; refundAmount?: string; reportOutcome?: string }) {
    const text = input.body.trim();
    const source = store.records.find((record) => record.id === recordId);
    if (!source) {
      pushToast({ title: "رکورد پیدا نشد", body: "پیام ارسال نشد چون رکورد مبنا وجود ندارد.", kind: "error" });
      return false;
    }
    const intent = (input.intent || (input.audience === "internal" ? "internal_note" : source.section === "tickets" ? "ticket_reply" : source.section === "refunds" ? "refund_decision" : source.section === "reports" ? "report_result" : "support_reply")) as AdminCommunicationIntent;
    const validationErrors = validateMessageBeforeSend(source, { ...input, body: text, intent });
    if (validationErrors.length) {
      pushToast({ title: "ارسال پیام متوقف شد", body: validationErrors.join(" "), kind: "error" });
      return false;
    }
    const permission = communicationPermissionForIntent(intent, input.audience);
    return commit(
      `send-message-${recordId}`,
      (current) => {
        const currentSource = current.records.find((record) => record.id === recordId);
        if (!currentSource) return current;
        const timestamp = nowFa();
        const timestampIso = nowIso();
        const recipient = input.audience === "creator" ? currentSource.owner : currentSource.owner;
        const isPublic = input.audience !== "internal";
        const conversationId = `CNV-${currentSource.id}`;
        const messageId = `MSG-${Date.now()}`;
        const communicationId = `COMMS-${Date.now()}`;
        const initialStatus = isPublic ? (input.channels.includes("sms") || input.channels.includes("email") ? "queued" as const : "delivered" as const) : "read" as const;
        const deliveries = isPublic ? input.channels.map((channel) => ({
          id: `DLV-${messageId}-${channel}`,
          messageId,
          channel,
          recipient,
          recipientPhone: channel === "sms" ? ownerPhone(currentSource) : undefined,
          recipientEmail: channel === "email" ? ownerEmail(currentSource) : undefined,
          status: initialStatus,
          queuedAt: timestamp,
          queuedAtIso: timestampIso,
          sentAt: initialStatus !== "queued" ? timestamp : undefined,
          sentAtIso: initialStatus !== "queued" ? timestampIso : undefined,
          deliveredAt: initialStatus === "delivered" || initialStatus === "read" ? timestamp : undefined,
          deliveredAtIso: initialStatus === "delivered" || initialStatus === "read" ? timestampIso : undefined,
          readAt: initialStatus === "read" ? timestamp : undefined,
          readAtIso: initialStatus === "read" ? timestampIso : undefined,
        })) : [];
        const communication = {
          id: communicationId,
          conversationId,
          messageId,
          deliveryIds: deliveries.map((delivery) => delivery.id),
          recipient,
          audience: input.audience,
          channels: input.channels,
          subject: input.subject || communicationIntentLabels[intent] || `پیام ادمین درباره ${currentSource.title}`,
          body: text,
          status: initialStatus,
          deliveryStatus: initialStatus,
          createdAt: timestamp,
          createdAtIso: timestampIso,
          sentBy: roleLabels[role],
          publicReason: input.publicReason || (isPublic ? text : undefined),
          privateNote: input.privateNote,
          linkedEntity: currentSource.id,
          templateId: input.templateId,
          deliveredAt: initialStatus === "delivered" || initialStatus === "read" ? timestamp : undefined,
          deliveredAtIso: initialStatus === "delivered" || initialStatus === "read" ? timestampIso : undefined,
          readAt: initialStatus === "read" ? timestamp : undefined,
          readAtIso: initialStatus === "read" ? timestampIso : undefined,
          unreadByUser: isPublic,
          intent,
        };
        const notificationItems = isPublic ? input.channels.map((channel) => ({
          id: `NTF-${communicationId}-${channel}`,
          conversationId,
          messageId,
          communicationId,
          audience: input.audience,
          channel,
          title: input.subject || communicationIntentLabels[intent],
          body: text,
          status: initialStatus,
          createdAt: timestamp,
          createdAtIso: timestampIso,
          deliveredTo: channel === "sms" ? ownerPhone(currentSource) : channel === "email" ? ownerEmail(currentSource) : recipient,
          publicReason: input.publicReason || text,
          privateNote: input.privateNote,
          deliveredAt: initialStatus === "delivered" || initialStatus === "read" ? timestamp : undefined,
          deliveredAtIso: initialStatus === "delivered" || initialStatus === "read" ? timestampIso : undefined,
          readAtIso: initialStatus === "read" ? timestampIso : undefined,
          unreadByUser: isPublic,
        })) : [];
        const message = {
          id: messageId,
          conversationId,
          communicationId,
          author: roleLabels[role],
          role: input.audience === "finance" ? "finance" as const : "admin" as const,
          body: text,
          createdAt: timestamp,
          createdAtIso: timestampIso,
          internal: input.audience === "internal",
          deliveredToUser: input.audience === "user" || input.audience === "public",
          channels: input.channels,
          publicReason: input.publicReason || (isPublic ? text : undefined),
          deliveryStatus: initialStatus,
          deliveredAt: initialStatus === "delivered" || initialStatus === "read" ? timestamp : undefined,
          deliveredAtIso: initialStatus === "delivered" || initialStatus === "read" ? timestampIso : undefined,
          readAt: initialStatus === "read" ? timestamp : undefined,
          readAtIso: initialStatus === "read" ? timestampIso : undefined,
          unreadByUser: isPublic,
          unreadByAdmin: false,
        };
        const conversationMessage = {
          id: messageId,
          communicationId,
          conversationId,
          deliveryIds: deliveries.map((delivery) => delivery.id),
          author: roleLabels[role],
          role: message.role,
          audience: input.audience,
          intent,
          subject: communication.subject,
          body: text,
          publicReason: communication.publicReason,
          privateNote: input.privateNote,
          createdAt: timestamp,
          createdAtIso: timestampIso,
          channels: input.channels,
          deliveryStatus: initialStatus,
          unreadByAdmin: false,
          unreadByUser: isPublic,
        };
        const existingConversation = (currentSource.conversations || []).find((item) => item.id === conversationId);
        const nextConversation = existingConversation ? {
          ...existingConversation,
          status: input.audience === "internal" ? existingConversation.status : "answered" as const,
          assignedTo: currentSource.assignee,
          lastAdminReplyAt: timestamp,
          lastAdminReplyAtIso: timestampIso,
          unreadByAdmin: false,
          unreadByUser: isPublic,
          needsAdminReply: false,
          slaStatus: "healthy" as AdminSlaStatus,
          responsePriority: currentSource.responsePriority || currentSource.priority,
          messages: [conversationMessage, ...existingConversation.messages],
          deliveries: [...deliveries, ...existingConversation.deliveries],
        } : {
          id: conversationId,
          recordId: currentSource.id,
          userName: currentSource.owner,
          userPhone: ownerPhone(currentSource),
          userEmail: ownerEmail(currentSource),
          topic: currentSource.title,
          type: conversationType(currentSource),
          status: input.audience === "internal" ? "open" as const : "answered" as const,
          assignedTo: currentSource.assignee,
          lastUserMessageAt: currentSource.lastUserMessageAt || currentSource.lastUserReplyAt,
          lastAdminReplyAt: timestamp,
          lastAdminReplyAtIso: timestampIso,
          unreadByAdmin: false,
          unreadByUser: isPublic,
          needsAdminReply: false,
          slaDueAt: currentSource.slaDueAt,
          slaStatus: "healthy" as AdminSlaStatus,
          responsePriority: currentSource.responsePriority || currentSource.priority,
          messages: [conversationMessage],
          deliveries,
        };
        const statusAfterSend = input.statusAfterSend || (currentSource.section === "tickets" && input.audience === "user" ? "answered" : currentSource.status);
        const nextRecord: AdminRecord = {
          ...currentSource,
          status: statusAfterSend,
          updatedAt: "همین حالا",
          lastAdminReplyAt: timestamp,
          lastAdminReplyAtIso: timestampIso,
          lastUserMessageAt: currentSource.lastUserMessageAt || currentSource.lastUserReplyAt,
          unreadByAdmin: false,
          unreadByUser: isPublic,
          needsAdminReply: false,
          slaStatus: "healthy",
          communications: [communication, ...(currentSource.communications || [])],
          notifications: [...notificationItems, ...(currentSource.notifications || [])],
          messages: [message, ...(currentSource.messages || [])],
          conversations: [nextConversation, ...(currentSource.conversations || []).filter((item) => item.id !== conversationId)],
          internalNotes: [input.privateNote || `پیام ${communicationIntentLabels[intent]} برای ${input.audience} ثبت شد`, ...currentSource.internalNotes],
          publicResponseTemplate: isPublic ? text : currentSource.publicResponseTemplate,
          content: {
            ...currentSource.content,
            ...(intent === "refund_decision" ? { "مبلغ قابل بازگشت": input.refundAmount || currentSource.amount || "نامشخص" } : {}),
            ...(intent === "report_result" ? { "نتیجه گزارش": input.reportOutcome || "ثبت نتیجه" } : {}),
          },
        };
        return {
          records: current.records.map((record) => (record.id === recordId ? nextRecord : record)),
          logs: [makeLog(currentSource, role, { action: "reply", from: currentSource.status, to: nextRecord.status, reason: `${communicationIntentLabels[intent]} · ${text}`, audience: input.audience, publicReason: input.publicReason || (isPublic ? text : undefined), privateReason: input.privateNote, channels: input.channels }), ...current.logs],
        };
      },
      input.audience === "internal" ? "یادداشت داخلی ثبت شد" : "پیام در مکالمه واحد، نوتیفیکیشن و لاگ ثبت شد",
      permission
    );
  }
  function markConversationRead(recordId: string, reason = "پیام‌های کاربر توسط ادمین خوانده شد") {
    return commit(
      `mark-read-${recordId}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const nextRecord: AdminRecord = {
          ...source,
          unreadByAdmin: false,
          needsAdminReply: false,
          updatedAt: "همین حالا",
          messages: (source.messages || []).map((message) => message.role === "user" ? { ...message, unreadByAdmin: false, readAt: nowFa() } : message),
          requests: (source.requests || []).map((request) => ({ ...request, unreadByAdmin: false })),
          reports: (source.reports || []).map((report) => ({ ...report, unreadByAdmin: false })),
          conversations: (source.conversations || []).map((conversation) => ({ ...conversation, unreadByAdmin: false, needsAdminReply: false, messages: conversation.messages.map((message) => ({ ...message, unreadByAdmin: false })) })),
          internalNotes: [reason, ...source.internalNotes],
        };
        return { records: current.records.map((record) => record.id === recordId ? nextRecord : record), logs: [makeLog(source, role, { action: "note", from: "unread", to: "read", reason, audience: "internal" }), ...current.logs] };
      },
      "پیام‌ها خوانده شد",
      "mark_message_read"
    );
  }

  function simulateDelivery(recordId: string, communicationId: string, status: "queued" | "sent" | "delivered" | "read" | "failed") {
    return commit(
      `delivery-${recordId}-${communicationId}-${status}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const timestamp = nowFa();
        const timestampIso = nowIso();
        const communication = (source.communications || []).find((item) => item.id === communicationId);
        const linkedMessageId = (communication as any)?.messageId;
        const linkedDeliveryIds = new Set<string>((communication as any)?.deliveryIds || []);
        const linkedConversationId = (communication as any)?.conversationId;
        const nextRecord: AdminRecord = {
          ...source,
          updatedAt: "همین حالا",
          unreadByUser: status === "read" ? false : source.unreadByUser,
          communications: (source.communications || []).map((item) => item.id === communicationId ? { ...item, status, deliveryStatus: status, deliveredAt: status === "delivered" || status === "read" ? (item.deliveredAt || timestamp) : item.deliveredAt, deliveredAtIso: status === "delivered" || status === "read" ? ((item as any).deliveredAtIso || timestampIso) : (item as any).deliveredAtIso, readAt: status === "read" ? timestamp : item.readAt, readAtIso: status === "read" ? timestampIso : (item as any).readAtIso, unreadByUser: status !== "read" } : item),
          notifications: (source.notifications || []).map((item) => item.id.includes(communicationId) ? { ...item, status, deliveredAt: status === "delivered" || status === "read" ? (item.deliveredAt || timestamp) : item.deliveredAt, deliveredAtIso: status === "delivered" || status === "read" ? ((item as any).deliveredAtIso || timestampIso) : (item as any).deliveredAtIso, readAt: status === "read" ? timestamp : item.readAt, readAtIso: status === "read" ? timestampIso : (item as any).readAtIso, unreadByUser: status !== "read" } : item),
          messages: (source.messages || []).map((message) => message.id === linkedMessageId || (message as any).communicationId === communicationId || (message.id && communicationId.includes(message.id.replace("MSG", "COMMS"))) ? { ...message, deliveryStatus: status, deliveredAt: status === "delivered" || status === "read" ? (message.deliveredAt || timestamp) : message.deliveredAt, deliveredAtIso: status === "delivered" || status === "read" ? ((message as any).deliveredAtIso || timestampIso) : (message as any).deliveredAtIso, readAt: status === "read" ? timestamp : message.readAt, readAtIso: status === "read" ? timestampIso : (message as any).readAtIso, unreadByUser: status !== "read" } : message),
          conversations: (source.conversations || []).map((conversation) => ({
            ...conversation,
            unreadByUser: status === "read" ? false : conversation.unreadByUser,
            messages: conversation.messages.map((message) => conversation.id === linkedConversationId && (message.id === linkedMessageId || (message as any).communicationId === communicationId || communicationId.includes(message.id.replace("MSG", ""))) ? { ...message, deliveryStatus: status, unreadByUser: status !== "read", readAt: status === "read" ? timestamp : (message as any).readAt, readAtIso: status === "read" ? timestampIso : (message as any).readAtIso } : message),
            deliveries: conversation.deliveries.map((delivery) => linkedDeliveryIds.has(delivery.id) || delivery.messageId === linkedMessageId || (delivery.messageId && communicationId.includes(delivery.messageId.replace("MSG", ""))) ? { ...delivery, status, sentAt: status === "sent" || status === "delivered" || status === "read" ? (delivery.sentAt || timestamp) : delivery.sentAt, sentAtIso: status === "sent" || status === "delivered" || status === "read" ? ((delivery as any).sentAtIso || timestampIso) : (delivery as any).sentAtIso, deliveredAt: status === "delivered" || status === "read" ? (delivery.deliveredAt || timestamp) : delivery.deliveredAt, deliveredAtIso: status === "delivered" || status === "read" ? ((delivery as any).deliveredAtIso || timestampIso) : (delivery as any).deliveredAtIso, readAt: status === "read" ? timestamp : delivery.readAt, readAtIso: status === "read" ? timestampIso : (delivery as any).readAtIso, failedReason: status === "failed" ? "شبیه‌سازی خطای ارسال" : undefined } : delivery),
          })),
        };
        return { records: current.records.map((record) => record.id === recordId ? nextRecord : record), logs: [makeLog(source, role, { action: "reply", from: "delivery", to: status, reason: `وضعیت تحویل پیام به ${deliveryStatusLabels[status]} تغییر کرد`, audience: "internal", channels: ["in_app"] }), ...current.logs] };
      },
      "وضعیت تحویل پیام تغییر کرد",
      "simulate_message_delivery"
    );
  }

  function sendRefundDecision(recordId: string, input: { decision: "approved" | "rejected" | "partial" | "need_evidence"; amount: string; publicReason: string; privateNote?: string; channels: DeliveryChannel[] }) {
    const statusAfterSend: AdminStatus = input.decision === "approved" ? "refunded" : input.decision === "partial" ? "partially_refunded" : input.decision === "need_evidence" ? "needs_edit" : "rejected";
    return sendUserCommunication(recordId, { body: `${input.publicReason}\nمبلغ/نتیجه: ${input.amount}`, audience: "user", channels: input.channels, subject: "نتیجه بررسی بازگشت وجه", publicReason: input.publicReason, privateNote: input.privateNote, statusAfterSend, intent: "refund_decision", refundAmount: input.amount });
  }

  function sendReportResult(recordId: string, input: { outcome: string; publicReason: string; privateNote?: string; channels: DeliveryChannel[] }) {
    return sendUserCommunication(recordId, { body: `${input.outcome}\n${input.publicReason}`, audience: "user", channels: input.channels, subject: "نتیجه بررسی گزارش شما", publicReason: input.publicReason, privateNote: input.privateNote, statusAfterSend: "resolved", intent: "report_result", reportOutcome: input.outcome });
  }

  function escalateConversation(recordId: string, target: "support_lead" | "finance" | "content" | "trust" | "arbitration" | "super", reason: string) {
    if (!reason.trim()) {
      pushToast({ title: "دلیل ارجاع لازم است", body: "برای ارجاع ساختاریافته، دلیل و تیم مقصد باید مشخص باشد.", kind: "error" });
      return false;
    }
    return commit(
      `escalate-${recordId}`,
      (current) => {
        const source = current.records.find((record) => record.id === recordId);
        if (!source) return current;
        const timestamp = nowFa();
        const nextRecord: AdminRecord = {
          ...source,
          status: "escalated",
          escalationTarget: target,
          assignee: escalationLabels[target] || source.assignee,
          updatedAt: "همین حالا",
          needsAdminReply: true,
          slaStatus: "near_breach",
          conversations: (source.conversations || []).map((conversation) => ({ ...conversation, status: "escalated", escalationTarget: target, assignedTo: escalationLabels[target] || conversation.assignedTo, slaStatus: "near_breach" })),
          internalNotes: [`ارجاع به ${escalationLabels[target]}: ${reason}`, ...source.internalNotes],
          messages: [{ id: `MSG-ESC-${Date.now()}`, author: roleLabels[role], role: "system", body: `پرونده به ${escalationLabels[target]} ارجاع شد: ${reason}`, createdAt: timestamp, internal: true, deliveryStatus: "read" }, ...(source.messages || [])],
        };
        return { records: current.records.map((record) => record.id === recordId ? nextRecord : record), logs: [makeLog(source, role, { action: "escalate", from: source.assignee, to: escalationLabels[target], reason, audience: "internal" }), ...current.logs] };
      },
      "پرونده ارجاع شد",
      "escalate_conversation"
    );
  }

  function bulkSendMessage(recordIds: string[], text: string, channels: DeliveryChannel[]) {
    const body = text.trim();
    if (!recordIds.length || !body) return false;
    return commit(
      `bulk-message-${Date.now()}`,
      (current) => {
        let logs = current.logs;
        const records = current.records.map((record) => {
          if (!recordIds.includes(record.id)) return record;
          const timestamp = nowFa();
          const timestampIso = nowIso();
          const conversationId = `CNV-${record.id}`;
          const messageId = `MSG-BULK-${Date.now()}-${record.id}`;
          const communicationId = `COMMS-BULK-${Date.now()}-${record.id}`;
          const recipient = record.owner;
          const deliveries = channels.map((channel) => ({
            id: `DLV-${messageId}-${channel}`,
            messageId,
            channel,
            recipient,
            recipientPhone: channel === "sms" ? ownerPhone(record) : undefined,
            recipientEmail: channel === "email" ? ownerEmail(record) : undefined,
            status: "queued" as const,
            queuedAt: timestamp,
            queuedAtIso: timestampIso,
          }));
          const communication = {
            id: communicationId,
            conversationId,
            messageId,
            deliveryIds: deliveries.map((delivery) => delivery.id),
            recipient,
            audience: "user" as AdminAudience,
            channels,
            subject: "اطلاعیه رواج",
            body,
            status: "queued" as const,
            deliveryStatus: "queued" as const,
            createdAt: timestamp,
            createdAtIso: timestampIso,
            sentBy: roleLabels[role],
            linkedEntity: record.id,
            intent: "bulk_notice" as const,
            unreadByUser: true,
          };
          const message = {
            id: messageId,
            conversationId,
            communicationId,
            author: roleLabels[role],
            role: "admin" as const,
            audience: "user" as AdminAudience,
            intent: "bulk_notice" as AdminCommunicationIntent,
            subject: "اطلاعیه رواج",
            body,
            createdAt: timestamp,
            createdAtIso: timestampIso,
            channels,
            deliveryStatus: "queued" as const,
            unreadByAdmin: false,
            unreadByUser: true,
          };
          const existingConversation = (record.conversations || []).find((item) => item.id === conversationId);
          const nextConversation = existingConversation ? {
            ...existingConversation,
            status: "answered" as const,
            lastAdminReplyAt: timestamp,
            lastAdminReplyAtIso: timestampIso,
            unreadByUser: true,
            needsAdminReply: false,
            messages: [message, ...existingConversation.messages],
            deliveries: [...deliveries, ...existingConversation.deliveries],
          } : {
            id: conversationId,
            recordId: record.id,
            userName: record.owner,
            userPhone: ownerPhone(record),
            userEmail: ownerEmail(record),
            topic: record.title,
            type: conversationType(record),
            status: "answered" as const,
            assignedTo: record.assignee,
            lastUserMessageAt: record.lastUserMessageAt || record.lastUserReplyAt,
            lastAdminReplyAt: timestamp,
            lastAdminReplyAtIso: timestampIso,
            unreadByAdmin: false,
            unreadByUser: true,
            needsAdminReply: false,
            slaDueAt: record.slaDueAt,
            slaStatus: statusFromSla(record),
            responsePriority: record.responsePriority || record.priority,
            messages: [message],
            deliveries,
          };
          const notifications = channels.map((channel) => ({
            id: `NTF-${communicationId}-${channel}`,
            conversationId,
            communicationId,
            messageId,
            audience: "user" as AdminAudience,
            channel,
            title: "اطلاعیه رواج",
            body,
            status: "queued" as const,
            createdAt: timestamp,
            createdAtIso: timestampIso,
            deliveredTo: channel === "sms" ? ownerPhone(record) : channel === "email" ? ownerEmail(record) : record.owner,
            unreadByUser: true,
          }));
          logs = [makeLog(record, role, { action: "reply", from: "bulk", to: "queued", reason: `پیام گروهی: ${body}`, audience: "user", channels }), ...logs];
          return {
            ...record,
            communications: [communication, ...(record.communications || [])],
            notifications: [...notifications, ...(record.notifications || [])],
            messages: [message, ...(record.messages || [])],
            conversations: [nextConversation, ...(record.conversations || []).filter((item) => item.id !== conversationId)],
            unreadByUser: true,
            lastAdminReplyAt: timestamp,
            lastAdminReplyAtIso: timestampIso,
            updatedAt: "همین حالا",
          };
        });
        return { records, logs };
      },
      "پیام گروهی با Conversation/Delivery/Notification کامل در صف ارسال قرار گرفت",
      "send_bulk_notification"
    );
  }


  function addTicketMessage(recordId: string, body: string, audience: AdminAudience) {
    const text = body.trim();
    if (!text) return false;
    return sendUserCommunication(recordId, { body: text, audience, channels: audience === "internal" ? [] : ["in_app"], subject: audience === "user" ? "پاسخ پشتیبانی رواج" : "پیام thread", publicReason: audience === "internal" ? undefined : text, statusAfterSend: audience === "user" ? "answered" : undefined, intent: audience === "user" ? "support_reply" : "internal_note" });
  }

  function createManualUser(input: { name: string; phone: string; role: "user" | "creator" | "supporter"; reason: string }) {
    const id = `USR-MAN-${Date.now()}`;
    const record: AdminRecord = {
      id,
      section: "manual_users",
      type: "ثبت‌نام دستی",
      title: `ثبت‌نام دستی ${input.name || "کاربر جدید"}`,
      summary: `حساب ${input.role} با شماره ${input.phone || "بدون شماره"} توسط ادمین ساخته شد.`,
      description: "این رکورد برای تست عملیات ثبت‌نام دستی ساخته شده و از localStorage خوانده می‌شود.",
      status: "pending",
      priority: "medium",
      riskLevel: "متوسط",
      owner: input.name || "کاربر جدید",
      assignee: roleLabels[role],
      category: "عملیات کاربر",
      amount: "—",
      progress: 0,
      createdAt: nowFa(),
      updatedAt: "همین حالا",
      tags: ["ثبت‌نام دستی", input.role],
      riskFlags: [],
      nextStep: "بررسی اطلاعات، تکمیل فیلدهای ناقص و تأیید ثبت‌نام.",
      content: { نام: input.name, موبایل: input.phone, نقش: input.role, دلیل: input.reason },
      media: [], comments: [], reports: [], requests: [], messages: [], evidence: [], gifts: [], milestones: [], related: [], internalNotes: [input.reason || "ثبت‌نام دستی"], publicResponseTemplate: "",
      manualRegistrations: [{ id: `MREG-${Date.now()}`, name: input.name, phone: input.phone, role: input.role, source: "admin_created", status: "registered", missingFields: input.role === "creator" ? ["شبا", "مدرک احراز"] : [], nextAction: "ارسال پیام خوش‌آمد و تکمیل اطلاعات" }],
    };
    return commit(
      `manual-user-${id}`,
      (current) => ({ records: [record, ...current.records], logs: [{ id: `LOG-${Date.now()}`, recordId: record.id, recordTitle: record.title, section: record.section, actor: roleLabels[role], action: "manual_register", from: "—", to: record.status, reason: input.reason || "ثبت‌نام دستی انجام شد", createdAt: nowFa(), audience: "internal" }, ...current.logs] }),
      "کاربر دستی ساخته شد",
      "manual_user"
    );
  }

  function createManualOrder(input: { userName: string; productTitle: string; amount: string; quantity: number; reason: string }) {
    const id = `ORD-MAN-${Date.now()}`;
    const record: AdminRecord = {
      id,
      section: "manual_orders",
      type: "ثبت سفارش دستی",
      title: `سفارش دستی ${input.productTitle || "محصول"}`,
      summary: `سفارش برای ${input.userName || "کاربر"} با مبلغ ${input.amount || "نامشخص"} ساخته شد.`,
      description: "این سفارش نمونه قابل تأیید، رد، بررسی پرداخت و ارسال به سازنده است.",
      status: "draft",
      priority: "high",
      riskLevel: "متوسط",
      owner: input.userName || "کاربر",
      assignee: roleLabels[role],
      category: "سفارش دستی",
      amount: input.amount,
      progress: 0,
      createdAt: nowFa(),
      updatedAt: "همین حالا",
      tags: ["سفارش دستی", "نیازمند بررسی"],
      riskFlags: ["ثبت دستی"],
      nextStep: "رسید یا لینک پرداخت را ثبت کن و سفارش را برای تأیید مالی بفرست.",
      content: { کاربر: input.userName, محصول: input.productTitle, مبلغ: input.amount, تعداد: input.quantity, دلیل: input.reason },
      media: [], comments: [], reports: [], requests: [], messages: [], evidence: [], gifts: [], milestones: [], related: [], internalNotes: [input.reason || "سفارش دستی"], publicResponseTemplate: "",
      manualOrders: [{ id: `MORD-${Date.now()}`, userId: "USER-MANUAL", userName: input.userName, productId: "PRD-MANUAL", productTitle: input.productTitle, orderType: "product", quantity: input.quantity, amount: input.amount, paymentMethod: "manual_receipt", paymentStatus: "unpaid", orderStatus: "draft", deliveryInfo: "نیازمند تکمیل", adminReason: input.reason }],
      orderApprovals: [{ id: `APR-${Date.now()}`, orderId: id, user: input.userName, product: input.productTitle, creator: "نامشخص", amount: input.amount, paymentStatus: "unpaid", riskFlags: ["ثبت دستی"], requestedAt: nowFa(), status: "waiting_admin", nextAction: "بررسی رسید یا ساخت لینک پرداخت" }],
    };
    return commit(
      `manual-order-${id}`,
      (current) => ({ records: [record, ...current.records], logs: [{ id: `LOG-${Date.now()}`, recordId: record.id, recordTitle: record.title, section: record.section, actor: roleLabels[role], action: "manual_order", from: "—", to: record.status, reason: input.reason || "سفارش دستی ساخته شد", createdAt: nowFa(), audience: "internal" }, ...current.logs] }),
      "سفارش دستی ساخته شد",
      "manual_order"
    );
  }

  function bulkUpdate(recordIds: string[], patch: Partial<AdminRecord>, reason: string) {
    return commit(
      `bulk-${Date.now()}`,
      (current) => {
        const affected = current.records.filter((record) => recordIds.includes(record.id));
        const nextLogs = affected.map((record) => makeLog(record, role, { action: "bulk_update", from: record.status, to: patch.status || record.status, reason, audience: "internal" }));
        return {
          records: current.records.map((record) => (recordIds.includes(record.id) ? { ...record, ...patch, updatedAt: "همین حالا", internalNotes: [reason, ...record.internalNotes] } : record)),
          logs: [...nextLogs, ...current.logs],
        };
      },
      `${recordIds.length} آیتم به‌روزرسانی شد`,
      "bulk_update"
    );
  }

  function bulkAddTag(recordIds: string[], tag: string, reason: string) {
    const clean = tag.trim();
    if (!clean) {
      pushToast({ title: "تگ خالی است", body: "برای افزودن تگ گروهی، نام تگ را وارد کن.", kind: "warn" });
      return false;
    }
    return commit(
      `bulk-tag-${Date.now()}`,
      (current) => {
        const affected = current.records.filter((record) => recordIds.includes(record.id));
        const nextLogs = affected.map((record) => makeLog(record, role, { action: "bulk_update", from: record.tags.join("، "), to: clean, reason, audience: "internal" }));
        return {
          records: current.records.map((record) => {
            if (!recordIds.includes(record.id)) return record;
            const tags = Array.from(new Set([...(record.tags || []), clean]));
            return { ...record, tags, updatedAt: "همین حالا", internalNotes: [reason, ...record.internalNotes] };
          }),
          logs: [...nextLogs, ...current.logs],
        };
      },
      `${clean} به ${recordIds.length} آیتم اضافه شد`,
      "bulk_update"
    );
  }

  function exportJson() {
    if (!canRunAction(role, "export_data")) {
      pushToast({ title: "دسترسی کافی نیست", body: actionDeniedMessage(role, "export_data"), kind: "error" });
      return;
    }
    setPendingKey("export");
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = "ravaj-admin-state.json";
    anchor.click();
    URL.revokeObjectURL(href);
    window.setTimeout(() => setPendingKey(""), 500);
    pushToast({ title: "خروجی ساخته شد", body: "فایل JSON وضعیت فعلی دانلود شد.", kind: "ok" });
  }

  function reset() {
    commit("reset-store", () => defaultAdminStore, "داده نمونه ریست شد", "bulk_update");
  }

  return { store, toasts, pendingKey, pushToast, dismissToast, undo, patchRecord, changeStatus, patchContent, appendContent, removeContent, patchNested, appendNested, removeNested, addNote, sendUserCommunication, markConversationRead, simulateDelivery, sendRefundDecision, sendReportResult, escalateConversation, bulkSendMessage, addTicketMessage, createManualUser, createManualOrder, bulkUpdate, bulkAddTag, exportJson, reset };
}

function PermissionButton({ role, action, children, className, onClick, disabled, title, loading, loadingLabel }: { role: AdminRole; action: AdminActionKey; children: ReactNode; className?: string; onClick?: () => void; disabled?: boolean; title?: string; loading?: boolean; loadingLabel?: string }) {
  const allowed = canRunAction(role, action);
  const blocked = !allowed || disabled || loading;
  return (
    <button type="button" className={cx("btn", className, blocked && "btn-disabled", loading && "btn-loading")} onClick={allowed && !disabled && !loading ? onClick : undefined} disabled={blocked} title={!allowed ? actionDeniedMessage(role, action) : title}>
      {loading ? <span className="spinner" aria-hidden="true" /> : null}
      {loading ? loadingLabel || "در حال انجام…" : children}
    </button>
  );
}

function ToastStack({ toasts, dismissToast, undo }: { toasts: ToastItem[]; dismissToast: (id: string) => void; undo: (snapshot: AdminStore, toastId: string) => void }) {
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={cx("toast", toast.kind === "error" && "toast-error", toast.kind === "warn" && "toast-warn")}>
          <div>
            <b>{toast.title}</b>
            {toast.body ? <p>{toast.body}</p> : null}
          </div>
          <div className="toast-actions">
            {toast.undo ? <button type="button" className="mini-btn" onClick={() => undo(toast.undo as AdminStore, toast.id)}>Undo</button> : null}
            <button type="button" className="mini-btn" onClick={() => dismissToast(toast.id)}>بستن</button>
          </div>
        </div>
      ))}
    </div>
  );
}

function ConfirmModal({ state, onCancel }: { state: ConfirmState | null; onCancel: () => void }) {
  const [privateReason, setPrivateReason] = useState("");
  const [publicReason, setPublicReason] = useState("");
  const [channels, setChannels] = useState<DeliveryChannel[]>(["in_app"]);
  useEffect(() => {
    setPrivateReason("");
    setPublicReason(state?.publicReasonDefault || "");
    setChannels(state?.channelsDefault?.length ? state.channelsDefault : ["in_app"]);
  }, [state?.title, state?.publicReasonDefault, state?.channelsDefault]);
  if (!state) return null;
  const publicRequired = Boolean(state.requiresPublicReason);
  const canSubmit = publicRequired ? publicReason.trim().length >= 6 : privateReason.trim().length >= 4;
  function toggleChannel(channel: DeliveryChannel) {
    setChannels((current) => current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]);
  }
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className={cx("confirm-modal", state.danger && "confirm-danger")}>
        <p className="eyebrow">تأیید عملیات حساس</p>
        <h2>{state.title}</h2>
        <p>{state.body}</p>
        <div className="impact-box">
          <b>اثر این عملیات</b>
          <ul>
            {state.impact.map((item) => <li key={item}>{item}</li>)}
          </ul>
        </div>
        {publicRequired ? (
          <>
            <label className="label">دلیل قابل نمایش به کاربر / سازنده</label>
            <textarea className="textarea" value={publicReason} onChange={(event) => setPublicReason(event.target.value)} placeholder="متن ساده و قابل فهم برای کاربر؛ مثلاً چه چیزی رد شده یا چه چیزی باید اصلاح شود." />
            <div className="channel-row">
              <label><input type="checkbox" checked={channels.includes("in_app")} onChange={() => toggleChannel("in_app")} /> اعلان داخل سایت</label>
              <label><input type="checkbox" checked={channels.includes("sms")} onChange={() => toggleChannel("sms")} /> پیامک</label>
              <label><input type="checkbox" checked={channels.includes("email")} onChange={() => toggleChannel("email")} /> ایمیل</label>
            </div>
          </>
        ) : null}
        <label className="label">یادداشت خصوصی تیم <small>اختیاری - فقط برای تیم</small></label>
        <textarea className="textarea mini-area" value={privateReason} onChange={(event) => setPrivateReason(event.target.value)} placeholder="اختیاری: نکته امنیتی، توضیح داخلی یا دلیل فنی که کاربر نباید ببیند." />
        <div className="footer-row">
          <button type="button" className="btn btn-soft" onClick={onCancel}>انصراف</button>
          <button type="button" className="btn btn-rose" disabled={!canSubmit} onClick={() => { state.onConfirm(privateReason.trim(), publicReason.trim(), channels); onCancel(); }}>تأیید و ثبت لاگ</button>
        </div>
      </div>
    </div>
  );
}

function CommandPalette({ open, onClose, records, logs }: { open: boolean; onClose: () => void; records: AdminRecord[]; logs: AdminDecisionLog[] }) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sectionResults = adminSections.map((section) => ({ type: "section", id: section.id, title: section.label, sub: section.group, href: sectionHref(section.id) }));
    const recordResults = records.map((record) => ({ type: "record", id: record.id, title: record.title, sub: `${getSection(record.section).label} · ${record.id}`, href: `/admin/${record.section}/${encodeURIComponent(record.id)}` }));
    const logResults = logs.slice(0, 12).map((log) => ({ type: "log", id: log.id, title: log.reason, sub: `${log.actor} · ${log.recordTitle}`, href: "/admin/logs" }));
    const all = [...sectionResults, ...recordResults, ...logResults];
    if (!q) return all.slice(0, 12);
    return all.filter((item) => `${item.title} ${item.sub} ${item.id}`.toLowerCase().includes(q)).slice(0, 16);
  }, [query, records, logs]);
  useEffect(() => {
    if (open) setQuery("");
  }, [open]);
  if (!open) return null;
  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true">
      <div className="command-modal">
        <div className="command-head">
          <input autoFocus className="command-input" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی رکورد، بخش، لاگ یا عملیات…" />
          <button type="button" className="mini-btn" onClick={onClose}>Esc</button>
        </div>
        <div className="command-results">
          {results.map((item) => (
            <Link key={`${item.type}-${item.id}`} className="command-row" href={item.href} onClick={onClose}>
              <span>{item.type === "record" ? "رکورد" : item.type === "log" ? "لاگ" : "بخش"}</span>
              <b>{item.title}</b>
              <small>{item.sub}</small>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function Sidebar({ role, section, counts, dirty }: { role: AdminRole; section: AdminSection; counts: Record<string, number>; dirty: boolean }) {
  const groups = useMemo(() => {
    const viewable = adminSections.filter((item) => canViewSection(role, item.id));
    return viewable.reduce<Record<string, typeof viewable>>((acc, item) => {
      acc[item.group] = [...(acc[item.group] || []), item];
      return acc;
    }, {});
  }, [role]);
  function handleNav(event: MouseEvent<HTMLAnchorElement>) {
    if (dirty && !window.confirm("تغییرات ذخیره‌نشده داری. بدون ذخیره خارج می‌شوی؟")) event.preventDefault();
  }
  return (
    <aside className="admin-sidebar">
      <Link href="/" className="brand-block" onClick={handleNav}>
        <span>رواج</span>
        <small>مرکز عملیات ادمین</small>
      </Link>
      {Object.entries(groups).map(([group, itemsRaw]) => {
        const items = itemsRaw as typeof adminSections;
        return (
        <details key={group} className="nav-section" open={["اصلی", getSection(section).group].includes(group)}>
          <summary>{group}<span>{items.length}</span></summary>
          <div className="nav-section-body">
            {items.map((item) => (
              <Link key={item.id} href={sectionHref(item.id)} onClick={handleNav} className={cx("nav-link", item.id === section && "active")}>
                <span className="nav-main"><span className="nav-icon">{item.icon}</span><span className="nav-copy"><strong>{item.label}</strong><small>{item.labelEn}</small></span></span>
                <span className="nav-count">{counts[item.id] || 0}</span>
              </Link>
            ))}
          </div>
        </details>
        );
      })}
    </aside>
  );
}

function Topbar({ role, setRole, query, setQuery, openCommand, exportJson, reset }: { role: AdminRole; setRole: (role: AdminRole) => void; query: string; setQuery: (value: string) => void; openCommand: () => void; exportJson: () => void; reset: () => void }) {
  return (
    <div className="topbar surface">
      <div className="search-wrap">
        <input className="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجوی سراسری رکوردها…  / برای فوکوس، ⌘K برای command palette" />
        <button type="button" className="btn btn-purple" onClick={openCommand}>⌘K</button>
      </div>
      <div className="top-actions">
        <select className="field role-select" value={role} onChange={(event) => setRole(event.target.value as AdminRole)} title="Role Switcher">
          {(Object.keys(roleLabels) as AdminRole[]).map((item) => <option key={item} value={item}>{roleLabels[item]}</option>)}
        </select>
        <button type="button" className="btn btn-soft" onClick={exportJson}>خروجی JSON</button>
        <button type="button" className="btn btn-amber" onClick={reset}>ریست نمونه</button>
      </div>
    </div>
  );
}

function QuickStats({ records }: { records: AdminRecord[] }) {
  const stats = useMemo(() => {
    const open = records.filter(isActionable).length;
    const critical = records.filter((r) => r.priority === "critical" || r.riskLevel === "بحرانی").length;
    const finance = records.filter((r) => isFinanceSection(r.section)).length;
    const waiting = records.filter((r) => r.status === "pending" || r.status === "needs_edit").length;
    return [
      { label: "نیازمند تصمیم", value: open, tone: "#7c3aed" },
      { label: "بحرانی", value: critical, tone: "#e11d48" },
      { label: "مالی/سفارش", value: finance, tone: "#059669" },
      { label: "منتظر پاسخ", value: waiting, tone: "#d97706" },
    ];
  }, [records]);
  return <div className="kpi-grid">{stats.map((item) => <div className="kpi surface" key={item.label} style={{ borderColor: item.tone }}><p>{item.label}</p><b>{item.value.toLocaleString("fa-IR")}</b><small>بر اساس داده نمونه فعلی</small></div>)}</div>;
}

function Overview({ records, logs }: { records: AdminRecord[]; logs: AdminDecisionLog[] }) {
  const urgent = [...records].sort((a, b) => decisionScore(b) - decisionScore(a)).slice(0, 6);
  const bars = [
    { label: "محتوا", value: records.filter((r) => ["products", "needs", "comments", "reports"].includes(r.section)).length },
    { label: "مالی", value: records.filter((r) => isFinanceSection(r.section)).length },
    { label: "پشتیبانی", value: records.filter((r) => ["tickets", "users", "manual_users"].includes(r.section)).length },
    { label: "ریسک", value: records.filter((r) => r.priority === "critical" || r.riskLevel === "زیاد" || r.riskLevel === "بحرانی").length },
  ];
  const max = Math.max(...bars.map((item) => item.value), 1);
  const responseQueue = records.filter(needsReply).sort((a, b) => responseScore(b) - responseScore(a)).slice(0, 6);
  return (
    <div className="stack">
      <section className="surface header hero-card">
        <p className="eyebrow">Inbox عملیاتی</p>
        <h1 className="page-title">اولویت‌های امروز ادمین</h1>
        <p className="page-sub">این صفحه به‌جای نمایش صرف آمار، کارهایی را نشان می‌دهد که باید تصمیم بگیرند. هر عملیات روی localStorage انجام می‌شود، toast دارد، undo دارد و در audit ثبت می‌شود.</p>
      </section>
      <QuickStats records={records} />
      <section className="surface panel response-inbox"><div className="panel-head"><div><h2 className="panel-title">صف پاسخگویی کاربر</h2><p className="panel-sub">تیکت‌های بدون پاسخ، درخواست‌های جدید، گزارش‌های باز و refundهای نیازمند توضیح عمومی.</p></div><Link className="btn btn-soft" href="/admin/inbox">باز کردن صندوق پاسخگویی</Link></div><div className="record-list compact-list">{responseQueue.map((record) => <RecordCard key={record.id} record={record} compact />)}{!responseQueue.length ? <p className="muted">مورد بدون پاسخ وجود ندارد.</p> : null}</div></section>
      <section className="command-grid">
        <div className="surface panel">
          <div className="panel-head"><div><h2 className="panel-title">صف تصمیم فوری</h2><p className="panel-sub">روی هر رکورد کلیک کن تا وارد صفحه جزئیات و ویرایش فیلدبه‌فیلد شوی.</p></div></div>
          <div className="record-list compact-list">{urgent.map((record) => <RecordCard key={record.id} record={record} compact />)}</div>
        </div>
        <div className="surface panel">
          <div className="panel-head"><div><h2 className="panel-title">Activity Feed</h2><p className="panel-sub">آخرین لاگ‌های مهم</p></div></div>
          <div className="note-list">{logs.slice(0, 12).map((log) => <div className="note" key={log.id}><b>{log.actor}</b><p>{log.reason}</p><small>{log.createdAt} · {log.recordTitle}</small></div>)}</div>
        </div>
      </section>
      <section className="surface panel">
        <div className="panel-head"><div><h2 className="panel-title">نمای سریع توزیع عملیات</h2><p className="panel-sub">چارت سبک بدون وابستگی خارجی</p></div></div>
        <div className="chart-grid">{bars.map((item) => <div className="bar-row" key={item.label}><span>{item.label}</span><div><i style={{ width: `${Math.max(8, (item.value / max) * 100)}%` }} /></div><b>{item.value.toLocaleString("fa-IR")}</b></div>)}</div>
      </section>
    </div>
  );
}

function RecordCard({ record, compact }: { record: AdminRecord; compact?: boolean }) {
  const lastUserMessage = [...(record.messages || [])].find((message) => message.role === "user")?.body || [...(record.requests || [])].find((request) => ["new", "waiting_creator", "ticket_created"].includes(request.status))?.body || "";
  return (
    <Link className={cx("record-card", compact && "record-compact")} href={`/admin/${record.section}/${encodeURIComponent(record.id)}`}>
      <div className="record-index"><b>{decisionScore(record).toLocaleString("fa-IR")}</b><small>score</small></div>
      <div className="record-main">
        <div className="chips">
          <span className="chip" style={{ color: statusTone[record.status] }}>{statusLabels[record.status]}</span>
          <span className="chip" style={{ color: priorityTone[record.priority] }}>{priorityLabels[record.priority]}</span>
          <span className="chip">{decisionLabel(record)}</span>
        </div>
        <h3 className="record-title">{record.title}</h3>
        <p className="record-summary">{record.summary}</p>
        {lastUserMessage ? <p className="last-user-message">آخرین پیام کاربر: {lastUserMessage}</p> : null}
        <div className="meta-line"><span>{getSection(record.section).label}</span><span>{record.assignee}</span><span>{record.updatedAt}</span></div>
      </div>
      {!compact ? <div className="next-box"><b>قدم بعدی</b><p>{record.nextStep}</p></div> : null}
    </Link>
  );
}

function UserDirectoryPanel({ records }: { records: AdminRecord[] }) {
  const profiles = records.flatMap((record) => record.userProfiles || []);
  const manualUsers = records.flatMap((record) => record.manualRegistrations || []);
  if (!profiles.length && !manualUsers.length) return null;
  return (
    <section className="surface panel">
      <div className="panel-head"><div><h2 className="panel-title">دفترچه کاربران</h2><p className="panel-sub">لیست مستقیم کاربران، وضعیت، ریسک، پرداخت، تیکت و داده‌های تماس از دیتای تمپلیت.</p></div></div>
      <div className="table-wrap compact-table">
        <table>
          <thead><tr><th>کاربر</th><th>موبایل</th><th>ایمیل</th><th>وضعیت</th><th>ریسک</th><th>پرداخت</th><th>تیکت</th><th>کامنت/نیاز</th></tr></thead>
          <tbody>{profiles.map((user) => <tr key={user.id}><td><b>{user.name}</b><small>{user.id}</small></td><td>{user.phone}</td><td>{user.email || "—"}</td><td>{user.status}</td><td>{user.riskScore}</td><td>{user.payments}</td><td>{user.tickets}</td><td>{user.comments} / {user.needs}</td></tr>)}</tbody>
        </table>
      </div>
      {manualUsers.length ? <div className="mini-directory"><b>ثبت‌نام‌های دستی مرتبط</b>{manualUsers.map((user) => <span key={user.id}>{user.name} · {user.phone} · {user.status}</span>)}</div> : null}
    </section>
  );
}


function ListTable({ records, selected, toggleSelected, sortKey, setSortKey }: { records: AdminRecord[]; selected: Set<string>; toggleSelected: (id: string) => void; sortKey: SortKey; setSortKey: (key: SortKey) => void }) {
  const headers: Array<{ key: SortKey; label: string }> = [
    { key: "score", label: "امتیاز" },
    { key: "status", label: "وضعیت" },
    { key: "priority", label: "اولویت" },
    { key: "assignee", label: "مسئول" },
    { key: "updatedAt", label: "آخرین تغییر" },
  ];
  return (
    <div className="table-wrap surface">
      <table>
        <thead><tr><th>انتخاب</th><th>عنوان</th>{headers.map((h) => <th key={h.key}><button type="button" onClick={() => setSortKey(h.key)}>{h.label}{sortKey === h.key ? " ↓" : ""}</button></th>)}<th>قدم بعدی</th></tr></thead>
        <tbody>{records.map((record) => <tr key={record.id}><td><input type="checkbox" checked={selected.has(record.id)} onChange={() => toggleSelected(record.id)} /></td><td><Link href={`/admin/${record.section}/${encodeURIComponent(record.id)}`}>{record.title}<small>{record.id}</small></Link></td><td>{decisionScore(record)}</td><td>{statusLabels[record.status]}</td><td>{priorityLabels[record.priority]}</td><td>{record.assignee}</td><td>{record.updatedAt}</td><td>{record.nextStep}</td></tr>)}</tbody>
      </table>
    </div>
  );
}


function ResponseInbox({ records, role, storeActions, globalQuery }: { records: AdminRecord[]; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; globalQuery: string }) {
  const [kind, setKind] = useState<"all" | "tickets" | "requests" | "reports" | "refunds" | "sla" | "unread" | "breached">("all");
  const queue = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    return records
      .filter((record) => needsReply(record) || record.slaStatus === "breached" || statusFromSla(record) === "breached")
      .filter((record) => {
        if (kind === "all") return true;
        if (kind === "tickets") return record.section === "tickets";
        if (kind === "requests") return (record.requests || []).some((request) => ["new", "waiting_creator", "ticket_created"].includes(request.status) || request.unreadByAdmin);
        if (kind === "reports") return (record.reports || []).some((report) => ["open", "in_review"].includes(report.status) || report.unreadByAdmin);
        if (kind === "refunds") return record.section === "refunds";
        if (kind === "sla") return Boolean(record.slaDueAt) || record.priority === "critical";
        if (kind === "unread") return Boolean(record.unreadByAdmin || (record.messages || []).some((message) => message.unreadByAdmin));
        if (kind === "breached") return record.slaStatus === "breached" || statusFromSla(record) === "breached";
        return true;
      })
      .filter((record) => !q || `${record.title} ${record.summary} ${record.owner} ${record.id} ${lastUserFacingText(record)}`.toLowerCase().includes(q))
      .sort((a, b) => responseScore(b) - responseScore(a));
  }, [records, kind, globalQuery]);
  const metrics = {
    unread: records.filter((record) => record.unreadByAdmin).length,
    near: records.filter((record) => statusFromSla(record) === "near_breach").length,
    breached: records.filter((record) => statusFromSla(record) === "breached").length,
    failed: records.flatMap((record) => record.communications || []).filter((communication) => communication.deliveryStatus === "failed" || communication.status === "failed").length,
  };
  return (
    <div className="stack">
      <section className="surface header hero-card">
        <p className="eyebrow">Response Inbox</p>
        <h1 className="page-title">صندوق پاسخگویی و SLA</h1>
        <p className="page-sub">مواردی که نیازمند پاسخ، پیگیری تحویل پیام یا کنترل SLA هستند. این صف از فیلدهای عملیاتی مکالمه استفاده می‌کند، نه فقط وضعیت رکورد.</p>
      </section>
      <section className="sla-dashboard">
        <div className="mini-stat"><b>{metrics.unread.toLocaleString("fa-IR")}</b><span>پیام خوانده‌نشده برای ادمین</span></div>
        <div className="mini-stat"><b>{metrics.near.toLocaleString("fa-IR")}</b><span>نزدیک breach</span></div>
        <div className="mini-stat"><b>{metrics.breached.toLocaleString("fa-IR")}</b><span>breach شده</span></div>
        <div className="mini-stat"><b>{metrics.failed.toLocaleString("fa-IR")}</b><span>ارسال ناموفق</span></div>
      </section>
      <SeniorResponseDashboard records={records} />
      <section className="surface panel">
        <div className="filter-row">
          {[
            ["all", "همه"],
            ["tickets", "تیکت"],
            ["requests", "درخواست"],
            ["reports", "گزارش"],
            ["refunds", "Refund"],
            ["sla", "SLA"],
            ["unread", "خوانده‌نشده"],
            ["breached", "Breach"],
          ].map(([id, label]) => <button key={id} type="button" className={cx("filter-chip", kind === id && "active")} onClick={() => setKind(id as typeof kind)}>{label}</button>)}
        </div>
        <div className="table-wrap compact-table">
          <table>
            <thead><tr><th>رکورد</th><th>آخرین پیام/درخواست کاربر</th><th>SLA</th><th>اولویت پاسخ</th><th>وضعیت خواندن</th><th>مسئول</th><th>اقدام</th></tr></thead>
            <tbody>{queue.map((record) => <tr key={record.id}>
              <td><Link href={`/admin/${record.section}/${encodeURIComponent(record.id)}`}><b>{record.title}</b><small>{getSection(record.section).label} · {record.id}</small></Link></td>
              <td>{lastUserFacingText(record) || record.nextStep}</td>
              <td><span className={cx("sla-pill", statusFromSla(record))}>{record.slaDueAt || (record.priority === "critical" ? "فوری" : "عادی")}</span></td>
              <td>{priorityLabels[record.responsePriority || record.priority]}</td>
              <td>{record.unreadByAdmin ? "خوانده‌نشده برای ادمین" : record.unreadByUser ? "منتظر خواندن کاربر" : "عادی"}</td>
              <td>{record.assignee}</td>
              <td><div className="footer-row"><Link className="mini-btn" href={`/admin/${record.section}/${encodeURIComponent(record.id)}`}>پاسخ</Link><PermissionButton role={role} action="mark_message_read" className="mini-btn" onClick={() => storeActions.markConversationRead(record.id)}>خوانده شد</PermissionButton><PermissionButton role={role} action="escalate_conversation" className="mini-btn" onClick={() => storeActions.escalateConversation(record.id, "support_lead", "ارجاع سریع از صندوق پاسخگویی")}>Escalate</PermissionButton></div></td>
            </tr>)}</tbody>
          </table>
          {!queue.length ? <div className="empty-state"><b>صندوق پاسخگویی خالی است</b><p>با این فیلتر مورد بی‌پاسخ یا نزدیک breach وجود ندارد. فیلتر را تغییر بده یا از جستجوی سراسری استفاده کن.</p></div> : null}
        </div>
      </section>
    </div>
  );
}
function ListView({ section, records, role, storeActions, globalQuery }: { section: AdminSection; records: AdminRecord[]; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; globalQuery: string }) {
  const [quick, setQuick] = useState<QuickFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [status, setStatus] = useState<AdminStatus | "all">("all");
  const [priority, setPriority] = useState<AdminPriority | "all">("all");
  const [risk, setRisk] = useState<AdminRecord["riskLevel"] | "all">("all");
  const [assignee, setAssignee] = useState("");
  const [bulkAssignee, setBulkAssignee] = useState("");
  const [bulkPriority, setBulkPriority] = useState<AdminPriority>("high");
  const [bulkTag, setBulkTag] = useState("");
  const [bulkMessage, setBulkMessage] = useState("");
  const [selected, setSelected] = useState<Set<string>>(() => new Set<string>());
  const source = recordsForSection(records, section);
  const assignees = Array.from(new Set(records.map((record) => record.assignee).filter(Boolean)));
  const filtered = useMemo(() => {
    const q = globalQuery.trim().toLowerCase();
    let list = source;
    if (q) list = list.filter((record) => `${record.title} ${record.summary} ${record.description} ${record.id} ${record.owner} ${record.assignee} ${record.tags.join(" ")}`.toLowerCase().includes(q));
    if (quick === "urgent") list = list.filter((record) => record.priority === "critical" || decisionScore(record) > 76);
    if (quick === "mine") list = list.filter(isAssignedToMe);
    if (quick === "risk") list = list.filter((record) => record.riskLevel === "زیاد" || record.riskLevel === "بحرانی" || record.priority === "critical");
    if (quick === "finance") list = list.filter((record) => isFinanceSection(record.section));
    if (quick === "waiting") list = list.filter((record) => ["pending", "needs_edit", "escalated"].includes(record.status));
    if (status !== "all") list = list.filter((record) => record.status === status);
    if (priority !== "all") list = list.filter((record) => record.priority === priority);
    if (risk !== "all") list = list.filter((record) => record.riskLevel === risk);
    if (assignee) list = list.filter((record) => record.assignee === assignee);
    return [...list].sort((a, b) => {
      if (sortKey === "score") return decisionScore(b) - decisionScore(a);
      return String(a[sortKey]).localeCompare(String(b[sortKey]), "fa");
    });
  }, [source, globalQuery, quick, status, priority, risk, assignee, sortKey]);
  function toggleSelected(id: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }
  const selectedIds: string[] = Array.from(selected).filter((id): id is string => filtered.some((record) => record.id === id));
  return (
    <div className="stack">
      <section className="surface header"><p className="eyebrow">{getSection(section).group}</p><h1 className="page-title">{getSection(section).label}</h1><p className="page-sub">لیست‌ها هم کارت دارند، هم نمای جدولی قابل مرتب‌سازی. انتخاب چندتایی و bulk action هم روی دیتای نمونه اعمال می‌شود.</p></section>
      {section === "users" ? <UserDirectoryPanel records={records} /> : null}
      <section className="surface panel list-tools">
        <div className="filters">{quickFilters.map((item) => <button key={item.id} type="button" className={cx("filter", quick === item.id && "active")} onClick={() => setQuick(item.id)}>{item.label}</button>)}</div>
        <div className="advanced-filters">
          <select className="field" value={status} onChange={(event) => setStatus(event.target.value as AdminStatus | "all")}><option value="all">همه وضعیت‌ها</option>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          <select className="field" value={priority} onChange={(event) => setPriority(event.target.value as AdminPriority | "all")}><option value="all">همه اولویت‌ها</option>{Object.entries(priorityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          <select className="field" value={risk} onChange={(event) => setRisk(event.target.value as AdminRecord["riskLevel"] | "all")}><option value="all">همه ریسک‌ها</option>{["کم", "متوسط", "زیاد", "بحرانی"].map((item) => <option key={item}>{item}</option>)}</select>
          <select className="field" value={assignee} onChange={(event) => setAssignee(event.target.value)}><option value="">همه مسئول‌ها</option>{assignees.map((item) => <option key={item}>{item}</option>)}</select>
          <div className="view-toggle"><button type="button" className={cx("filter", viewMode === "cards" && "active")} onClick={() => setViewMode("cards")}>کارت</button><button type="button" className={cx("filter", viewMode === "table" && "active")} onClick={() => setViewMode("table")}>جدول</button></div>
        </div>
        {selectedIds.length ? <div className="bulk-bar">
          <b>{selectedIds.length.toLocaleString("fa-IR")} آیتم انتخاب شده</b>
          <PermissionButton role={role} action="bulk_update" className="btn-purple" loading={storeActions.pendingKey.startsWith("bulk-")} onClick={() => storeActions.bulkUpdate(selectedIds, { assignee: roleLabels[role] }, "تخصیص گروهی به نقش فعال")}>تخصیص به من</PermissionButton>
          <PermissionButton role={role} action="bulk_update" className="btn-amber" loading={storeActions.pendingKey.startsWith("bulk-")} onClick={() => storeActions.bulkUpdate(selectedIds, { status: "needs_edit" }, "تغییر گروهی به نیازمند اصلاح")}>نیازمند اصلاح</PermissionButton>
          <select className="field compact-field" value={bulkPriority} onChange={(event) => setBulkPriority(event.target.value as AdminPriority)}>{Object.entries(priorityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          <PermissionButton role={role} action="bulk_update" className="btn-blue" loading={storeActions.pendingKey.startsWith("bulk-")} onClick={() => storeActions.bulkUpdate(selectedIds, { priority: bulkPriority }, `تغییر اولویت گروهی به ${priorityLabels[bulkPriority]}`)}>تغییر اولویت</PermissionButton>
          <select className="field compact-field" value={bulkAssignee} onChange={(event) => setBulkAssignee(event.target.value)}><option value="">انتخاب مسئول</option>{assignees.map((item) => <option key={item}>{item}</option>)}</select>
          <PermissionButton role={role} action="bulk_update" className="btn-soft" disabled={!bulkAssignee} loading={storeActions.pendingKey.startsWith("bulk-")} onClick={() => storeActions.bulkUpdate(selectedIds, { assignee: bulkAssignee }, `تخصیص گروهی به ${bulkAssignee}`)}>تخصیص به مسئول</PermissionButton>
          <input className="field compact-field" value={bulkTag} onChange={(event) => setBulkTag(event.target.value)} placeholder="تگ جدید" />
          <PermissionButton role={role} action="bulk_update" className="btn-green" disabled={!bulkTag.trim()} loading={storeActions.pendingKey.startsWith("bulk-tag-")} onClick={() => { if (storeActions.bulkAddTag(selectedIds, bulkTag, `افزودن تگ گروهی ${bulkTag}`)) setBulkTag(""); }}>افزودن تگ</PermissionButton>
          <input className="field compact-field bulk-message-field" value={bulkMessage} onChange={(event) => setBulkMessage(event.target.value)} placeholder="پیام گروهی کنترل‌شده" />
          <PermissionButton role={role} action="send_bulk_notification" className="btn-blue" disabled={!bulkMessage.trim()} loading={storeActions.pendingKey.startsWith("bulk-message-")} onClick={() => { if (storeActions.bulkSendMessage(selectedIds, bulkMessage, ["in_app"])) setBulkMessage(""); }}>ارسال پیام گروهی</PermissionButton>
          <PermissionButton role={role} action="export_data" className="btn-soft" loading={storeActions.pendingKey === "export"} onClick={storeActions.exportJson}>Export</PermissionButton>
          <button type="button" className="btn btn-soft" onClick={() => setSelected(new Set<string>())}>لغو انتخاب</button>
        </div> : null}
      </section>
      {viewMode === "table" ? <ListTable records={filtered} selected={selected} toggleSelected={toggleSelected} sortKey={sortKey} setSortKey={setSortKey} /> : <div className="record-list">{filtered.map((record) => <div className="selectable-card" key={record.id}><label className="select-pill"><input type="checkbox" checked={selected.has(record.id)} onChange={() => toggleSelected(record.id)} /> انتخاب</label><RecordCard record={record} /></div>)}</div>}
    </div>
  );
}

function EditableRecordBasics({ record, role, storeActions, dirtySignal }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; dirtySignal: (dirty: boolean) => void }) {
  const [base, setBase] = useState<RecordEditor>(() => toEditor(record));
  const [editor, setEditor] = useState<RecordEditor>(() => toEditor(record));
  const dirty = editorChanged(base, editor);
  useEffect(() => { const next = toEditor(record); setBase(next); setEditor(next); }, [record.id]);
  useEffect(() => dirtySignal(dirty), [dirty, dirtySignal]);
  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (!dirty) return;
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "s" && (event.ctrlKey || event.metaKey) && dirty) {
        event.preventDefault();
        save();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
  function setField<K extends keyof RecordEditor>(key: K, value: RecordEditor[K]) {
    setEditor((current) => ({ ...current, [key]: value }));
  }
  const canEditFinanceField = role === "super" || role === "finance";
  const canEditRiskField = role === "super" || role === "content";
  const canEditStatusField = role === "super" || (role === "finance" && ["payments", "refunds", "settlements", "orders", "manual_orders"].includes(record.section)) || (role === "content" && ["products", "needs", "hamrahi", "reports"].includes(record.section)) || (role === "support" && ["tickets", "users", "manual_users"].includes(record.section));
  function save() {
    const reason = "ویرایش فیلدهای اصلی رکورد";
    const ok = storeActions.patchRecord(record.id, {
      title: editor.title,
      summary: editor.summary,
      description: editor.description,
      owner: editor.owner,
      assignee: editor.assignee,
      category: editor.category,
      amount: canEditFinanceField ? editor.amount : record.amount,
      progress: canEditFinanceField ? Number(editor.progress) || 0 : record.progress,
      status: canEditStatusField ? editor.status : record.status,
      priority: editor.priority,
      riskLevel: canEditRiskField ? editor.riskLevel : record.riskLevel,
      tags: splitList(editor.tags),
      riskFlags: canEditRiskField ? splitList(editor.riskFlags) : record.riskFlags,
      nextStep: editor.nextStep,
    }, reason, "note");
    if (ok) setBase(editor);
  }
  return (
    <section className="surface panel">
      <div className="panel-head"><div><h2 className="panel-title">ویرایش فیلدهای اصلی</h2><p className="panel-sub">اسم، توضیحات، قیمت، وضعیت، اولویت، مسئول و قدم بعدی واقعاً ذخیره می‌شوند.</p></div>{dirty ? <span className="dirty-chip">تغییر ذخیره‌نشده</span> : <span className="chip">ذخیره‌شده</span>}</div>
      <div className="edit-grid">
        <label>عنوان<input className="field" value={editor.title} onChange={(event) => setField("title", event.target.value)} /></label>
        <label>مالک<input className="field" value={editor.owner} onChange={(event) => setField("owner", event.target.value)} /></label>
        <label>مسئول<input className="field" value={editor.assignee} onChange={(event) => setField("assignee", event.target.value)} /></label>
        <label>دسته<input className="field" value={editor.category} onChange={(event) => setField("category", event.target.value)} /></label>
        <label>مبلغ/قیمت<input className="field" disabled={!canEditFinanceField} title={!canEditFinanceField ? "فقط نقش مالی یا ارشد می‌تواند این فیلد را تغییر دهد." : undefined} value={editor.amount} onChange={(event) => setField("amount", event.target.value)} /></label>
        <label>پیشرفت<input className="field" disabled={!canEditFinanceField} title={!canEditFinanceField ? "فقط نقش مالی یا ارشد می‌تواند این فیلد را تغییر دهد." : undefined} type="number" value={editor.progress} onChange={(event) => setField("progress", event.target.value)} /></label>
        <label>وضعیت<select className="field" disabled={!canEditStatusField} title={!canEditStatusField ? "این نقش اجازه تغییر وضعیت این بخش را ندارد." : undefined} value={editor.status} onChange={(event) => setField("status", event.target.value as AdminStatus)}>{Object.entries(statusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>اولویت<select className="field" value={editor.priority} onChange={(event) => setField("priority", event.target.value as AdminPriority)}>{Object.entries(priorityLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>ریسک<select className="field" disabled={!canEditRiskField} title={!canEditRiskField ? "فقط نقش محتوا یا ارشد می‌تواند ریسک را ویرایش کند." : undefined} value={editor.riskLevel} onChange={(event) => setField("riskLevel", event.target.value as AdminRecord["riskLevel"])}>{["کم", "متوسط", "زیاد", "بحرانی"].map((item) => <option key={item}>{item}</option>)}</select></label>
        <label className="wide">خلاصه<textarea className="textarea" value={editor.summary} onChange={(event) => setField("summary", event.target.value)} /></label>
        <label className="wide">توضیحات<textarea className="textarea" value={editor.description} onChange={(event) => setField("description", event.target.value)} /></label>
        <label className="wide">قدم بعدی<textarea className="textarea" value={editor.nextStep} onChange={(event) => setField("nextStep", event.target.value)} /></label>
        <label className="wide">تگ‌ها<input className="field" value={editor.tags} onChange={(event) => setField("tags", event.target.value)} /></label>
        <label className="wide">پرچم‌های ریسک<input className="field" disabled={!canEditRiskField} title={!canEditRiskField ? "فقط نقش محتوا یا ارشد می‌تواند پرچم ریسک را ویرایش کند." : undefined} value={editor.riskFlags} onChange={(event) => setField("riskFlags", event.target.value)} /></label>
      </div>
      <div className="footer-row"><PermissionButton role={role} action="edit_record" className="btn-purple" loading={storeActions.pendingKey === `record-${record.id}`} onClick={save} disabled={!dirty}>ذخیره تغییرات</PermissionButton><button type="button" className="btn btn-soft" disabled={!dirty} onClick={() => setEditor(base)}>لغو تغییرات</button></div>
    </section>
  );
}

function ContentEditor({ record, role, storeActions, openConfirm }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void }) {
  const [newKey, setNewKey] = useState("");
  const [newValue, setNewValue] = useState("");
  const entries = Object.entries(record.content || {});
  return (
    <section className="surface panel">
      <div className="panel-head"><div><h2 className="panel-title">ویرایش محتوای اختصاصی</h2><p className="panel-sub">برای محصول یعنی عنوان محتوا، توضیح کوتاه، توضیح کامل، قیمت، روش خرید و هر فیلد دلخواه.</p></div></div>
      <div className="content-grid">
        {entries.map(([key, value]) => <div className="info editable-info" key={key}><small>{key}</small><textarea className="textarea mini-area" defaultValue={stringifyValue(value)} onBlur={(event) => event.target.value !== stringifyValue(value) && storeActions.patchContent(record.id, key, event.target.value)} /><div className="row-actions"><PermissionButton role={role} action="edit_record" className="btn-soft" onClick={() => storeActions.patchContent(record.id, key, stringifyValue(value))}>ثبت دوباره</PermissionButton><PermissionButton role={role} action="delete_nested" className="btn-rose" onClick={() => openConfirm({ title: `حذف فیلد ${key}`, body: "این فیلد از محتوای رکورد حذف می‌شود.", impact: ["روی localStorage اعمال می‌شود", "در لاگ ثبت می‌شود", "با Undo قابل برگشت است"], action: "delete_nested", danger: true, onConfirm: (reason) => storeActions.removeContent(record.id, key, reason) })}>حذف</PermissionButton></div></div>)}
      </div>
      <div className="add-field-box"><input className="field" value={newKey} onChange={(event) => setNewKey(event.target.value)} placeholder="نام فیلد جدید" /><input className="field" value={newValue} onChange={(event) => setNewValue(event.target.value)} placeholder="مقدار" /><PermissionButton role={role} action="edit_record" className="btn-green" onClick={() => { if (storeActions.appendContent(record.id, newKey, newValue)) { setNewKey(""); setNewValue(""); } }}>افزودن فیلد</PermissionButton></div>
    </section>
  );
}

const nestedGroups: Array<{ key: keyof AdminRecord; label: string; hint: string }> = [
  { key: "media", label: "تصاویر و رسانه", hint: "تصویر اصلی، گالری، بنر، OG، رسید یا قرارداد" },
  { key: "comments", label: "کامنت‌ها", hint: "انتشار، مخفی‌سازی، حذف و ویرایش متن" },
  { key: "reports", label: "گزارش‌ها", hint: "نوع گزارش، اولویت و وضعیت رسیدگی" },
  { key: "requests", label: "درخواست‌های کاربران", hint: "درخواست خرید، قیمت، تماس، پشتیبانی یا refund" },
  { key: "messages", label: "Thread پیام‌ها", hint: "پیام کاربر، سازنده، ادمین و یادداشت داخلی" },
  { key: "evidence", label: "مدارک و پیوست‌ها", hint: "مدرک احراز، رسید، قرارداد و milestone" },
  { key: "gifts", label: "هدیه‌های همراهی", hint: "مبلغ، ظرفیت، وضعیت و تحویل" },
  { key: "milestones", label: "Milestoneها", hint: "درصد، مدرک و وضعیت آزادسازی" },
  { key: "manualOrders", label: "سفارش‌های دستی", hint: "سفارش، مبلغ، روش پرداخت و وضعیت" },
  { key: "orderApprovals", label: "تأیید سفارش", hint: "بررسی رسید و ارسال برای انجام" },
  { key: "revisions", label: "نسخه‌ها و Diff", hint: "قبل/بعد تغییرات و rollback" },
  { key: "communications", label: "ارتباطات کاربر", hint: "پیام‌های ارسال‌شده، کانال‌ها و وضعیت تحویل" },
  { key: "notifications", label: "اعلان‌ها", hint: "متن، کانال، وضعیت ارسال و retry" },
  { key: "submissionForms", label: "فرم‌های ثبت‌شده", hint: "فیلدبه‌فیلد، نقص‌ها و پیام اصلاح" },
  { key: "fileReviews", label: "File Review", hint: "دانلود، رد، تأیید یا درخواست جایگزین" },
  { key: "fraudSignals", label: "ضدتقلب", hint: "امتیاز ریسک و اقدام پیشنهادی" },
  { key: "roleRules", label: "نقش‌ها و RBAC", hint: "قوانین نقش و دسترسی" },
  { key: "financePolicies", label: "تنظیمات مالی", hint: "کارمزد، سقف‌ها و قواعد تسویه" },
  { key: "mvpFunnels", label: "قیف MVP", hint: "مراحل، ریزش و اقدام بعدی" },
];


const mediaKindLabels: Record<string, string> = {
  cover: "تصویر اصلی",
  gallery: "گالری",
  banner: "بنر",
  og: "اشتراک‌گذاری",
  demo: "ویدئو / دمو",
  receipt: "رسید",
  contract: "قرارداد",
};

const mediaStatusLabels: Record<string, string> = {
  pending: "در انتظار بررسی",
  approved: "تأیید شده",
  rejected: "رد شده",
  needs_real_image: "نیازمند تصویر واقعی",
  suspicious: "مشکوک",
  hidden: "مخفی",
};

function isVideoMedia(item: Record<string, unknown>) {
  const url = String(item.url || "").toLowerCase();
  const title = String(item.title || "").toLowerCase();
  return String(item.kind || "") === "demo" || /\.(mp4|webm|mov|m4v)(\?|$)/.test(url) || title.includes("video") || title.includes("وید");
}

function isMediaActionNeeded(item: Record<string, unknown>) {
  return ["pending", "needs_real_image", "suspicious", "rejected"].includes(String(item.status || "")) || Number(item.reportedCount || 0) > 0 || Boolean((item.riskFlags as string[] | undefined)?.length);
}

function mediaStatusTone(status: string) {
  if (status === "approved") return "success";
  if (status === "hidden" || status === "rejected") return "danger";
  if (status === "suspicious" || status === "needs_real_image") return "amber";
  return "info";
}

function mediaActionSummary(records: AdminRecord[]) {
  const items = records.flatMap((record) => (record.media || []).map((media) => ({ record, media: media as unknown as Record<string, unknown> })));
  return {
    total: items.length,
    pending: items.filter((item) => String(item.media.status) === "pending").length,
    realImage: items.filter((item) => String(item.media.status) === "needs_real_image").length,
    suspicious: items.filter((item) => String(item.media.status) === "suspicious" || Number(item.media.reportedCount || 0) > 0).length,
    videos: items.filter((item) => isVideoMedia(item.media)).length,
  };
}

function MediaPreview({ item }: { item: Record<string, unknown> }) {
  const [failed, setFailed] = useState(false);
  const url = String(item.url || "");
  if (!url || failed) {
    return <div className="media-preview placeholder"><b>{isVideoMedia(item) ? "ویدئو" : "تصویر"}</b><span>پیش‌نمایش در دسترس نیست</span></div>;
  }
  if (isVideoMedia(item)) {
    return <video className="media-preview" src={url} controls onError={() => setFailed(true)} />;
  }
  return <img className="media-preview" src={url} alt={String(item.title || "رسانه")} onError={() => setFailed(true)} />;
}

function MediaEditorCard({ record, item, role, storeActions, openConfirm, compact = false }: { record: AdminRecord; item: Record<string, unknown>; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void; compact?: boolean }) {
  const id = String(item.id || "");
  const [draft, setDraft] = useState({
    title: String(item.title || ""),
    url: String(item.url || ""),
    source: String(item.source || ""),
    note: String(item.note || ""),
    kind: String(item.kind || "gallery"),
    status: String(item.status || "pending"),
  });
  const hasChanges = draft.title !== String(item.title || "") || draft.url !== String(item.url || "") || draft.source !== String(item.source || "") || draft.note !== String(item.note || "") || draft.kind !== String(item.kind || "gallery") || draft.status !== String(item.status || "pending");
  const actionReason = (label: string) => `${label} رسانه ${id} در ${record.id}`;
  return (
    <article className={cx("media-card", compact && "compact", isMediaActionNeeded(item) && "needs-action")}>
      <MediaPreview item={{ ...item, ...draft }} />
      <div className="media-card-body">
        <div className="media-card-head">
          <div><b>{draft.title || id}</b><small>{record.title} · {id}</small></div>
          <span className={cx("status-pill", mediaStatusTone(draft.status))}>{mediaStatusLabels[draft.status] || draft.status}</span>
        </div>
        <div className="media-edit-grid">
          <label>عنوان<input className="field" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
          <label>نوع<select className="field" value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value })}>{Object.entries(mediaKindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>وضعیت<select className="field" value={draft.status} onChange={(event) => setDraft({ ...draft, status: event.target.value })}>{Object.entries(mediaStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>منبع<input className="field" value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} /></label>
          <label className="wide">آدرس فایل / تصویر / ویدئو<input className="field" value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })} /></label>
          <label className="wide">یادداشت بررسی<textarea className="textarea mini-area" value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
        </div>
        <div className="media-meta-row">
          <span>{mediaKindLabels[draft.kind] || draft.kind}</span>
          <span>{isVideoMedia({ ...item, ...draft }) ? "ویدئو/دمو" : "تصویر"}</span>
          <span>{Number(item.reportedCount || 0).toLocaleString("fa-IR")} گزارش</span>
          {Array.isArray(item.riskFlags) && item.riskFlags.length ? <span>{item.riskFlags.join("، ")}</span> : null}
        </div>
        <div className="row-actions media-actions">
          <PermissionButton role={role} action="edit_nested" className="btn-purple" disabled={!hasChanges} loading={storeActions.pendingKey === `nested-${record.id}-media-${id}`} onClick={() => storeActions.patchNested(record.id, "media", id, draft, actionReason("ویرایش"), "media", "edit_nested")}>ذخیره رسانه</PermissionButton>
          <PermissionButton role={role} action="approve_media" className="btn-green" onClick={() => storeActions.patchNested(record.id, "media", id, { status: "approved", note: "توسط ادمین تأیید شد" }, actionReason("تأیید"), "media", "approve_media")}>تأیید</PermissionButton>
          <PermissionButton role={role} action="approve_media" className="btn-amber" onClick={() => storeActions.patchNested(record.id, "media", id, { status: "needs_real_image", note: "نیاز به تصویر/ویدئوی واقعی‌تر" }, actionReason("درخواست تصویر واقعی"), "media", "approve_media")}>درخواست تصویر واقعی</PermissionButton>
          <PermissionButton role={role} action="approve_media" className="btn-soft" onClick={() => storeActions.patchNested(record.id, "media", id, { status: "suspicious", note: "برای بررسی بیشتر علامت‌گذاری شد" }, actionReason("علامت مشکوک"), "media", "approve_media")}>مشکوک</PermissionButton>
          <PermissionButton role={role} action="edit_nested" className="btn-soft" onClick={() => storeActions.patchNested(record.id, "media", id, { kind: "cover" }, actionReason("انتخاب به عنوان تصویر اصلی"), "media", "edit_nested")}>تصویر اصلی</PermissionButton>
          <PermissionButton role={role} action="edit_nested" className="btn-soft" onClick={() => storeActions.patchNested(record.id, "media", id, { kind: "demo" }, actionReason("ثبت به عنوان ویدئو/دمو"), "media", "edit_nested")}>ویدئو/دمو</PermissionButton>
          <PermissionButton role={role} action="approve_media" className="btn-rose" onClick={() => openConfirm({ title: "رد یا مخفی‌سازی رسانه", body: `رسانه ${draft.title || id} از رکورد ${record.title} رد یا مخفی می‌شود.`, impact: ["وضعیت رسانه تغییر می‌کند", "در لاگ تصمیمات ثبت می‌شود", "در صفحه محصول دیگر نباید به‌عنوان رسانه معتبر استفاده شود"], action: "media", danger: true, requiresPublicReason: true, onConfirm: (reason) => storeActions.patchNested(record.id, "media", id, { status: "rejected", note: reason }, actionReason("رد"), "media", "approve_media") })}>رد</PermissionButton>
        </div>
      </div>
    </article>
  );
}

function AddMediaForm({ records, role, storeActions }: { records: AdminRecord[]; role: AdminRole; storeActions: ReturnType<typeof useAdminStore> }) {
  const mediaOwners = records.filter((record) => Array.isArray(record.media));
  const [draft, setDraft] = useState({ recordId: mediaOwners[0]?.id || "", title: "", url: "", kind: "gallery", source: "آپلود ادمین", note: "" });
  function submit() {
    if (!draft.recordId || !draft.title.trim() || !draft.url.trim()) return;
    storeActions.appendNested(draft.recordId, "media", { id: `MED-${Date.now()}`, title: draft.title.trim(), kind: draft.kind, url: draft.url.trim(), source: draft.source.trim() || "آپلود ادمین", status: "pending", reportedCount: 0, riskFlags: [], note: draft.note.trim() || "افزوده‌شده توسط ادمین" }, "افزودن تصویر/ویدئو توسط ادمین");
    setDraft({ ...draft, title: "", url: "", note: "" });
  }
  return (
    <section className="surface panel add-media-panel">
      <div className="panel-head"><div><h2 className="panel-title">افزودن تصویر یا ویدئو</h2><p className="panel-sub">ادمین می‌تواند برای محصول، همراهی یا هر رکورد دارای رسانه، تصویر/ویدئو اضافه کند؛ فعلاً روی دیتای تمپلیت ذخیره می‌شود.</p></div></div>
      <div className="add-media-grid">
        <label>رکورد<select className="field" value={draft.recordId} onChange={(event) => setDraft({ ...draft, recordId: event.target.value })}>{mediaOwners.map((record) => <option key={record.id} value={record.id}>{record.title} · {record.id}</option>)}</select></label>
        <label>عنوان<input className="field" value={draft.title} onChange={(event) => setDraft({ ...draft, title: event.target.value })} /></label>
        <label>نوع<select className="field" value={draft.kind} onChange={(event) => setDraft({ ...draft, kind: event.target.value })}>{Object.entries(mediaKindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <label>منبع<input className="field" value={draft.source} onChange={(event) => setDraft({ ...draft, source: event.target.value })} /></label>
        <label className="wide">آدرس فایل<input className="field" value={draft.url} onChange={(event) => setDraft({ ...draft, url: event.target.value })} placeholder="/images/... یا /videos/..." /></label>
        <label className="wide">یادداشت<textarea className="textarea mini-area" value={draft.note} onChange={(event) => setDraft({ ...draft, note: event.target.value })} /></label>
      </div>
      <div className="footer-row"><PermissionButton role={role} action="edit_nested" className="btn-green" disabled={!draft.recordId || !draft.title.trim() || !draft.url.trim()} loading={storeActions.pendingKey.startsWith("append-")} onClick={submit}>افزودن رسانه</PermissionButton></div>
    </section>
  );
}

function MediaAccessCenter({ records, role, storeActions, openConfirm }: { records: AdminRecord[]; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void }) {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [kind, setKind] = useState("all");
  const [onlyAction, setOnlyAction] = useState(true);
  const summary = mediaActionSummary(records);
  const allItems = records.flatMap((record) => (record.media || []).map((media) => ({ record, media: media as unknown as Record<string, unknown> })));
  const filtered = allItems.filter(({ record, media }) => {
    const text = `${record.title} ${record.id} ${media.title || ""} ${media.url || ""} ${media.source || ""} ${media.note || ""}`.toLowerCase();
    return (!query.trim() || text.includes(query.trim().toLowerCase())) && (status === "all" || String(media.status || "") === status) && (kind === "all" || (kind === "video" ? isVideoMedia(media) : String(media.kind || "") === kind)) && (!onlyAction || isMediaActionNeeded(media));
  });
  return (
    <div className="stack media-center">
      <section className="surface header media-header">
        <p className="eyebrow">Media Operations</p>
        <h1 className="page-title">مرکز تصاویر و ویدئوها</h1>
        <p className="page-sub">اینجا ادمین به رسانه‌های محصول، همراهی و رکوردهای دیگر دسترسی مستقیم دارد: پیش‌نمایش، ویرایش، تأیید، رد، درخواست تصویر واقعی، علامت‌گذاری مشکوک، انتخاب تصویر اصلی و افزودن ویدئو/تصویر جدید.</p>
      </section>
      <div className="media-kpi-grid">
        <div><small>کل رسانه‌ها</small><b>{summary.total.toLocaleString("fa-IR")}</b></div>
        <div><small>در انتظار بررسی</small><b>{summary.pending.toLocaleString("fa-IR")}</b></div>
        <div><small>نیازمند تصویر واقعی</small><b>{summary.realImage.toLocaleString("fa-IR")}</b></div>
        <div><small>مشکوک/گزارش‌دار</small><b>{summary.suspicious.toLocaleString("fa-IR")}</b></div>
        <div><small>ویدئو/دمو</small><b>{summary.videos.toLocaleString("fa-IR")}</b></div>
      </div>
      <AddMediaForm records={records} role={role} storeActions={storeActions} />
      <section className="surface panel">
        <div className="panel-head"><div><h2 className="panel-title">صف بررسی رسانه</h2><p className="panel-sub">رسانه‌های مشکل‌دار به‌صورت پیش‌فرض نمایش داده می‌شوند؛ برای دیدن همه، فیلتر «فقط نیازمند اقدام» را خاموش کن.</p></div><label className="toggle-chip"><input type="checkbox" checked={onlyAction} onChange={(event) => setOnlyAction(event.target.checked)} /> فقط نیازمند اقدام</label></div>
        <div className="media-filter-row">
          <input className="field" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="جستجو در عنوان، URL، منبع یا رکورد…" />
          <select className="field" value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">همه وضعیت‌ها</option>{Object.entries(mediaStatusLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
          <select className="field" value={kind} onChange={(event) => setKind(event.target.value)}><option value="all">همه انواع</option><option value="video">فقط ویدئو/دمو</option>{Object.entries(mediaKindLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
        </div>
        <div className="media-card-grid">
          {filtered.map(({ record, media }) => <MediaEditorCard key={`${record.id}-${media.id}`} record={record} item={media} role={role} storeActions={storeActions} openConfirm={openConfirm} />)}
        </div>
        {!filtered.length ? <div className="empty-state rich-empty"><b>رسانه‌ای با این فیلتر پیدا نشد</b><p>فیلتر «فقط نیازمند اقدام» را خاموش کن یا از فرم بالا تصویر/ویدئوی جدید اضافه کن.</p></div> : null}
      </section>
    </div>
  );
}

function RecordMediaPanel({ record, role, storeActions, openConfirm }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void }) {
  return (
    <section className="surface panel record-media-panel">
      <div className="panel-head"><div><h2 className="panel-title">مدیریت تصاویر و ویدئوهای همین رکورد</h2><p className="panel-sub">برای محصول، ادمین می‌تواند تصویر اصلی، گالری، بنر، OG و ویدئوی دمو را جداگانه ببیند و اصلاح کند.</p></div><Link className="btn btn-soft" href="/admin/media">مرکز همه رسانه‌ها</Link></div>
      <div className="media-card-grid single-record">
        {(record.media || []).map((media) => <MediaEditorCard key={media.id} record={record} item={media as unknown as Record<string, unknown>} role={role} storeActions={storeActions} openConfirm={openConfirm} compact />)}
      </div>
      {!(record.media || []).length ? <div className="empty-state rich-empty"><b>برای این رکورد رسانه‌ای ثبت نشده</b><p>از مرکز همه رسانه‌ها، تصویر یا ویدئو اضافه کن و آن را به همین رکورد وصل کن.</p></div> : null}
    </section>
  );
}

function NestedEditor({ record, role, storeActions, openConfirm }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void }) {
  const [onlyActionable, setOnlyActionable] = useState(false);
  const actionableCount = nestedGroups.reduce((sum, group) => {
    const list = record[group.key];
    if (!Array.isArray(list)) return sum;
    return sum + (list as unknown as Record<string, unknown>[]).filter(hasNestedActionNeeded).length;
  }, 0);
  return (
    <section className="surface panel">
      <div className="panel-head"><div><h2 className="panel-title">زیرآیتم‌ها و دسترسی‌های عملیاتی</h2><p className="panel-sub">هر بخش collapsible است؛ می‌توانی فقط موارد نیازمند اقدام را ببینی.</p></div><label className="toggle-chip"><input type="checkbox" checked={onlyActionable} onChange={(event) => setOnlyActionable(event.target.checked)} /> فقط نیازمند اقدام <b>{actionableCount.toLocaleString("fa-IR")}</b></label></div>
      <div className="accordion-stack">
        {nestedGroups.map((group) => {
          const list = record[group.key];
          if (!Array.isArray(list) || list.length === 0) return null;
          const typedList = list as unknown as Record<string, unknown>[];
          const filteredList = onlyActionable ? typedList.filter(hasNestedActionNeeded) : typedList;
          if (onlyActionable && filteredList.length === 0) return null;
          return <NestedGroup key={String(group.key)} record={record} groupKey={group.key} label={group.label} hint={group.hint} list={filteredList} totalCount={typedList.length} role={role} storeActions={storeActions} openConfirm={openConfirm} />;
        })}
      </div>
    </section>
  );
}


function InlineNestedReply({ record, item, groupKey, role, storeActions }: { record: AdminRecord; item: Record<string, unknown>; groupKey: keyof AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore> }) {
  const id = String(item.id || "");
  const isReport = groupKey === "reports";
  const isRequest = groupKey === "requests";
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState(isReport ? "گزارش شما بررسی شد و نتیجه رسیدگی ثبت شد." : String(item.body || record.publicResponseTemplate || ""));
  const [privateNote, setPrivateNote] = useState("");
  if (!isReport && !isRequest) return null;
  const subject = isReport ? `نتیجه گزارش ${id}` : `پاسخ به درخواست ${id}`;
  return (
    <div className="inline-reply">
      <PermissionButton role={role} action={isReport ? "send_report_result" : "send_support_reply"} className={isReport ? "btn-blue" : "btn-green"} onClick={() => setOpen((value) => !value)}>{open ? "بستن فرم پاسخ" : isReport ? "پاسخ گزارش‌دهنده" : "پاسخ به درخواست"}</PermissionButton>
      {open ? (
        <div className="inline-reply-box">
          <label className="label">متن قابل نمایش به کاربر</label>
          <textarea className="textarea mini-area" value={body} onChange={(event) => setBody(event.target.value)} placeholder="متن پاسخ عمومی…" />
          <label className="label">یادداشت خصوصی <small>اختیاری</small></label>
          <input className="field" value={privateNote} onChange={(event) => setPrivateNote(event.target.value)} placeholder="یادداشت داخلی برای تیم" />
          <div className="footer-row">
            <PermissionButton role={role} action={isReport ? "send_report_result" : "send_support_reply"} className="btn-green" disabled={!body.trim()} loading={storeActions.pendingKey === `send-message-${record.id}`} onClick={() => {
              const statusPatch = isReport ? { status: "resolved", lastAdminReplyAt: nowFa(), unreadByUser: true, unreadByAdmin: false, publicResponse: body } : { status: "answered", lastAdminReplyAt: nowFa(), unreadByUser: true, unreadByAdmin: false, publicResponse: body };
              const intent = isReport ? "report_result" : "request_reply";
              if (storeActions.sendUserCommunication(record.id, { body, audience: "user", channels: ["in_app"], subject, publicReason: body, privateNote: privateNote || `پاسخ به ${id}`, intent, reportOutcome: isReport ? "گزارش بررسی و نتیجه ثبت شد" : undefined })) {
                storeActions.patchNested(record.id, groupKey, id, statusPatch, `${isReport ? "گزارش" : "درخواست"} ${id} پاسخ داده شد`, isReport ? "report" : "request", "edit_nested");
                setOpen(false);
              }
            }}>ارسال پاسخ و تغییر وضعیت</PermissionButton>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function NestedGroup({ record, groupKey, label, hint, list, totalCount, role, storeActions, openConfirm }: { record: AdminRecord; groupKey: keyof AdminRecord; label: string; hint: string; list: Record<string, unknown>[]; totalCount: number; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void }) {
  const [newTitle, setNewTitle] = useState("");
  return (
    <details className="nested-group" open={list.length <= 3}>
      <summary><span><b>{label}</b><small>{hint}</small></span><i>{list.length.toLocaleString("fa-IR")} / {totalCount.toLocaleString("fa-IR")}</i></summary>
      <div className="nested-list">
        {list.map((item) => {
          const id = String(item.id || `${groupKey}-${Math.random()}`);
          const editable = Object.entries(item).filter(([key, value]) => key !== "id" && (typeof value === "string" || typeof value === "number" || typeof value === "boolean"));
          return (
            <div className="nested-card" key={id}>
              <div className="nested-head"><b>{String(item.title || item.name || item.label || item.body || item.id)}</b><span>{id}</span></div>
              <div className="nested-edit-grid">
                {editable.slice(0, 10).map(([key, value]) => <label key={key}>{key}<input className="field" defaultValue={stringifyValue(value)} onBlur={(event) => event.target.value !== stringifyValue(value) && storeActions.patchNested(record.id, groupKey, id, { [key]: parseLikeOriginal(event.target.value, value) }, `ویرایش ${label}: ${key}`)} /></label>)}
              </div>
              <div className="row-actions">
                <PermissionButton role={role} action="edit_nested" className="btn-soft" loading={storeActions.pendingKey === `nested-${record.id}-${String(groupKey)}-${id}`} onClick={() => storeActions.patchNested(record.id, groupKey, id, { updatedAt: "همین حالا" }, `به‌روزرسانی ${label}`)}>ثبت تغییر</PermissionButton>
                <InlineNestedReply record={record} item={item} groupKey={groupKey} role={role} storeActions={storeActions} />
                <PermissionButton role={role} action="delete_nested" className="btn-rose" onClick={() => openConfirm({ title: `حذف از ${label}`, body: "این زیرآیتم حذف می‌شود.", impact: ["در رکورد اصلی اعمال می‌شود", "در audit ثبت می‌شود", "Undo در toast فعال است"], action: "delete_nested", danger: true, onConfirm: (reason) => storeActions.removeNested(record.id, groupKey, id, reason) })}>حذف</PermissionButton>
              </div>
            </div>
          );
        })}
      </div>
      <div className="add-field-box"><input className="field" value={newTitle} onChange={(event) => setNewTitle(event.target.value)} placeholder={`افزودن آیتم جدید به ${label}`} /><PermissionButton role={role} action="edit_nested" className="btn-green" loading={storeActions.pendingKey === `append-${record.id}-${String(groupKey)}`} onClick={() => { const title = newTitle.trim(); if (!title) return; storeActions.appendNested(record.id, groupKey, { id: `${String(groupKey).toUpperCase()}-${Date.now()}`, title, status: "pending", note: "افزوده‌شده توسط ادمین" }, `افزودن آیتم به ${label}`); setNewTitle(""); }}>افزودن</PermissionButton></div>
    </details>
  );
}




function ActionOutcomeCard({ record, logs, role, storeActions, onQuickReply, onOfficialDecision, onEscalate }: { record: AdminRecord; logs: AdminDecisionLog[]; role?: AdminRole; storeActions?: ReturnType<typeof useAdminStore>; onQuickReply?: () => void; onOfficialDecision?: () => void; onEscalate?: () => void }) {
  const { latestLog, latestCommunication, latestVisibleMessage, outcome } = latestActionOutcome(record, logs);
  const hasOutcome = Boolean(latestLog || latestCommunication || latestVisibleMessage);
  const notified = latestCommunication?.recipient || latestVisibleMessage?.to || (record.unreadByUser ? record.owner : "هنوز مخاطبی مطلع نشده");
  const deliveryText = outcome.total ? `${outcome.delivered}/${outcome.total} تحویل · ${outcome.read} خوانده · ${outcome.failed} خطا` : "بدون ارسال";
  const nextAction = record.needsAdminReply ? "ادمین باید پاسخ بدهد" : record.unreadByUser ? "منتظر خواندن کاربر" : record.unreadByAdmin ? "پیام کاربر خوانده‌نشده" : record.nextStep;
  const outcomeTone = outcome.failed ? "danger" : outcome.read ? "success" : outcome.delivered ? "info" : outcome.queued ? "amber" : "muted";
  const latestCommunicationId = latestCommunication?.id;
  const changedText = latestLog ? `${latestLog.from || "—"} ← ${latestLog.to || latestLog.action}` : statusLabels[record.status];
  const lastPublicBody = latestVisibleMessage?.body || latestCommunication?.body || "هنوز پیام قابل نمایش به کاربر ثبت نشده است.";
  const publicReadState = outcome.read ? "کاربر پیام را خوانده" : outcome.delivered ? "تحویل شده؛ هنوز خوانده نشده" : outcome.failed ? "ارسال ناموفق؛ پیگیری لازم است" : outcome.queued ? "در صف ارسال" : "اطلاع‌رسانی تازه‌ای وجود ندارد";
  const outcomeChips = [
    { label: "ثبت تغییر", value: latestLog ? latestLog.actor : record.assignee, done: Boolean(latestLog) },
    { label: "اطلاع‌رسانی", value: notified, done: Boolean(latestVisibleMessage || latestCommunication) },
    { label: "تحویل", value: deliveryText, done: outcome.delivered > 0, danger: outcome.failed > 0 },
    { label: "قدم بعدی", value: nextAction, done: !record.needsAdminReply && !record.unreadByAdmin, danger: record.needsAdminReply || record.unreadByAdmin },
  ];

  const preferredActionMode: "reply" | "decision" | "escalate" | "delivery" = record.section === "refunds" || record.section === "reports" ? "decision" : record.needsAdminReply || record.unreadByAdmin ? "reply" : outcome.failed ? "delivery" : "reply";
  const [actionMode, setActionMode] = useState<"reply" | "decision" | "escalate" | "delivery" | null>(preferredActionMode);
  const [inlineReply, setInlineReply] = useState(record.publicResponseTemplate && record.publicResponseTemplate !== "—" ? record.publicResponseTemplate : "");
  const [inlineDecisionText, setInlineDecisionText] = useState(record.publicResponseTemplate && record.publicResponseTemplate !== "—" ? record.publicResponseTemplate : "");
  const [inlinePrivateNote, setInlinePrivateNote] = useState("");
  const [inlineRefundAmount, setInlineRefundAmount] = useState(record.amount || "");
  const [inlineRefundDecision, setInlineRefundDecision] = useState<"approved" | "rejected" | "partial" | "need_evidence">("approved");
  const [inlineReportOutcome, setInlineReportOutcome] = useState("گزارش بررسی شد و اقدام لازم انجام شد.");
  const [inlineEscalationTarget, setInlineEscalationTarget] = useState<"support_lead" | "finance" | "content" | "trust" | "arbitration" | "super">("support_lead");
  const [inlineEscalationReason, setInlineEscalationReason] = useState("");

  function runInlineReply() {
    if (!storeActions || !inlineReply.trim()) return;
    const sent = storeActions.sendUserCommunication(record.id, {
      body: inlineReply,
      audience: record.section === "products" || record.section === "hamrahi" ? "creator" : "user",
      channels: ["in_app"],
      subject: `پاسخ رواج درباره ${record.title}`,
      publicReason: inlineReply,
      intent: record.section === "tickets" ? "ticket_reply" : "support_reply",
    });
    if (sent) setInlineReply("");
  }

  function runInlineDecision() {
    if (!storeActions || !inlineDecisionText.trim()) return;
    if (record.section === "refunds") {
      storeActions.sendRefundDecision(record.id, { decision: inlineRefundDecision, amount: inlineRefundAmount, publicReason: inlineDecisionText, privateNote: inlinePrivateNote, channels: ["in_app"] });
      return;
    }
    if (record.section === "reports") {
      storeActions.sendReportResult(record.id, { outcome: inlineReportOutcome, publicReason: inlineDecisionText, privateNote: inlinePrivateNote, channels: ["in_app"] });
      return;
    }
    storeActions.sendUserCommunication(record.id, { body: inlineDecisionText, audience: "user", channels: ["in_app"], subject: `تصمیم رسمی رواج درباره ${record.title}`, publicReason: inlineDecisionText, privateNote: inlinePrivateNote, intent: "support_reply" });
  }

  function runInlineEscalation() {
    if (!storeActions || !inlineEscalationReason.trim()) return;
    const sent = storeActions.escalateConversation(record.id, inlineEscalationTarget, inlineEscalationReason);
    if (sent) setInlineEscalationReason("");
  }

  const modeTitle = actionMode === "reply" ? "پاسخ سریع مستقیم از Outcome" : actionMode === "decision" ? "تصمیم رسمی مستقیم از Outcome" : actionMode === "escalate" ? "ارجاع مستقیم از Outcome" : actionMode === "delivery" ? "به‌روزرسانی تحویل" : "اقدام بعدی را انتخاب کن";

  function renderInlineActionDeck() {
    return (
      <div className="outcome-inline-action-deck" aria-label="فرم اقدام مستقیم Outcome">
        <div className="inline-action-head"><b>{modeTitle}</b><span>این بخش بدون رفتن به تب پایین، همان اقدام اصلی را روی دیتای تمپلیت انجام می‌دهد.</span></div>
        <div className="inline-action-tabs">
          <button type="button" className={cx(actionMode === "reply" && "active")} onClick={() => setActionMode("reply")}>پاسخ سریع</button>
          <button type="button" className={cx(actionMode === "decision" && "active")} onClick={() => setActionMode("decision")}>تصمیم رسمی</button>
          <button type="button" className={cx(actionMode === "escalate" && "active")} onClick={() => setActionMode("escalate")}>ارجاع</button>
          <button type="button" className={cx(actionMode === "delivery" && "active")} onClick={() => setActionMode("delivery")}>تحویل/خواندن</button>
        </div>
        {actionMode === "reply" ? (
          <div className="inline-action-form quick-inline-form">
            <textarea className="textarea mini-area" value={inlineReply} onChange={(event) => setInlineReply(event.target.value)} placeholder="متن پاسخ کوتاه به کاربر یا سازنده…" />
            <div className="inline-form-footer"><PermissionButton role={role || "support"} action="send_support_reply" className="btn-green" disabled={!inlineReply.trim()} loading={storeActions?.pendingKey === `send-message-${record.id}`} onClick={runInlineReply}>ارسال پاسخ سریع</PermissionButton><button type="button" className="mini-btn" onClick={onQuickReply}>بازکردن فرم کامل</button></div>
          </div>
        ) : null}
        {actionMode === "decision" ? (
          <div className="inline-action-form decision-inline-form">
            {record.section === "refunds" ? <div className="form-grid compact"><select className="field" value={inlineRefundDecision} onChange={(event) => setInlineRefundDecision(event.target.value as typeof inlineRefundDecision)}><option value="approved">تأیید refund</option><option value="partial">refund جزئی</option><option value="rejected">رد refund</option><option value="need_evidence">نیازمند مدرک</option></select><input className="field" value={inlineRefundAmount} onChange={(event) => setInlineRefundAmount(event.target.value)} placeholder="مبلغ/نتیجه refund" /></div> : null}
            {record.section === "reports" ? <input className="field" value={inlineReportOutcome} onChange={(event) => setInlineReportOutcome(event.target.value)} placeholder="نتیجه بررسی گزارش" /> : null}
            <textarea className="textarea mini-area" value={inlineDecisionText} onChange={(event) => setInlineDecisionText(event.target.value)} placeholder="دلیل عمومی و قابل نمایش به کاربر…" />
            <textarea className="textarea mini-area compact-note" value={inlinePrivateNote} onChange={(event) => setInlinePrivateNote(event.target.value)} placeholder="یادداشت خصوصی تیم، اختیاری…" />
            <div className="inline-form-footer"><PermissionButton role={role || "support"} action={record.section === "refunds" ? "send_refund_decision" : record.section === "reports" ? "send_report_result" : "send_support_reply"} className="btn-purple" disabled={!inlineDecisionText.trim()} loading={storeActions?.pendingKey === `send-message-${record.id}`} onClick={runInlineDecision}>ثبت تصمیم رسمی</PermissionButton><button type="button" className="mini-btn" onClick={onOfficialDecision}>فرم کامل تصمیم</button></div>
          </div>
        ) : null}
        {actionMode === "escalate" ? (
          <div className="inline-action-form escalation-inline-form">
            <div className="form-grid compact"><select className="field" value={inlineEscalationTarget} onChange={(event) => setInlineEscalationTarget(event.target.value as typeof inlineEscalationTarget)}>{Object.entries(escalationLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><input className="field" value={inlineEscalationReason} onChange={(event) => setInlineEscalationReason(event.target.value)} placeholder="دلیل ارجاع و انتظار از تیم مقصد" /></div>
            <div className="inline-form-footer"><PermissionButton role={role || "support"} action="escalate_conversation" className="btn-amber" disabled={!inlineEscalationReason.trim()} loading={storeActions?.pendingKey === `escalate-${record.id}`} onClick={runInlineEscalation}>ارجاع پرونده</PermissionButton><button type="button" className="mini-btn" onClick={onEscalate}>فرم کامل ارجاع</button></div>
          </div>
        ) : null}
        {actionMode === "delivery" ? (
          <div id="delivery-lane" className="inline-action-form delivery-inline-form">
            <p className="muted">آخرین پیام عمومی را می‌توان در همین کارت به وضعیت تحویل/خوانده‌شدن/خطا تغییر داد تا Outcome و Timeline فوراً به‌روز شوند.</p>
            <div className="inline-form-footer"><PermissionButton role={role || "support"} action="simulate_message_delivery" className="btn-soft" disabled={!latestCommunicationId} loading={storeActions?.pendingKey === `delivery-${record.id}-${latestCommunicationId}-delivered`} onClick={() => latestCommunicationId && storeActions?.simulateDelivery(record.id, latestCommunicationId, "delivered")}>تحویل شد</PermissionButton><PermissionButton role={role || "support"} action="simulate_message_delivery" className="btn-soft" disabled={!latestCommunicationId} loading={storeActions?.pendingKey === `delivery-${record.id}-${latestCommunicationId}-read`} onClick={() => latestCommunicationId && storeActions?.simulateDelivery(record.id, latestCommunicationId, "read")}>خوانده شد</PermissionButton><PermissionButton role={role || "support"} action="simulate_message_delivery" className="btn-rose" disabled={!latestCommunicationId} loading={storeActions?.pendingKey === `delivery-${record.id}-${latestCommunicationId}-failed`} onClick={() => latestCommunicationId && storeActions?.simulateDelivery(record.id, latestCommunicationId, "failed")}>خطای ارسال</PermissionButton></div>
          </div>
        ) : null}
      </div>
    );
  }

  if (!hasOutcome) {
    return (
      <section className="surface panel outcome-empty-board outcome-direct-board">
        <div className="outcome-empty-icon">↯</div>
        <div>
          <span>Outcome بعد از اقدام</span>
          <h2>هنوز اقدام قابل خلاصه‌سازی ثبت نشده</h2>
          <p>برای اینکه پرونده از حالت خالی خارج شود، از همین کارت اولین پاسخ، تصمیم رسمی یا ارجاع را ثبت کن.</p>
          <div className="outcome-priority-strip empty-priority-actions" aria-label="اقدام‌های شروع پرونده">
            <button type="button" className="priority-action priority-reply" onClick={() => setActionMode("reply")}><b>پاسخ سریع</b><span>شروع مکالمه</span></button>
            <button type="button" className="priority-action priority-decision" onClick={() => setActionMode("decision")}><b>تصمیم رسمی</b><span>Refund / Report</span></button>
            <PermissionButton role={role || "support"} action="escalate_conversation" className="priority-action priority-escalate" onClick={() => setActionMode("escalate")}><b>ارجاع</b><span>تیم مقصد</span></PermissionButton>
          </div>
          {renderInlineActionDeck()}
        </div>
      </section>
    );
  }

  return (
    <section className={cx("surface panel action-outcome-board outcome-command-board outcome-direct-board", `outcome-${outcomeTone}`)}>
      <div className="outcome-hero-line">
        <div>
          <span>خلاصه برجسته آخرین اقدام</span>
          <h2>{publicReadState}</h2>
          <p>{latestLog?.publicReason || latestLog?.reason || latestCommunication?.subject || "آخرین وضعیت از state فعلی خوانده شد."}</p>
        </div>
        <div className="outcome-status-pill">
          <small>وضعیت فعلی</small>
          <b>{statusLabels[record.status]}</b>
          <i>{record.updatedAt}</i>
        </div>
      </div>

      <div className="outcome-primary-command-row" aria-label="راهنمای اقدام فوری Outcome">
        <div><small>اقدام پیشنهادی فوری</small><b>{record.section === "refunds" ? "ثبت تصمیم رسمی Refund" : record.section === "reports" ? "ثبت نتیجه گزارش" : record.needsAdminReply || record.unreadByAdmin ? "پاسخ سریع به آخرین پیام کاربر" : outcome.failed ? "بررسی خطای ارسال" : "ادامه پیگیری یا بستن پرونده"}</b></div>
        <span>{record.needsAdminReply || record.unreadByAdmin ? "آخرین حرکت از سمت کاربر بوده؛ اول پاسخ بده." : outcome.failed ? "یک پیام ناموفق است؛ تحویل را به‌روزرسانی کن یا دوباره ارسال را شبیه‌سازی کن." : "مسیر پیشنهادی از وضعیت فعلی پرونده ساخته شده است."}</span>
      </div>

      <div className="outcome-priority-strip always-visible-actions" aria-label="اقدام‌های سریع Outcome">
        <button type="button" className="priority-action priority-reply" onClick={() => setActionMode("reply")}>
          <b>پاسخ سریع</b><span>{record.needsAdminReply || record.unreadByAdmin ? "نیازمند پاسخ" : "ارسال پاسخ کوتاه"}</span>
        </button>
        <button type="button" className="priority-action priority-decision" onClick={() => setActionMode("decision")}>
          <b>تصمیم رسمی</b><span>{record.section === "refunds" ? "Refund" : record.section === "reports" ? "Report" : "وضعیت/اخطار"}</span>
        </button>
        <PermissionButton role={role || "support"} action="escalate_conversation" className="priority-action priority-escalate" onClick={() => setActionMode("escalate")}>
          <b>ارجاع</b><span>مالی/محتوا/ارشد</span>
        </PermissionButton>
        <PermissionButton role={role || "support"} action="simulate_message_delivery" className="priority-action priority-delivery" disabled={!latestCommunicationId} loading={storeActions?.pendingKey === `delivery-${record.id}-${latestCommunicationId}-delivered`} onClick={() => setActionMode("delivery")}>
          <b>تحویل</b><span>Simulate delivery</span>
        </PermissionButton>
      </div>

      {renderInlineActionDeck()}

      <div className="outcome-verdict-grid">
        <div className="outcome-verdict-card main-verdict">
          <small>چه اتفاقی افتاد؟</small>
          <strong>{changedText}</strong>
          <p>{lastPublicBody.slice(0, 180)}</p>
          <em>{latestLog?.createdAt || latestCommunication?.createdAt || record.updatedAt}</em>
        </div>
        <div className="outcome-mini-flow">
          {outcomeChips.map((chip, index) => <div key={chip.label} className={cx("outcome-flow-node", chip.done && "done", chip.danger && "danger")}>
            <i>{index + 1}</i>
            <span>{chip.label}</span>
            <b>{chip.value}</b>
          </div>)}
        </div>
      </div>

      <div className="outcome-answer-row">
        <div><small>چه کسی مطلع شد؟</small><b>{notified}</b><span>{latestCommunication?.channels?.join(" / ") || latestVisibleMessage?.channels?.join(" / ") || "کانالی ثبت نشده"}</span></div>
        <div><small>آیا کاربر دیده؟</small><b>{outcome.read ? "بله" : outcome.delivered ? "تحویل شده، هنوز نه" : outcome.failed ? "خیر؛ خطای ارسال" : "نامشخص"}</b><span>{deliveryText}</span></div>
        <div><small>SLA</small><b>{statusFromSla(record) === "breached" ? "Breach شده" : statusFromSla(record) === "near_breach" ? "نزدیک breach" : "سالم"}</b><span>{record.slaDueAt || "مهلت عادی"}</span></div>
        <div><small>قدم بعدی</small><b>{nextAction}</b><span>{record.assignee}</span></div>
      </div>
      <div className="outcome-secondary-link-row"><button type="button" className="mini-btn" onClick={onQuickReply}>رفتن به تب ارتباطات</button><button type="button" className="mini-btn" onClick={onOfficialDecision}>فرم کامل تصمیم</button><button type="button" className="mini-btn" onClick={onEscalate}>فرم کامل ارجاع</button></div>
    </section>
  );
}

function ConversationTimeline({ record, logs }: { record: AdminRecord; logs: AdminDecisionLog[] }) {
  const [filter, setFilter] = useState<"all" | "important" | "public" | "delivery" | "failed" | "audit">("important");
  const [timelineMode, setTimelineMode] = useState<"compact" | "full">("compact");
  const [timelineLayer, setTimelineLayer] = useState<"all" | "conversation" | "delivery" | "internal">("conversation");
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({ delivery: true, audit: true });
  const events = collectTimelineEvents(record, logs);
  const kpis = conversationKpis(record, logs);
  const scan = conversationScanSummary(record, logs);

  // محاسبه Outcome خلاصه برای نمایش سریع
  const latestPublic = events.find((event) => event.publicFacing && (event.kind === "message" || event.kind === "communication"));
  const latestDeliveryStatus = events.find((event) => event.kind === "delivery")?.status;
  const hasFailed = kpis.failed > 0;
  const needsReply = record.needsAdminReply || record.unreadByAdmin;

  const outcomeSummary = {
    status: needsReply ? "needs_reply" : hasFailed ? "has_failed" : kpis.unreadUser ? "awaiting_user" : "healthy",
    label: needsReply ? "نیازمند پاسخ ادمین" : hasFailed ? "ارسال ناموفق دارد" : kpis.unreadUser ? "منتظر خواندن کاربر" : "مکالمه در جریان سالم",
    description: needsReply 
      ? "آخرین پیام کاربر خوانده نشده یا پاسخی ثبت نشده است." 
      : hasFailed 
      ? `${kpis.failed} پیام/اعلان با خطا مواجه شده است.` 
      : kpis.unreadUser 
      ? "پیام به کاربر ارسال شده اما هنوز نخوانده است." 
      : "همه پیام‌های عمومی تحویل و خوانده شده‌اند.",
    tone: needsReply ? "amber" : hasFailed ? "danger" : kpis.unreadUser ? "info" : "success"
  };

  const visibleEvents = events.filter((event) => {
    const layerOk = timelineLayer === "all" || (timelineLayer === "conversation" && (event.kind === "message" || event.kind === "communication" || event.kind === "official_decision" || event.publicFacing)) || (timelineLayer === "delivery" && (event.kind === "delivery" || event.kind === "notification" || event.kind === "read_state")) || (timelineLayer === "internal" && (event.kind === "log" || event.audience === "internal" || !event.publicFacing));
    if (!layerOk) return false;
    if (filter === "important") return event.status === "failed" || event.publicFacing || event.kind === "official_decision" || event.kind === "message" || event.kind === "communication";
    if (filter === "public") return event.publicFacing;
    if (filter === "delivery") return event.kind === "delivery" || event.kind === "notification" || event.kind === "communication" || event.kind === "read_state";
    if (filter === "failed") return event.status === "failed";
    if (filter === "audit") return event.kind === "log";
    return true;
  });
  const groupedEvents = groupTimelineEvents(visibleEvents);

  return (
    <div className="timeline-command-card">
      {/* Outcome Summary - جدید و برجسته */}
      <div className={cx("outcome-summary-card", `tone-${outcomeSummary.tone}`)}>
        <div className="outcome-main">
          <div className="outcome-status">
            <span className={cx("status-dot", `dot-${outcomeSummary.tone}`)} />
            <div>
              <b>{outcomeSummary.label}</b>
              <p>{outcomeSummary.description}</p>
            </div>
          </div>
          <div className="outcome-kpis">
            <div><b>{kpis.publicEvents}</b><small>پیام عمومی</small></div>
            <div><b>{kpis.failed}</b><small>ناموفق</small></div>
            <div><b>{kpis.unreadAdmin ? "بله" : "خیر"}</b><small>خوانده‌نشده ادمین</small></div>
          </div>
        </div>
        <div className="timeline-next-hint"><b>قدم پیشنهادی:</b><span>{needsReply ? "پاسخ سریع را ثبت کن" : hasFailed ? "تحویل پیام را دوباره شبیه‌سازی کن" : kpis.unreadUser ? "منتظر خواندن کاربر بمان یا یادآوری بفرست" : "در صورت نیاز پرونده را ببند یا ارجاع کن"}</span></div>
        {latestPublic && (
          <div className="latest-public-preview">
            <small>آخرین پیام قابل مشاهده کاربر:</small>
            <p>{latestPublic.body?.slice(0, 140)}{latestPublic.body && latestPublic.body.length > 140 ? "..." : ""}</p>
          </div>
        )}
      </div>

      <div className="timeline-triage-board">
        <div className="triage-card user-last"><small>آخرین پیام/درخواست کاربر</small><b>{scan.latestUser?.title || "پیام کاربر ثبت نشده"}</b><p>{scan.latestUser?.body?.slice(0, 120) || "اگر کاربر هنوز چیزی ننوشته، این پرونده از مسیر وضعیت یا تصمیم رسمی پیگیری می‌شود."}</p><span>{scan.latestUser?.createdAt || "—"}</span></div>
        <div className="triage-card admin-last"><small>آخرین پاسخ ادمین</small><b>{scan.latestAdmin?.title || "هنوز پاسخ عمومی ثبت نشده"}</b><p>{scan.latestAdmin?.body?.slice(0, 120) || "از دکمه پاسخ سریع یا تصمیم رسمی در Outcome استفاده کن."}</p><span>{scan.latestAdmin?.createdAt || "—"}</span></div>
        <div className={cx("triage-card delivery-last", scan.latestDelivery?.status === "failed" && "danger") }><small>وضعیت تحویل</small><b>{scan.latestDelivery ? timelineReadableStatus(scan.latestDelivery) : "بدون ارسال"}</b><p>{scan.latestFailed ? `آخرین خطا: ${scan.latestFailed.body.slice(0, 100)}` : scan.latestDelivery?.body?.slice(0, 120) || "هنوز delivery برای این پرونده ساخته نشده است."}</p><span>{scan.latestDelivery?.createdAt || "—"}</span></div>
        <div className={cx("triage-card sla-last", scan.sla === "breached" && "danger", scan.sla === "near_breach" && "amber") }><small>SLA و قدم بعدی</small><b>{scan.sla === "breached" ? "Breach شده" : scan.sla === "near_breach" ? "نزدیک breach" : "سالم"}</b><p>{scan.nextStep}</p><span>{record.slaDueAt || "مهلت عادی"}</span></div>
      </div>

      <div className="timeline-operator-capsule" aria-label="خلاصه سریع Timeline">
        <div><small>با یک نگاه</small><b>{needsReply ? "آخرین اقدام از سمت کاربر است" : hasFailed ? "پیام ناموفق نیازمند پیگیری است" : kpis.unreadUser ? "پیام ارسال شده و منتظر خواندن کاربر است" : "مکالمه در وضعیت قابل قبول است"}</b></div>
        <ul>
          <li><span>آخرین کاربر</span><b>{scan.latestUser?.createdAt || "—"}</b></li>
          <li><span>آخرین ادمین</span><b>{scan.latestAdmin?.createdAt || "—"}</b></li>
          <li><span>تحویل</span><b>{scan.latestDelivery ? timelineReadableStatus(scan.latestDelivery) : "بدون ارسال"}</b></li>
          <li><span>قدم بعدی</span><b>{scan.nextStep}</b></li>
        </ul>
      </div>

      {/* هدر تاریخچه + فیلترها */}
      <div className="timeline-command-head">
        <div>
          <span>تاریخچه کامل مکالمه</span>
          <h3>Timeline رویدادها</h3>
        </div>
        <div className={cx("timeline-score-badge", hasFailed && "danger", (kpis.unreadAdmin || kpis.unreadUser) && !hasFailed && "amber")}>
          <b>{kpis.total.toLocaleString("fa-IR")}</b>
          <small>رویداد</small>
        </div>
      </div>

      {/* فیلترها */}
      <div className="timeline-filters pro-filters timeline-readable-filters">
        {[
          ["important", "مهم‌ها"],
          ["all", "همه"],
          ["public", "قابل مشاهده کاربر"],
          ["delivery", "ارسال و تحویل"],
          ["failed", "ناموفق"],
          ["audit", "تصمیمات و لاگ"]
        ].map(([key, label]) => (
          <button 
            key={key} 
            type="button" 
            className={cx(filter === key && "active")} 
            onClick={() => setFilter(key as typeof filter)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="timeline-view-controls" aria-label="حالت نمایش Timeline">
        <div className="segmented-control"><button type="button" className={cx(timelineMode === "compact" && "active")} onClick={() => setTimelineMode("compact")}>نمای خلاصه</button><button type="button" className={cx(timelineMode === "full" && "active")} onClick={() => setTimelineMode("full")}>نمای کامل</button></div>
        <div className="segmented-control"><button type="button" className={cx(timelineLayer === "conversation" && "active")} onClick={() => setTimelineLayer("conversation")}>مکالمه</button><button type="button" className={cx(timelineLayer === "delivery" && "active")} onClick={() => setTimelineLayer("delivery")}>تحویل</button><button type="button" className={cx(timelineLayer === "internal" && "active")} onClick={() => setTimelineLayer("internal")}>لاگ داخلی</button><button type="button" className={cx(timelineLayer === "all" && "active")} onClick={() => setTimelineLayer("all")}>همه</button></div>
      </div>

      <div className="timeline-group-toolbar" aria-label="کنترل گروه‌های Timeline">
        <div>
          <b>گروه‌های رویداد</b>
          <span>{groupedEvents.map((group) => `${group.label}: ${group.events.length.toLocaleString("fa-IR")}`).join(" · ") || "رویدادی وجود ندارد"}</span>
        </div>
        <div className="timeline-toolbar-actions">
          <button type="button" onClick={() => setCollapsedGroups(Object.fromEntries(groupedEvents.map((group) => [group.key, false])))}>باز کردن همه</button>
          <button type="button" onClick={() => setCollapsedGroups(Object.fromEntries(groupedEvents.map((group) => [group.key, true])))}>جمع کردن همه</button>
        </div>
      </div>

      {/* لیست رویدادها - تمیزتر و خواناتر */}
      <div className="timeline-readable-list improved-timeline">
        {visibleEvents.length > 0 ? (
          <div className="timeline-grouped-stack">
            {groupedEvents.map((group) => {
              const collapsed = collapsedGroups[group.key];
              const firstEvent = group.events[0];
              const failedCount = group.events.filter((event) => event.status === "failed").length;
              const publicCount = group.events.filter((event) => event.publicFacing).length;
              return (
                <section className={cx("timeline-event-group", `group-${group.tone}`)} key={group.key}>
                  <button type="button" className="timeline-group-head" onClick={() => setCollapsedGroups((current) => ({ ...current, [group.key]: !current[group.key] }))}>
                    <div><b>{group.label}</b><span>{group.hint}</span></div>
                    <div className="group-head-meta"><strong>{group.events.length.toLocaleString("fa-IR")}</strong>{failedCount ? <em className="danger">{failedCount} خطا</em> : null}{publicCount ? <em>{publicCount} عمومی</em> : null}<i>{collapsed ? "باز کردن" : "جمع کردن"}</i></div>
                  </button>
                  {collapsed ? (
                    <div className="timeline-group-collapsed"><small>آخرین رویداد این گروه</small><b>{firstEvent?.title || "—"}</b><p>{firstEvent ? timelineCompactBody(firstEvent.body) : "رویدادی برای نمایش وجود ندارد."}</p></div>
                  ) : (
                    <div className="timeline-group-events">
                      {group.events.slice(0, timelineMode === "compact" ? 3 : group.key === "delivery" ? 8 : 12).map((event, index) => {
                        const meta = timelineMeta(event);
                        const status = timelineReadableStatus(event);
                        const isPublic = event.publicFacing;
                        return (
                          <article key={event.id} className={cx("timeline-readable-event", `tone-${meta.tone}`, isPublic && "public-event", event.status === "failed" && "failed-event", event.kind === "delivery" && "delivery-event")}>
                            <div className="timeline-marker"><i>{meta.icon}</i><span className="event-number">{String(index + 1).padStart(2, "0")}</span></div>
                            <div className="timeline-readable-body">
                              <header>
                                <div className="event-header-main"><b>{event.title}</b><small className="event-time">{event.createdAt}</small></div>
                                <div className="timeline-tags"><em className="event-kind">{meta.label}</em><strong className={cx("status-pill", event.status === "failed" && "failed")}>{status}</strong>{isPublic ? <mark className="public-badge">قابل مشاهده کاربر</mark> : <mark className="internal-badge">داخلی</mark>}</div>
                              </header>
                              <p className={cx("event-body", isPublic && "event-body-public")}>{timelineCompactBody(event.body)}</p>
                              <footer className="event-footer"><span className="actor">{event.actor || "سیستم"}</span>{event.channel && <span className="channel">{event.channel}</span>}{event.messageId ? <span>msg: {event.messageId}</span> : null}</footer>
                            </div>
                          </article>
                        );
                      })}
                      {group.events.length > (timelineMode === "compact" ? 3 : group.key === "delivery" ? 8 : 12) ? <div className="timeline-more-hint">{(group.events.length - (timelineMode === "compact" ? 3 : group.key === "delivery" ? 8 : 12)).toLocaleString("fa-IR")} رویداد دیگر پنهان شد تا Timeline قابل اسکن بماند. برای دیدن همه، «نمای کامل» را انتخاب کن.</div> : null}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <div className="empty-state rich-empty timeline-guide-empty"><b>{events.length ? "در این فیلتر نتیجه‌ای نیست" : "هنوز مکالمه‌ای ساخته نشده"}</b><p>{filterEmptyGuide(filter)}</p><div className="empty-action-hints"><span>مسیر پیشنهادی: پاسخ سریع برای مکالمه، تصمیم رسمی برای refund/report، و شبیه‌سازی تحویل برای تست جریان.</span><span>اگر فقط delivery زیاد است، گروه delivery را collapse نگه دار تا پیام‌های اصلی سریع‌تر دیده شوند.</span></div></div>
        )}
        
        {events.length > 0 && visibleEvents.length === 0 && (
          <div className="empty-state rich-empty timeline-filter-empty"><b>فیلتر فعلی رویدادی ندارد</b><p>{filterEmptyGuide(filter)}</p></div>
        )}
      </div>
    </div>
  );
}

function UserChannelPreview({ record, subject, body, channels, audience }: { record: AdminRecord; subject: string; body: string; channels: DeliveryChannel[]; audience: AdminAudience }) {
  const previews = audience === "internal" ? [] : channelPreview(record, subject, body, channels);
  if (audience === "internal") return <div className="preview-shell"><h3>پیش‌نمایش داخلی</h3><div className="preview-internal-note">این یادداشت برای کاربر نمایش داده نمی‌شود و فقط در لاگ داخلی تیم ثبت می‌شود.</div></div>;
  return (
    <div className="preview-shell">
      <h3>پیش‌نمایش بصری پیام از دید کاربر</h3>
      <div className="visual-previews">
        {previews.map((preview) => <div className={cx("visual-preview", `visual-${preview.channel}`)} key={preview.channel}>
          <div className="visual-preview-head"><b>{preview.channel === "sms" ? "پیامک" : preview.channel === "email" ? "ایمیل" : "اعلان داخل سایت"}</b><span>{preview.helper}</span></div>
          {preview.channel === "in_app" ? <div className="in-app-card"><small>رواج</small><strong>{subject || "پیام جدید از رواج"}</strong><p>{body || "متن پیام هنوز نوشته نشده است."}</p></div> : null}
          {preview.channel === "sms" ? <div className="sms-bubble"><p>{preview.body || "متن پیامک خالی است."}</p><small>{ownerPhone(record)} · {normalizeFaDigits(body).length}/{smsLimit}</small></div> : null}
          {preview.channel === "email" ? <div className="email-preview"><small>To: {ownerEmail(record)}</small><strong>{subject || "بدون موضوع"}</strong><p>{body || "متن ایمیل خالی است."}</p></div> : null}
        </div>)}
        {!previews.length ? <div className="empty-state"><b>کانالی انتخاب نشده</b><p>برای دیدن پیش‌نمایش، حداقل یک کانال ارسال انتخاب کن.</p></div> : null}
      </div>
    </div>
  );
}


function SeniorResponseDashboard({ records }: { records: AdminRecord[] }) {
  const responseRecords = records.filter((record) => needsReply(record) || record.unreadByAdmin || statusFromSla(record) !== "healthy");
  const breached = responseRecords.filter((record) => statusFromSla(record) === "breached");
  const near = responseRecords.filter((record) => statusFromSla(record) === "near_breach");
  const failedMessages = records.flatMap((record) => (record.communications || []).map((item) => ({ ...item, recordTitle: record.title, assignee: record.assignee, recordId: record.id, section: record.section }))).filter((item) => item.status === "failed" || item.deliveryStatus === "failed");
  const minutesFor = (record: AdminRecord) => {
    const lastUser = timelineDateScore(record.lastUserMessageAt || record.messages?.find((message) => message.role === "user")?.createdAt);
    const lastAdmin = timelineDateScore(record.lastAdminReplyAt || record.communications?.[0]?.createdAt);
    if (lastUser && lastAdmin && lastAdmin >= lastUser) return Math.max(3, Math.round((lastAdmin - lastUser) / 60000));
    return Math.max(8, Math.round(responseScore(record) * 1.7));
  };
  const avgMinutes = responseRecords.length ? Math.round(responseRecords.reduce((sum, record) => sum + minutesFor(record), 0) / responseRecords.length) : 0;
  const pressure = responseRecords.length + breached.length * 3 + near.length * 2 + failedMessages.length * 2;
  const assigneeStats = Array.from(responseRecords.reduce((map, record) => {
    const current = map.get(record.assignee) || { total: 0, breached: 0, near: 0, unread: 0, failed: 0, score: 0, minutes: 0 };
    current.total += 1;
    if (statusFromSla(record) === "breached") current.breached += 1;
    if (statusFromSla(record) === "near_breach") current.near += 1;
    if (record.unreadByAdmin) current.unread += 1;
    current.failed += (record.communications || []).filter((item) => item.status === "failed" || item.deliveryStatus === "failed").length;
    current.score += responseScore(record);
    current.minutes += minutesFor(record);
    map.set(record.assignee, current);
    return map;
  }, new Map<string, { total: number; breached: number; near: number; unread: number; failed: number; score: number; minutes: number }>()).entries()).sort((a, b) => b[1].score - a[1].score).slice(0, 10);
  const topBreaches = [...breached, ...near].sort((a, b) => responseScore(b) - responseScore(a)).slice(0, 8);
  const byStatus = [
    { label: "Breach واقعی", value: breached.length, tone: "danger" },
    { label: "نزدیک breach", value: near.length, tone: "amber" },
    { label: "خوانده‌نشده", value: responseRecords.filter((record) => record.unreadByAdmin).length, tone: "purple" },
    { label: "پیام failed", value: failedMessages.length, tone: "danger" },
  ];

  return (
    <section className="surface panel senior-command-center senior-response-pro">
      <div className="senior-hero">
        <div>
          <span>Senior Response Command Center</span>
          <h2>داشبورد پاسخگویی ادمین ارشد</h2>
          <p>نمای متمرکز برای SLA، backlog هر ادمین، میانگین زمان پاسخ، موارد breach و پیام‌های ناموفق.</p>
        </div>
        <div className={cx("senior-pressure", pressure > 40 && "danger", pressure > 20 && pressure <= 40 && "amber")}>
          <small>شاخص فشار پاسخ</small>
          <b>{pressure.toLocaleString("fa-IR")}</b>
          <span>{pressure > 40 ? "بحرانی" : pressure > 20 ? "بالا" : "کنترل‌شده"}</span>
        </div>
      </div>

      <div className="senior-leader-grid">
        <div className="leader-metric"><small>کل صف پاسخگویی</small><b>{responseRecords.length.toLocaleString("fa-IR")}</b><span>پرونده‌ای که نیازمند پاسخ، خواندن یا SLA است.</span></div>
        <div className="leader-metric danger"><small>موارد breach</small><b>{breached.length.toLocaleString("fa-IR")}</b><span>باید همان امروز اقدام شود.</span></div>
        <div className="leader-metric amber"><small>میانگین زمان پاسخ</small><b>{avgMinutes ? `${avgMinutes} دقیقه` : "—"}</b><span>در mock با زمان/اولویت شبیه‌سازی شده.</span></div>
        <div className={cx("leader-metric", failedMessages.length && "danger")}><small>پیام‌های ناموفق</small><b>{failedMessages.length.toLocaleString("fa-IR")}</b><span>نیازمند retry یا تماس دستی.</span></div>
      </div>

      <div className="sla-distribution-bar">
        {byStatus.map((item) => <div key={item.label} className={cx("sla-dist-item", item.tone)}><b>{item.value.toLocaleString("fa-IR")}</b><span>{item.label}</span></div>)}
      </div>
      <div className="senior-action-strip"><div><small>ادمین با بیشترین فشار</small><b>{assigneeStats[0]?.[0] || "—"}</b><span>{assigneeStats[0] ? `${assigneeStats[0][1].total} پرونده · ${Math.round(assigneeStats[0][1].minutes / Math.max(1, assigneeStats[0][1].total))} دقیقه میانگین` : "Backlog فعالی ثبت نشده"}</span></div><div><small>اولین اقدام امروز</small><b>{topBreaches[0]?.title || "صف سالم"}</b><span>{topBreaches[0] ? `${topBreaches[0].assignee} · ${topBreaches[0].slaDueAt || "بدون SLA"}` : "پرونده near/breach وجود ندارد"}</span></div><div><small>ریسک ارسال</small><b>{failedMessages.length ? "نیازمند retry" : "بدون خطا"}</b><span>{failedMessages[0] ? `${failedMessages[0].recipient} · ${failedMessages[0].channels?.join("/") || "—"}` : "همه پیام‌ها سالم‌اند"}</span></div></div>

      <div className="senior-ops-grid senior-pro-grid">
        <div className="senior-ops-card backlog-card wide-card">
          <div className="senior-card-head"><h3>Backlog هر ادمین</h3><span>حجم کار + breach + unread + failed</span></div>
          <div className="backlog-table pro-backlog-table">
            {assigneeStats.map(([assignee, stats]) => {
              const width = Math.min(100, Math.max(10, stats.score / Math.max(1, assigneeStats[0]?.[1].score || 1) * 100));
              return <div className="backlog-pro-row detailed" key={assignee}>
                <div className="backlog-name"><b>{assignee}</b><small>میانگین پاسخ: {Math.round(stats.minutes / Math.max(1, stats.total))} دقیقه</small></div>
                <div className="backlog-meter"><i style={{ width: `${width}%` }} /></div>
                <div className="backlog-badges"><span>{stats.total} پرونده</span><span className={stats.breached ? "danger" : ""}>{stats.breached} breach</span><span>{stats.near} نزدیک</span><span>{stats.unread} unread</span><span className={stats.failed ? "danger" : ""}>{stats.failed} failed</span></div>
              </div>;
            })}
            {!assigneeStats.length ? <div className="empty-state rich-empty"><b>Backlog فعالی وجود ندارد</b><p>فعلاً پرونده‌ای برای پاسخگویی یا breach ثبت نشده است.</p></div> : null}
          </div>
        </div>
        <div className="senior-ops-card breach-card">
          <div className="senior-card-head"><h3>پرونده‌های نزدیک یا دارای breach</h3><span>اولویت تصمیم امروز</span></div>
          <div className="breach-list-pro">
            {topBreaches.map((record) => <Link href={`/admin/${record.section}/${record.id}`} key={record.id} className={cx("breach-pro-row", statusFromSla(record))}>
              <b>{record.title}</b>
              <span>{getSection(record.section).label} · {record.assignee} · score {responseScore(record)}</span>
              <small>{record.slaDueAt || "بدون SLA"} · {lastUserFacingText(record) || record.nextStep}</small>
            </Link>)}
            {!topBreaches.length ? <div className="empty-state rich-empty"><b>مورد breach وجود ندارد</b><p>صف پاسخگویی در وضعیت سالم است. اگر دنبال تیکت خاصی هستی از جستجو یا فیلتر unread استفاده کن.</p></div> : null}
          </div>
        </div>
        <div className="senior-ops-card failed-card-pro">
          <div className="senior-card-head"><h3>پیام‌های failed</h3><span>مسیر عملیاتی: retry، تماس دستی، یا تغییر کانال</span></div>
          <div className="failed-message-grid pro-failed-grid">
            {failedMessages.slice(0, 9).map((item) => <div className="failed-message-card" key={`${item.recordId}-${item.id}`}><b>{item.recordTitle}</b><span>{item.recipient} · {item.channels?.join("/") || "—"}</span><p>{item.body.slice(0, 130)}</p><small>{item.createdAt} · {item.assignee}</small></div>)}
            {!failedMessages.length ? <div className="empty-state rich-empty"><b>پیام ناموفق ثبت نشده</b><p>همه پیام‌های نمونه فعلاً بدون خطای ارسال هستند.</p></div> : null}
          </div>
        </div>
      </div>
    </section>
  );
}

function UserCommunicationHistoryPanel({ record, records, role }: { record: AdminRecord; records: AdminRecord[]; role: AdminRole }) {
  const history = relatedUserHistory(record, records);
  if (!canRunAction(role, "view_user_communications")) return <div className="empty-state"><b>دسترسی محدود</b><p>برای مشاهده تاریخچه ارتباطات کاربر، نقش فعلی باید مجوز view_user_communications داشته باشد.</p></div>;
  return (
    <section className="card full-card user-history-panel">
      <div className="panel-head"><div><h3>تب ارتباطات کاربر</h3><p className="panel-sub">همه ارتباطات این کاربر در تیکت، درخواست، refund، گزارش، سفارش و اعلان‌ها به‌صورت متمرکز.</p></div></div>
      <div className="user-history-grid">
        {(record.userProfiles || []).map((profile) => <div className="profile-card" key={profile.id}><b>{profile.name}</b><span>{profile.phone}</span><span>{profile.email || "بدون ایمیل"}</span><small>ریسک {profile.riskScore} · {profile.payments} پرداخت · {profile.tickets} تیکت</small></div>)}
      </div>
      <div className="note-list communication-history">
        {history.slice(0, 24).map((item) => <div className="note" key={`${item.sourceId}-${item.id}`}><b>{item.sourceTitle} · {item.subject}</b><p>{item.body}</p><small>{deliveryStatusLabels[item.deliveryStatus || item.status] || item.status} · {item.createdAt} · {getSection(item.sourceSection as AdminSection).label}</small></div>)}
        {!history.length ? <div className="empty-state"><b>تاریخچه ارتباطات این کاربر خالی است</b><p>با ارسال اولین پیام یا تصمیم عمومی، این بخش پر می‌شود.</p></div> : null}
      </div>
    </section>
  );
}

function CommunicationCenterPanel({ record, records, role, storeActions, logs = [] }: { record: AdminRecord; records: AdminRecord[]; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; logs?: AdminDecisionLog[] }) {
  const templateMap = new Map<string, { id: string; title: string; audience: AdminAudience; subject?: string; channels?: DeliveryChannel[]; body: string }>();
  fallbackTemplates.forEach((template) => templateMap.set(template.id, template));
  [...(record.preparedTemplates || []), ...records.flatMap((item) => item.preparedTemplates || [])].forEach((template) => templateMap.set(template.id, template as any));
  const templates = Array.from(templateMap.values());
  const defaultIntent: AdminCommunicationIntent = record.section === "refunds" ? "refund_decision" : record.section === "reports" ? "report_result" : record.section === "tickets" ? "ticket_reply" : "support_reply";
  const [quickAudience, setQuickAudience] = useState<AdminAudience>(record.section === "products" || record.section === "hamrahi" ? "creator" : "user");
  const [quickSubject, setQuickSubject] = useState(`پاسخ رواج درباره ${record.title}`);
  const [quickBody, setQuickBody] = useState(record.publicResponseTemplate && record.publicResponseTemplate !== "—" ? record.publicResponseTemplate : "");
  const [quickChannels, setQuickChannels] = useState<DeliveryChannel[]>(["in_app"]);
  const [intent, setIntent] = useState<AdminCommunicationIntent>(defaultIntent);
  const [audience, setAudience] = useState<AdminAudience>(record.section === "products" || record.section === "hamrahi" ? "creator" : "user");
  const [subject, setSubject] = useState(`تصمیم رسمی رواج درباره ${record.title}`);
  const [body, setBody] = useState(record.publicResponseTemplate && record.publicResponseTemplate !== "—" ? record.publicResponseTemplate : "");
  const [privateNote, setPrivateNote] = useState("");
  const [channels, setChannels] = useState<DeliveryChannel[]>(["in_app"]);
  const [refundAmount, setRefundAmount] = useState(record.amount || "");
  const [refundDecision, setRefundDecision] = useState<"approved" | "rejected" | "partial" | "need_evidence">("approved");
  const [reportOutcome, setReportOutcome] = useState("گزارش بررسی شد و اقدام لازم انجام شد.");
  const [escalationTarget, setEscalationTarget] = useState<"support_lead" | "finance" | "content" | "trust" | "arbitration" | "super">("support_lead");
  const [escalationReason, setEscalationReason] = useState("");
  const [showInternalLogs, setShowInternalLogs] = useState(false);
  const quickIntent: AdminCommunicationIntent = record.section === "tickets" ? "ticket_reply" : record.section === "reports" ? "report_result" : "support_reply";
  const quickPermission = communicationPermissionForIntent(quickIntent, quickAudience);
  const quickValidationErrors = validateMessageBeforeSend(record, { body: quickBody, audience: quickAudience, channels: quickAudience === "internal" ? [] : quickChannels, subject: quickSubject, publicReason: quickAudience === "internal" ? undefined : quickBody, intent: quickIntent });
  const decisionValidationErrors = validateMessageBeforeSend(record, { body, audience, channels: audience === "internal" ? [] : channels, subject, publicReason: audience === "internal" ? undefined : body, intent, refundAmount, reportOutcome });
  const permission = communicationPermissionForIntent(intent, audience);

  const communicationScan = conversationScanSummary(record, logs);
  const communicationDelivery = deliveryOutcome(record);
  const communicationSla = statusFromSla(record);
  const queueDecisionText = record.needsAdminReply || record.unreadByAdmin
    ? "آخرین پیام از سمت کاربر است؛ پاسخ سریع اولویت دارد."
    : record.section === "refunds"
      ? "پرونده refund است؛ تصمیم رسمی با مبلغ/دلیل عمومی ثبت کن."
      : record.section === "reports"
        ? "پرونده گزارش است؛ نتیجه بررسی گزارش را رسمی ثبت کن."
        : communicationDelivery.failed
          ? "پیام ناموفق دارد؛ وضعیت تحویل را بررسی یا دوباره ارسال کن."
          : communicationSla === "breached" || communicationSla === "near_breach"
            ? "SLA در خطر است؛ پاسخ یا ارجاع سریع لازم است."
            : "پرونده پایدار است؛ فقط در صورت نیاز پاسخ یا پیگیری کن.";

  function toggleQuickChannel(channel: DeliveryChannel) { setQuickChannels((current) => current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]); }
  function toggleChannel(channel: DeliveryChannel) { setChannels((current) => current.includes(channel) ? current.filter((item) => item !== channel) : [...current, channel]); }

  function applyTemplate(templateId: string, target: "quick" | "decision") {
    const template = templates.find((item) => item.id === templateId);
    if (!template) return;
    if (target === "quick") {
      setQuickBody(template.body); setQuickAudience(template.audience); setQuickSubject(template.subject || template.title); if (template.channels?.length) setQuickChannels(template.channels); return;
    }
    setBody(template.body); setAudience(template.audience); setSubject(template.subject || template.title); if (template.channels?.length) setChannels(template.channels);
    if (template.id.includes("REFUND")) setIntent("refund_decision"); else if (template.id.includes("REPORT")) setIntent("report_result"); else if (template.id.includes("TICKET")) setIntent("ticket_reply"); else if (template.id.includes("REQUEST")) setIntent("request_reply"); else if (template.id.includes("NEEDS")) setIntent("creator_notice");
  }

  function sendQuickReply() {
    const sent = storeActions.sendUserCommunication(record.id, { body: quickBody, audience: quickAudience, channels: quickAudience === "internal" ? [] : quickChannels, subject: quickSubject, publicReason: quickAudience === "internal" ? undefined : quickBody, privateNote: undefined, intent: quickIntent });
    return sent;
  }

  function sendOfficialDecision() {
    if (intent === "refund_decision") {
      const sent = storeActions.sendRefundDecision(record.id, { decision: refundDecision, amount: refundAmount, publicReason: body, privateNote, channels: audience === "internal" ? [] : channels });
      if (sent) setPrivateNote("");
      return sent;
    }
    if (intent === "report_result") {
      const sent = storeActions.sendReportResult(record.id, { outcome: reportOutcome, publicReason: body, privateNote, channels: audience === "internal" ? [] : channels });
      if (sent) setPrivateNote("");
      return sent;
    }
    const sent = storeActions.sendUserCommunication(record.id, { body, audience, channels: audience === "internal" ? [] : channels, subject, publicReason: audience === "internal" ? undefined : body, privateNote, intent });
    if (sent) setPrivateNote("");
    return sent;
  }

  return (
    <section className="surface panel communication-panel communication-split-workspace">
      <div className="panel-head"><div><h2 className="panel-title">Communication Workspace</h2><p className="panel-sub">این تب از بالا مثل صف کار چیده شده: اول تصمیم بعدی، بعد اکشن مستقیم، بعد تاریخچه.</p></div><PermissionButton role={role} action="mark_message_read" className="btn-soft" onClick={() => storeActions.markConversationRead(record.id)}>Mark as read</PermissionButton></div>
      <div className="communication-queue-focus-board" aria-label="صف کار ارتباطات">
        <div className="queue-focus-main"><small>تصمیم بعدی پیشنهادی</small><b>{queueDecisionText}</b><p>{record.nextStep}</p></div>
        <div className={cx("queue-focus-tile", (record.needsAdminReply || record.unreadByAdmin) && "hot")}><span>آخرین ورودی کاربر</span><b>{communicationScan.latestUser?.title || "ورودی تازه‌ای نیست"}</b><small>{communicationScan.latestUser?.createdAt || "—"}</small></div>
        <div className={cx("queue-focus-tile", communicationDelivery.failed && "danger")}><span>وضعیت تحویل</span><b>{communicationDelivery.failed ? `${communicationDelivery.failed} خطا` : communicationDelivery.read ? "خوانده‌شده" : communicationDelivery.delivered ? "تحویل‌شده" : "در انتظار"}</b><small>{communicationDelivery.total ? `${communicationDelivery.total} ارسال` : "بدون ارسال"}</small></div>
        <div className={cx("queue-focus-tile", communicationSla === "breached" && "danger", communicationSla === "near_breach" && "hot")}><span>SLA</span><b>{communicationSla === "breached" ? "Breach" : communicationSla === "near_breach" ? "نزدیک breach" : "سالم"}</b><small>{record.slaDueAt || "مهلت عادی"}</small></div>
      </div>
      <div className="communication-helper strong-helper"><b>راهنمای عملیاتی</b><span>اگر کارت بالا «نیازمند پاسخ» است، ابتدا پاسخ سریع را ثبت کن. اگر پرونده refund/report است، مسیر تصمیم رسمی را انتخاب کن. Timeline فقط برای تأیید و پیگیری است.</span></div>
      <div className="communication-work-queue">
        <div className="queue-now-card">
          <small>الان باید چه کار کنم؟</small>
          <b>{record.needsAdminReply || record.unreadByAdmin ? "اول پاسخ سریع بده" : record.section === "refunds" || record.section === "reports" ? "تصمیم رسمی را ثبت کن" : record.unreadByUser ? "منتظر خواندن کاربر بمان یا تحویل را بررسی کن" : "پرونده پایدار است؛ فقط در صورت نیاز ارجاع/پیگیری کن"}</b>
          <span>{record.slaDueAt ? `SLA: ${record.slaDueAt}` : record.nextStep}</span>
        </div>
        <a href="#quick-reply-lane" className="queue-action-card reply"><b>پاسخ سریع</b><span>کاربر/سازنده/داخلی</span></a>
        <a href="#official-decision-lane" className="queue-action-card decision"><b>تصمیم رسمی</b><span>Refund / Report / مالی</span></a>
        <a href="#escalation-box" className="queue-action-card escalate"><b>ارجاع</b><span>تیم مقصد + دلیل</span></a>
      </div>
      <div className="communication-action-bar"><a href="#quick-reply-lane" className="actionbar-primary"><b>پاسخ سریع به کاربر</b><span>برای تیکت، request یا سؤال ساده</span></a><a href="#official-decision-lane" className="actionbar-purple"><b>ثبت تصمیم رسمی</b><span>Refund / Report / اخطار / مالی</span></a><a href="#escalation-box" className="actionbar-amber"><b>ارجاع به تیم</b><span>مالی، محتوا، اعتماد یا ارشد</span></a><a href="#timeline-history" className="actionbar-soft"><b>تاریخچه کامل</b><span>Timeline گروه‌بندی‌شده</span></a></div>
      <div className="communication-route-tabs"><a href="#quick-reply-lane">۱. پاسخ سریع</a><a href="#official-decision-lane">۲. تصمیم رسمی refund/report</a><a href="#timeline-history">۳. تاریخچه کامل</a><a href="#escalation-box">۴. ارجاع</a></div>

      <div className="communication-decision-lanes">
        <div id="quick-reply-lane" className="card quick-reply-card lane-card lane-quick">
          <div className="lane-title"><i>۱</i><div><h3>پاسخ سریع</h3><p>برای جواب کوتاه به تیکت/درخواست. تصمیم مالی یا رد/تأیید رسمی از این مسیر ارسال نشود.</p></div></div>
          <div className="form-grid compact">
            <select className="field" value={quickAudience} onChange={(event) => setQuickAudience(event.target.value as AdminAudience)}><option value="user">کاربر</option><option value="creator">سازنده</option><option value="finance">مالی</option><option value="internal">داخلی</option></select>
            <select className="field" defaultValue="" onChange={(event) => applyTemplate(event.target.value, "quick")}><option value="">قالب پاسخ سریع</option>{templates.filter((template) => !template.id.includes("REFUND") && !template.id.includes("REPORT")).map((template) => <option key={template.id} value={template.id}>{template.title}</option>)}</select>
            <input className="field" value={quickSubject} onChange={(event) => setQuickSubject(event.target.value)} placeholder="موضوع پاسخ" />
          </div>
          <textarea className="textarea" value={quickBody} onChange={(event) => setQuickBody(event.target.value)} placeholder="متن پاسخ سریع قابل نمایش…" />
          <div className="channel-row"><label><input type="checkbox" checked={quickChannels.includes("in_app")} onChange={() => toggleQuickChannel("in_app")} /> داخل سایت</label><label><input type="checkbox" checked={quickChannels.includes("sms")} onChange={() => toggleQuickChannel("sms")} /> پیامک</label><label><input type="checkbox" checked={quickChannels.includes("email")} onChange={() => toggleQuickChannel("email")} /> ایمیل</label></div>
          {quickValidationErrors.length ? <div className="validation-box compact-errors">{quickValidationErrors.map((error) => <span key={error}>{error}</span>)}</div> : null}
          <PermissionButton role={role} action={quickPermission} className="btn-green" disabled={Boolean(quickValidationErrors.length)} loading={storeActions.pendingKey === `send-message-${record.id}`} onClick={sendQuickReply}>ارسال پاسخ سریع</PermissionButton>
          <div className="inline-preview-box"><h4>Preview پاسخ سریع</h4><UserChannelPreview record={record} subject={quickSubject} body={quickBody} channels={quickAudience === "internal" ? [] : quickChannels} audience={quickAudience} /></div>
        </div>

        <div id="official-decision-lane" className="card official-decision-card lane-card lane-official">
          <div className="lane-title"><i>۲</i><div><h3>تصمیم رسمی</h3><p>برای refund/report/مالی/اخطار. این مسیر دلیل عمومی، یادداشت خصوصی، validation و outcome قابل پیگیری می‌سازد.</p></div></div>
          <div className={cx("official-decision-mode-banner", intent === "refund_decision" && "refund", intent === "report_result" && "report")}>
            <b>{intent === "refund_decision" ? "مسیر اختصاصی Refund" : intent === "report_result" ? "مسیر اختصاصی Report" : "مسیر تصمیم رسمی عمومی"}</b>
            <span>{intent === "refund_decision" ? "مبلغ، نتیجه refund و پیام قابل نمایش به کاربر اجباری است." : intent === "report_result" ? "نتیجه بررسی گزارش و پیام به گزارش‌دهنده ثبت می‌شود." : "برای اخطار، مالی یا creator notice از reason عمومی + note خصوصی استفاده کن."}</span>
          </div>
          <div className="form-grid compact">
            <select className="field" value={intent} onChange={(event) => setIntent(event.target.value as AdminCommunicationIntent)}>{Object.entries(communicationIntentLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>
            <select className="field" defaultValue="" onChange={(event) => applyTemplate(event.target.value, "decision")}><option value="">قالب تصمیم رسمی</option>{templates.map((template) => <option key={template.id} value={template.id}>{template.title}</option>)}</select>
            <select className="field" value={audience} onChange={(event) => setAudience(event.target.value as AdminAudience)}><option value="user">کاربر</option><option value="creator">سازنده</option><option value="finance">مالی</option><option value="internal">داخلی</option></select>
            <input className="field" value={subject} onChange={(event) => setSubject(event.target.value)} placeholder="موضوع تصمیم رسمی / ایمیل" />
          </div>
          {intent === "refund_decision" ? <div className="decision-required-box"><b>فیلدهای اختصاصی refund</b><div className="form-grid compact"><select className="field" value={refundDecision} onChange={(event) => setRefundDecision(event.target.value as typeof refundDecision)}><option value="approved">تأیید refund</option><option value="partial">refund جزئی</option><option value="rejected">رد refund</option><option value="need_evidence">نیازمند مدرک</option></select><input className="field" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} placeholder="مبلغ/نتیجه قابل بازگشت" /></div></div> : null}
          {intent === "report_result" ? <div className="decision-required-box"><b>فیلد اختصاصی گزارش</b><input className="field" value={reportOutcome} onChange={(event) => setReportOutcome(event.target.value)} placeholder="نتیجه بررسی گزارش" /></div> : null}
          <label className="label">دلیل عمومی / قابل نمایش به کاربر</label>
          <textarea className="textarea mini-area" value={body} onChange={(event) => setBody(event.target.value)} placeholder="دلیل قابل فهم و قابل پیگیری برای کاربر…" />
          <label className="label">یادداشت خصوصی تیم <small>اختیاری - فقط برای تیم</small></label>
          <textarea className="textarea mini-area" value={privateNote} onChange={(event) => setPrivateNote(event.target.value)} placeholder="نکته داخلی، ریسک یا دلیل حساس که به کاربر نمایش داده نمی‌شود." />
          <div className="channel-row"><label><input type="checkbox" checked={channels.includes("in_app")} onChange={() => toggleChannel("in_app")} /> داخل سایت</label><label><input type="checkbox" checked={channels.includes("sms")} onChange={() => toggleChannel("sms")} /> پیامک</label><label><input type="checkbox" checked={channels.includes("email")} onChange={() => toggleChannel("email")} /> ایمیل</label></div>
          {decisionValidationErrors.length ? <div className="validation-box"><b>قبل از ثبت تصمیم باید اصلاح شود:</b>{decisionValidationErrors.map((error) => <span key={error}>{error}</span>)}</div> : null}
          <PermissionButton role={role} action={permission} className="btn-purple" disabled={Boolean(decisionValidationErrors.length)} loading={storeActions.pendingKey === `send-message-${record.id}`} onClick={sendOfficialDecision}>ثبت تصمیم رسمی و اطلاع‌رسانی</PermissionButton>
          <div className="inline-preview-box official-preview"><h4>Preview تصمیم رسمی</h4><UserChannelPreview record={record} subject={subject} body={body} channels={audience === "internal" ? [] : channels} audience={audience} /></div>
        </div>
      </div>

      <div className="communication-followup-grid timeline-only-grid">
        <div id="timeline-history" className="card timeline-wrapper"><ConversationTimeline record={record} logs={logs} /></div>
      </div>

      <div id="escalation-box" className="card full-card escalation-card"><h3>Escalation ساختاریافته</h3><div className="form-grid compact"><select className="field" value={escalationTarget} onChange={(event) => setEscalationTarget(event.target.value as typeof escalationTarget)}>{Object.entries(escalationLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select><input className="field" value={escalationReason} onChange={(event) => setEscalationReason(event.target.value)} placeholder="دلیل ارجاع و انتظار از تیم مقصد" /><PermissionButton role={role} action="escalate_conversation" className="btn-amber" disabled={!escalationReason.trim()} onClick={() => { if (storeActions.escalateConversation(record.id, escalationTarget, escalationReason)) setEscalationReason(""); }}>ارجاع پرونده</PermissionButton></div></div>
      <UserCommunicationHistoryPanel record={record} records={records} role={role} />
      <div className="card full-card internal-log-card"><div className="panel-head compact-head"><div><h3>لاگ داخلی و پیام‌های سیستمی</h3><p className="panel-sub">برای جلوگیری از شلوغی، لاگ داخلی جدا از مکالمه کاربر نگه داشته شده است.</p></div><button className="mini-btn" type="button" onClick={() => setShowInternalLogs((value) => !value)}>{showInternalLogs ? "مخفی کردن" : "نمایش لاگ داخلی"}</button></div>{showInternalLogs ? <div className="note-list communication-history">{logs.filter((log) => log.recordId === record.id).slice(0, 18).map((log) => <div className="note" key={log.id}><b>{log.action} · {log.actor}</b><p>{log.publicReason ? `عمومی: ${log.publicReason}` : log.reason}</p>{log.privateReason ? <p>خصوصی: {log.privateReason}</p> : null}<small>{log.from || "—"} ← {log.to || "—"} · {log.createdAt} · {log.channels?.join("/") || "بدون کانال"}</small></div>)}</div> : <p className="muted">لاگ‌های داخلی برای کاهش پیچیدگی پنهان شده‌اند.</p>}</div>
    </section>
  );
}

function ActivityPanel({ record, logs, role, storeActions }: { record: AdminRecord; logs: AdminDecisionLog[]; role: AdminRole; storeActions: ReturnType<typeof useAdminStore> }) {
  const [note, setNote] = useState("");
  const [reply, setReply] = useState("");
  const [audience, setAudience] = useState<AdminAudience>("user");
  const recordMessages = record.messages || [];
  return (
    <section className="surface panel">
      <div className="panel-head"><div><h2 className="panel-title">Activity، پاسخ و لاگ</h2><p className="panel-sub">اینجا پاسخ کاربر تیکت، پیام سازنده/مالی و یادداشت داخلی واقعاً به thread اضافه می‌شود.</p></div><PermissionButton role={role} action="mark_message_read" className="btn-soft" onClick={() => storeActions.markConversationRead(record.id)}>خوانده شد</PermissionButton></div>
      <div className="activity-grid">
        <div className="card"><h3>یادداشت داخلی</h3><textarea className="textarea" value={note} onChange={(event) => setNote(event.target.value)} placeholder="یادداشت داخلی…" /><PermissionButton role={role} action="edit_record" className="btn-purple" loading={storeActions.pendingKey === `record-${record.id}`} onClick={() => { if (storeActions.addNote(record.id, note)) setNote(""); }}>ثبت یادداشت</PermissionButton></div>
        <div className="card"><h3>پاسخ به کاربر / thread</h3><select className="field" value={audience} onChange={(event) => setAudience(event.target.value as AdminAudience)}><option value="user">ارسال به کاربر</option><option value="creator">ارسال به سازنده</option><option value="finance">ارجاع به مالی</option><option value="internal">یادداشت داخلی</option></select><textarea className="textarea" value={reply} onChange={(event) => setReply(event.target.value)} placeholder="متن پاسخ…" /><div className="footer-row"><PermissionButton role={role} action="reply_ticket" className="btn-green" disabled={!reply.trim()} loading={storeActions.pendingKey === `reply-${record.id}`} onClick={() => { if (storeActions.addTicketMessage(record.id, reply, audience)) setReply(""); }}>{audience === "user" ? "ارسال پاسخ به کاربر" : "ثبت پیام thread"}</PermissionButton></div></div>
      </div>
      {recordMessages.length ? <div className="thread-list">{recordMessages.slice(0, 10).map((message) => <div className={cx("thread-bubble", message.internal && "thread-internal", message.unreadByAdmin && "thread-unread")} key={message.id}><b>{message.author} · {message.role}{message.unreadByAdmin ? " · خوانده‌نشده برای ادمین" : ""}</b><p>{message.body}</p><small>{deliveryStatusLabels[message.deliveryStatus || "sent"] || "thread"} · {message.createdAt}{message.readAt ? ` · خوانده‌شده: ${message.readAt}` : ""}</small></div>)}</div> : null}
      <div className="note-list log-list">{logs.filter((log) => log.recordId === record.id).slice(0, 18).map((log) => <div className="note" key={log.id}><b>{log.action} · {log.actor}</b><p>{log.publicReason ? `عمومی: ${log.publicReason}` : log.reason}</p>{log.privateReason ? <p>خصوصی: {log.privateReason}</p> : null}<small>{log.from || "—"} ← {log.to || "—"} · {log.createdAt} · {log.channels?.join("/") || "بدون کانال"}</small></div>)}</div>
    </section>
  );
}

function audienceForDecision(record: AdminRecord, status: AdminStatus): AdminAudience {
  if (["products", "hamrahi", "creators", "contracts", "files", "submissions"].includes(record.section)) return "creator";
  if (["tickets", "reports", "refunds", "orders", "manual_orders", "payments"].includes(record.section)) return "user";
  if (status === "published" || status === "approved") return "creator";
  return "user";
}

function needsPublicDecision(status: AdminStatus, section: AdminSection) {
  return ["approved", "published", "needs_edit", "rejected", "resolved", "closed", "refunded", "partially_refunded", "blocked", "answered"].includes(status) || ["tickets", "reports", "refunds", "orders", "manual_orders"].includes(section);
}

function DecisionPanel({ record, role, storeActions, openConfirm, setActiveDelegation }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; openConfirm: (state: ConfirmState) => void; setActiveDelegation: (value: string) => void }) {
  function confirmStatus(status: AdminStatus, action: DecisionAction, label: string) {
    const permission = actionKeyForDecision(action, record.section);
    const publicRequired = needsPublicDecision(status, record.section);
    const audience = publicRequired ? audienceForDecision(record, status) : "internal";
    if (isDangerStatus(status) || !canRunAction(role, permission) || publicRequired) {
      openConfirm({
        title: label,
        body: `وضعیت «${record.title}» به «${statusLabels[status]}» تغییر می‌کند.`,
        impact: ["وضعیت رکورد تغییر می‌کند", "در لاگ با نقش فعلی ثبت می‌شود", publicRequired ? "پیام قابل نمایش برای مخاطب ساخته و به تاریخچه ارتباطات اضافه می‌شود" : "این عملیات پیام عمومی ارسال نمی‌کند", "اگر مالی باشد ممکن است سفارش/تسویه مرتبط متوقف شود"],
        action: permission,
        danger: isDangerStatus(status),
        requiresPublicReason: publicRequired,
        publicReasonDefault: record.publicResponseTemplate && record.publicResponseTemplate !== "—" ? record.publicResponseTemplate : `${statusLabels[status]}: ${record.nextStep}`,
        channelsDefault: ["in_app"],
        onConfirm: (privateReason, publicReason, channels) => storeActions.changeStatus(record, status, privateReason, action, audience, publicReason || "", channels || ["in_app"]),
      });
    } else {
      storeActions.changeStatus(record, status, label, action);
    }
  }
  return (
    <div className="side">
      <div className="action-zone">
        <h3>Action Zone</h3>
        <p>اکشن‌های معمولی با permission role فعلی کنترل می‌شوند.</p>
        <div className="footer-row">
          <PermissionButton role={role} action={isFinanceSection(record.section) ? "approve_order" : "approve_content"} className="btn-green" loading={storeActions.pendingKey === `record-${record.id}`} onClick={() => confirmStatus(record.section === "products" ? "published" : "approved", record.section === "products" ? "publish" : "approve", "تأیید/انتشار")}>تأیید</PermissionButton>
          <PermissionButton role={role} action="edit_record" className="btn-amber" loading={storeActions.pendingKey === `record-${record.id}`} onClick={() => confirmStatus("needs_edit", "needs_edit", "ارسال برای اصلاح")}>نیازمند اصلاح</PermissionButton>
          <PermissionButton role={role} action="reply_ticket" className="btn-blue" loading={storeActions.pendingKey === `record-${record.id}`} onClick={() => confirmStatus("resolved", "resolve", "حل شد")}>حل شد</PermissionButton>
          {record.userDelegateActions?.length ? <PermissionButton role={role} action="delegate_user_action" className="btn-purple" onClick={() => setActiveDelegation(record.userDelegateActions?.[0]?.userName || record.owner)}>اقدام به‌جای کاربر</PermissionButton> : null}
        </div>
      </div>
      <div className="danger-zone">
        <h3>Danger Zone</h3>
        <p>همه اکشن‌های مخرب با دلیل اجباری و پیش‌نمایش اثر انجام می‌شوند.</p>
        <div className="footer-row">
          <PermissionButton role={role} action="reject_content" className="btn-rose" onClick={() => confirmStatus("rejected", "reject", "رد کردن")}>رد</PermissionButton>
          <PermissionButton role={role} action="suspend_actor" className="btn-rose" onClick={() => confirmStatus("blocked", "settlement_hold", "مسدودسازی")}>Block</PermissionButton>
          {isFinanceSection(record.section) ? <><PermissionButton role={role} action="refund_full" className="btn-rose" onClick={() => confirmStatus("refunded", "refund_full", "Refund کامل")}>Refund کامل</PermissionButton><PermissionButton role={role} action="settlement_hold" className="btn-amber" onClick={() => confirmStatus("blocked", "settlement_hold", "توقف تسویه")}>توقف تسویه</PermissionButton></> : null}
        </div>
      </div>
      <div className="surface panel small-panel"><h3>Quick Nav</h3><Link href={`/admin/${record.section}`}>بازگشت به لیست {getSection(record.section).label}</Link><Link href="/admin/logs">مشاهده همه لاگ‌ها</Link><Link href="/admin/my_tasks">کارهای من</Link></div>
    </div>
  );
}

function TicketQuickReplyPanel({ record, role, storeActions }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore> }) {
  const [body, setBody] = useState(record.publicResponseTemplate && record.publicResponseTemplate !== "—" ? record.publicResponseTemplate : "");
  const [audience, setAudience] = useState<AdminAudience>("user");
  if (record.section !== "tickets") return null;
  return (
    <section className="surface panel ticket-reply-panel">
      <div className="panel-head"><div><h2 className="panel-title">پاسخ سریع تیکت</h2><p className="panel-sub">برای تیکت لازم نیست دنبال nested message بگردی؛ پاسخ مستقیم اینجا در thread ذخیره می‌شود.</p></div></div>
      <div className="reply-grid"><select className="field" value={audience} onChange={(event) => setAudience(event.target.value as AdminAudience)}><option value="user">کاربر</option><option value="creator">سازنده</option><option value="finance">مالی</option><option value="internal">داخلی</option></select><textarea className="textarea" value={body} onChange={(event) => setBody(event.target.value)} placeholder="متن پاسخ به تیکت…" /><PermissionButton role={role} action="reply_ticket" className="btn-green" disabled={!body.trim()} loading={storeActions.pendingKey === `reply-${record.id}`} onClick={() => { if (storeActions.addTicketMessage(record.id, body, audience)) setBody(""); }}>ارسال و ثبت در لاگ</PermissionButton></div>
    </section>
  );
}

function DetailView({ record, role, storeActions, logs, openConfirm, setDirty, setActiveDelegation }: { record: AdminRecord; role: AdminRole; storeActions: ReturnType<typeof useAdminStore>; logs: AdminDecisionLog[]; openConfirm: (state: ConfirmState) => void; setDirty: (dirty: boolean) => void; setActiveDelegation: (value: string) => void }) {
  const [tab, setTab] = useState<DetailTab>("basics");
  function focusCommunicationTarget(targetId: "quick-reply-lane" | "official-decision-lane" | "escalation-box" | "timeline-history" | "delivery-lane") {
    setTab("communications");
    window.setTimeout(() => document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
  }
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key.toLowerCase() === "e") setTab("basics");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="stack">
      <nav className="breadcrumb"><Link href="/admin">ادمین</Link><span>/</span><Link href={`/admin/${record.section}`}>{getSection(record.section).label}</Link><span>/</span><b>{record.title}</b></nav>
      <CaseSnapshotCard record={record} logs={logs} onQuickReply={() => focusCommunicationTarget("quick-reply-lane")} onOfficialDecision={() => focusCommunicationTarget("official-decision-lane")} onEscalate={() => focusCommunicationTarget("escalation-box")} onDelivery={() => focusCommunicationTarget("delivery-lane")} />
      <section className="detail-hero"><div className="chips"><span className="chip">{record.id}</span><span className="chip" style={{ color: statusTone[record.status] }}>{statusLabels[record.status]}</span><span className="chip" style={{ color: priorityTone[record.priority] }}>{priorityLabels[record.priority]}</span></div><h1>{record.title}</h1><p>{record.summary}</p><div className="stage"><span className="active">ثبت</span><span className={cx(["pending", "needs_edit", "escalated"].includes(record.status) && "active")}>بررسی</span><span className={cx(["approved", "published", "paid", "refunded", "blocked", "rejected"].includes(record.status) && "active")}>تصمیم</span><span className={cx(["resolved", "closed"].includes(record.status) && "active")}>بسته</span></div></section>
      <ComplexCasePanel record={record} logs={logs} onQuickReply={() => focusCommunicationTarget("quick-reply-lane")} onOfficialDecision={() => focusCommunicationTarget("official-decision-lane")} onEscalate={() => focusCommunicationTarget("escalation-box")} />
      <ActionOutcomeCard record={record} logs={logs} role={role} storeActions={storeActions} onQuickReply={() => focusCommunicationTarget("quick-reply-lane")} onOfficialDecision={() => focusCommunicationTarget("official-decision-lane")} onEscalate={() => focusCommunicationTarget("escalation-box")} />
      <div className="detail-grid">
        <main className="stack">
          <div className="tabbar surface"><button className={cx(tab === "basics" && "active")} onClick={() => setTab("basics")}>Basics</button><button className={cx(tab === "content" && "active")} onClick={() => setTab("content")}>Content</button><button className={cx(tab === "media" && "active")} onClick={() => setTab("media")}>رسانه</button><button className={cx(tab === "nested" && "active")} onClick={() => setTab("nested")}>Nested</button><button className={cx(tab === "activity" && "active")} onClick={() => setTab("activity")}>Activity</button><button className={cx(tab === "communications" && "active")} onClick={() => setTab("communications")}>ارتباطات کاربر</button></div>
          <TicketQuickReplyPanel record={record} role={role} storeActions={storeActions} />
          {tab === "basics" ? <EditableRecordBasics record={record} role={role} storeActions={storeActions} dirtySignal={setDirty} /> : null}
          {tab === "content" ? <ContentEditor record={record} role={role} storeActions={storeActions} openConfirm={openConfirm} /> : null}
          {tab === "media" ? <RecordMediaPanel record={record} role={role} storeActions={storeActions} openConfirm={openConfirm} /> : null}
          {tab === "nested" ? <NestedEditor record={record} role={role} storeActions={storeActions} openConfirm={openConfirm} /> : null}
          {tab === "activity" ? <ActivityPanel record={record} logs={logs} role={role} storeActions={storeActions} /> : null}
          {tab === "communications" ? <CommunicationCenterPanel record={record} records={storeActions.store.records} role={role} storeActions={storeActions} logs={logs} /> : null}
        </main>
        <DecisionPanel record={record} role={role} storeActions={storeActions} openConfirm={openConfirm} setActiveDelegation={setActiveDelegation} />
      </div>
    </div>
  );
}

function ManualForms({ section, role, storeActions }: { section: AdminSection; role: AdminRole; storeActions: ReturnType<typeof useAdminStore> }) {
  const [user, setUser] = useState({ name: "", phone: "", role: "user" as "user" | "creator" | "supporter", reason: "" });
  const [order, setOrder] = useState({ userName: "", productTitle: "", amount: "", quantity: 1, reason: "" });
  if (section !== "manual_users" && section !== "manual_orders") return null;
  return (
    <section className="surface panel">
      <h2 className="panel-title">{section === "manual_users" ? "ثبت‌نام دستی کاربر/سازنده" : "ثبت سفارش دستی"}</h2>
      {section === "manual_users" ? <div className="form-grid"><input className="field" value={user.name} onChange={(e) => setUser({ ...user, name: e.target.value })} placeholder="نام" /><input className="field" value={user.phone} onChange={(e) => setUser({ ...user, phone: e.target.value })} placeholder="موبایل" /><select className="field" value={user.role} onChange={(e) => setUser({ ...user, role: e.target.value as typeof user.role })}><option value="user">کاربر</option><option value="creator">سازنده</option><option value="supporter">حامی</option></select><input className="field" value={user.reason} onChange={(e) => setUser({ ...user, reason: e.target.value })} placeholder="دلیل اقدام" /><PermissionButton role={role} action="manual_user" className="btn-purple" disabled={!user.name.trim() || !user.phone.trim() || !user.reason.trim()} loading={storeActions.pendingKey.startsWith("manual-user")} onClick={() => storeActions.createManualUser(user)}>ثبت کاربر</PermissionButton></div> : <div className="form-grid"><input className="field" value={order.userName} onChange={(e) => setOrder({ ...order, userName: e.target.value })} placeholder="کاربر" /><input className="field" value={order.productTitle} onChange={(e) => setOrder({ ...order, productTitle: e.target.value })} placeholder="محصول" /><input className="field" value={order.amount} onChange={(e) => setOrder({ ...order, amount: e.target.value })} placeholder="مبلغ" /><input className="field" type="number" value={order.quantity} onChange={(e) => setOrder({ ...order, quantity: Number(e.target.value) || 1 })} placeholder="تعداد" /><input className="field" value={order.reason} onChange={(e) => setOrder({ ...order, reason: e.target.value })} placeholder="دلیل اقدام" /><PermissionButton role={role} action="manual_order" className="btn-purple" disabled={!order.userName.trim() || !order.productTitle.trim() || !order.amount.trim() || !order.reason.trim()} loading={storeActions.pendingKey.startsWith("manual-order")} onClick={() => storeActions.createManualOrder(order)}>ثبت سفارش</PermissionButton></div>}
    </section>
  );
}

function AccessDenied({ role, section }: { role: AdminRole; section: AdminSection }) {
  return <div className="surface panel denied"><h1>دسترسی محدود است</h1><p>{sectionDeniedMessage(role)}</p><p>بخش درخواستی: {getSection(section).label}</p><Link className="btn btn-purple" href="/admin">بازگشت به مرکز عملیات</Link></div>;
}

export default function AdminWorkspace({ section, recordId }: { section: AdminSection; recordId?: string }) {
  // Role is also hydrated from localStorage after mount so the SSR markup stays stable.
  const [role, setRoleState] = useState<AdminRole>("super");

  useEffect(() => {
    const savedRole = window.localStorage.getItem(ROLE_KEY) as AdminRole | null;
    if (savedRole) setRoleState(savedRole);
  }, []);

  const setRole = (value: AdminRole) => {
    setRoleState(value);
    window.localStorage.setItem(ROLE_KEY, value);
  };
  const storeActions = useAdminStore(role);
  const { store } = storeActions;
  const [globalQuery, setGlobalQuery] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);
  const [confirmState, setConfirmState] = useState<ConfirmState | null>(null);
  const [dirty, setDirty] = useState(false);
  const [activeDelegation, setActiveDelegation] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);
  const counts = useMemo(() => adminSections.reduce<Record<string, number>>((acc, item) => { acc[item.id] = recordsForSection(store.records, item.id).length; return acc; }, {}), [store.records]);
  const record = recordId ? store.records.find((item) => item.id === recordId) : undefined;
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setCommandOpen(true); }
      if (event.key === "/" && !(event.target instanceof HTMLInputElement) && !(event.target instanceof HTMLTextAreaElement)) { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key === "Escape") setCommandOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  if (!canViewSection(role, section)) {
    return <div className="admin-shell" dir="rtl"><Sidebar role={role} section="overview" counts={counts} dirty={dirty} /><main className="admin-main"><Topbar role={role} setRole={setRole} query={globalQuery} setQuery={setGlobalQuery} openCommand={() => setCommandOpen(true)} exportJson={storeActions.exportJson} reset={storeActions.reset} /><AccessDenied role={role} section={section} /></main><style jsx global>{adminStyles}</style></div>;
  }
  return (
    <div className="admin-shell" dir="rtl">
      <Sidebar role={role} section={section} counts={counts} dirty={dirty} />
      <main className="admin-main">
        <div ref={(node) => { searchRef.current = node?.querySelector("input") || null; }}><Topbar role={role} setRole={setRole} query={globalQuery} setQuery={setGlobalQuery} openCommand={() => setCommandOpen(true)} exportJson={storeActions.exportJson} reset={storeActions.reset} /></div>
        {activeDelegation ? <div className="impersonation-banner">در حال اقدام به‌جای کاربر: <b>{activeDelegation}</b><button type="button" onClick={() => setActiveDelegation("")}>خروج از حالت نمایندگی</button></div> : null}
        {storeActions.pendingKey ? <div className="loading-strip">در حال ثبت تغییر…</div> : null}
        {record ? <DetailView record={record} role={role} storeActions={storeActions} logs={store.logs} openConfirm={setConfirmState} setDirty={setDirty} setActiveDelegation={setActiveDelegation} /> : section === "overview" ? <Overview records={store.records} logs={store.logs} /> : section === "inbox" ? <ResponseInbox records={store.records} role={role} storeActions={storeActions} globalQuery={globalQuery} /> : section === "media" ? <MediaAccessCenter records={store.records} role={role} storeActions={storeActions} openConfirm={setConfirmState} /> : <><ManualForms section={section} role={role} storeActions={storeActions} /><ListView section={section} records={store.records} role={role} storeActions={storeActions} globalQuery={globalQuery} /></>}
      </main>
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} records={store.records} logs={store.logs} />
      <ConfirmModal state={confirmState} onCancel={() => setConfirmState(null)} />
      <ToastStack toasts={storeActions.toasts} dismissToast={storeActions.dismissToast} undo={storeActions.undo} />
      <style jsx global>{adminStyles}</style>
    </div>
  );
}

const adminStyles = `
  :root { --ink:#21152f; --muted:#665878; --line:#d9c8ee; --paper:#fbf7ff; --cream:#fff7df; --purple:#7c3aed; --deep:#3b146b; --amber:#f6b21a; }
  * { box-sizing:border-box; }
  body { margin:0; background:linear-gradient(135deg,#f8f1ff 0%,#fff7df 48%,#f3e8ff 100%); color:var(--ink); }
  .admin-shell { min-height:100vh; display:flex; align-items:stretch; font-family:inherit; }
  .admin-sidebar { position:fixed; inset-block:0; inset-inline-start:auto; inset-inline-end:0; width:324px; padding:18px; background:linear-gradient(180deg,#3b146b,#5b21b6); border-inline-start:1px solid #7e5ada; overflow:auto; z-index:20; }
  .admin-main { width:calc(100% - 324px); margin-inline-end:324px; padding:24px; display:grid; gap:18px; }
  .brand-block { display:block; text-decoration:none; color:#f4edff; padding:18px; border:1px solid #8b6ef0; border-radius:26px; background:#4c1d95; margin-bottom:14px; }
  .brand-block span { display:block; font-weight:950; font-size:26px; }
  .brand-block small { display:block; color:#d8c8ff; margin-top:4px; }
  .nav-section { border:1px solid #7e5ada; border-radius:22px; margin-top:10px; overflow:hidden; background:#522099; }
  .nav-section summary { cursor:pointer; padding:12px; color:#f4edff; font-size:12px; font-weight:950; display:flex; justify-content:space-between; }
  .nav-section-body { display:grid; gap:8px; padding:0 8px 10px; }
  .nav-link { min-height:50px; border:1px solid #7e5ada; background:#5b21b6; color:#f1eaff; text-decoration:none; border-radius:17px; padding:9px 11px; display:flex; align-items:center; justify-content:space-between; gap:10px; font-weight:950; transition:.16s ease; cursor:pointer; }
  .nav-link:hover { transform:translateY(-2px); border-color:var(--amber); background:#6d28d9; }
  .nav-link.active { background:#f8e8a8; border-color:var(--amber); color:#32154b; }
  .nav-main { display:flex; align-items:center; gap:10px; min-width:0; }
  .nav-icon { width:31px; height:31px; display:grid; place-items:center; border-radius:12px; background:#42177a; color:#f1eaff; flex:0 0 auto; }
  .nav-copy { min-width:0; }
  .nav-copy strong, .nav-copy small { display:block; overflow:hidden; text-overflow:ellipsis; text-wrap:nowrap; }
  .nav-copy small { color:#dccdff; font-size:10px; margin-top:2px; }
  .nav-count { border-radius:999px; min-width:28px; padding:4px 8px; font-size:10px; text-align:center; background:#41157d; color:#f3ecff; }
  .surface { border:1px solid var(--line); background:linear-gradient(135deg,#fbf7ff,#f4edff); border-radius:30px; box-shadow:0 20px 46px rgba(94,72,132,.11); }
  .topbar { padding:12px; display:grid; grid-template-columns:minmax(300px,1fr) auto; gap:12px; align-items:center; position:sticky; top:12px; z-index:15; }
  .search-wrap, .top-actions, .footer-row, .row-actions { display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .search, .field, .textarea, select { border:1px solid #d7c5ea; background:#fbf7ff; color:var(--ink); border-radius:18px; outline:none; font-weight:850; }
  .search, .field, select { min-height:48px; padding:0 14px; width:100%; }
  .textarea { min-height:96px; width:100%; padding:12px; resize:vertical; line-height:1.9; }
  .role-select { min-width:170px; }
  .header { padding:28px; overflow:hidden; position:relative; }
  .eyebrow { color:#7c3aed; font-size:12px; font-weight:950; margin:0 0 6px; }
  .page-title { margin:0; font-size:34px; line-height:1.35; font-weight:950; letter-spacing:-.035em; }
  .page-sub { max-width:880px; color:var(--muted); font-size:14px; font-weight:800; line-height:2; margin:10px 0 0; }
  .panel { padding:20px; }
  .panel-head { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; margin-bottom:16px; }
  .panel-title { margin:0; font-size:21px; font-weight:950; }
  .panel-sub { margin:6px 0 0; color:var(--muted); font-size:12px; font-weight:800; line-height:1.9; }
  .stack { display:grid; gap:16px; }
  .command-grid { display:grid; grid-template-columns:minmax(0,1.35fr) minmax(280px,.65fr); gap:14px; align-items:start; }
  .kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:14px; }
  .kpi { padding:18px; position:relative; overflow:hidden; }
  .kpi p { margin:0; color:#6b5c79; font-weight:900; font-size:13px; }
  .kpi b { display:block; margin-top:16px; font-size:26px; font-weight:950; color:var(--ink); }
  .kpi small { display:block; margin-top:8px; color:#7a6a8e; font-size:12px; font-weight:800; }
  .chips, .filters { display:flex; flex-wrap:wrap; gap:7px; }
  .chip { display:inline-flex; align-items:center; min-height:28px; border-radius:999px; padding:5px 10px; font-size:11px; font-weight:950; border:1px solid currentColor; background:#f5edff; }
  .filter { border:1px solid #d8c8e9; background:#fff7df; color:#4b3f5c; min-height:40px; border-radius:999px; padding:8px 13px; font-size:12px; font-weight:950; cursor:pointer; transition:.16s ease; }
  .filter:hover, .filter.active { background:#7c3aed; color:#f3ecff; border-color:#5b21b6; box-shadow:0 12px 22px rgba(91,33,182,.16); }
  .btn, .mini-btn { border:1px solid transparent; border-radius:16px; min-height:42px; padding:9px 13px; font-size:13px; font-weight:950; cursor:pointer; transition:.16s ease; }
  .btn:hover, .mini-btn:hover { transform:translateY(-1px); filter:saturate(1.04); }
  .btn-purple { background:#7c3aed; color:#25103f; border-color:#5b21b6; }
  .btn-amber { background:#f6b21a; color:#332000; border-color:#c98700; }
  .btn-green { background:#2dd4bf; color:#062f2a; border-color:#0f766e; }
  .btn-rose { background:#fb7185; color:#4a0715; border-color:#be123c; }
  .btn-blue { background:#93c5fd; color:#10213f; border-color:#2563eb; }
  .btn-soft, .mini-btn { background:#e8def8; color:#241636; border-color:#cdb8f5; }
  .btn-disabled, .btn:disabled { opacity:.45; cursor:not-allowed; transform:none; filter:none; }
  .record-list { display:grid; gap:12px; }
  .record-card { display:grid; grid-template-columns:72px 1fr 250px; gap:16px; text-decoration:none; color:inherit; padding:16px; border:1px solid #dccbed; border-radius:26px; background:linear-gradient(135deg,#fffaf0,#f6efff); box-shadow:0 14px 34px rgba(94,72,132,.08); cursor:pointer; transition:.16s ease; }
  .record-card:hover { transform:translateY(-2px); border-color:#9b73ee; }
  .record-compact { grid-template-columns:58px 1fr; }
  .record-title { margin:10px 0 0; font-size:20px; font-weight:950; }
  .record-summary { margin:8px 0 0; color:#665878; line-height:1.9; font-size:13px; font-weight:800; }
  .last-user-message { margin:8px 0 0; border:1px solid #e6bb3f; background:#fff7df; color:#4b3300; border-radius:14px; padding:8px 10px; font-size:12px; font-weight:900; line-height:1.8; }
  .record-index { border:1px solid #d6c4ef; background:#efe4ff; border-radius:22px; display:flex; flex-direction:column; align-items:center; justify-content:center; color:#5b21b6; font-weight:950; }
  .record-index b { font-size:24px; }
  .record-index small { font-size:10px; color:#665878; }
  .next-box { border:1px solid #e6bb3f; background:linear-gradient(135deg,#fff2c8,#ffe7a1); color:#3f2b00; border-radius:18px; padding:14px; font-size:12px; line-height:1.9; font-weight:900; }
  .next-box p { margin:6px 0 0; }
  .meta-line { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; color:#7a6a8e; font-size:11px; font-weight:900; }
  .advanced-filters { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px; margin-top:14px; }
  .view-toggle { display:flex; gap:8px; }
  .bulk-bar { margin-top:14px; padding:12px; border:1px solid #cdb8f5; border-radius:20px; background:#fff7df; display:flex; flex-wrap:wrap; align-items:center; gap:10px; }
  .compact-field { max-width:170px; min-width:130px; }
  .toggle-chip { border:1px solid #d8c8e9; background:#fff7df; border-radius:999px; padding:8px 12px; display:flex; gap:8px; align-items:center; color:#4b3f5c; font-size:12px; font-weight:950; }
  .thread-list { display:grid; gap:8px; margin:14px 0; max-height:360px; overflow:auto; }
  .thread-bubble { border:1px solid #d8c8e9; background:#f8f2ff; border-radius:18px; padding:12px; }
  .thread-internal { background:#fff7df; border-color:#e6bb3f; }
  .thread-bubble b { display:block; font-size:12px; color:#5b21b6; }
  .thread-bubble p { margin:6px 0; line-height:1.9; color:#3a2756; font-weight:850; }
  .reply-grid { display:grid; grid-template-columns:180px minmax(0,1fr) auto; gap:10px; align-items:start; }
  .compact-table table { min-width:760px; }
  .mini-directory { margin-top:12px; display:flex; flex-wrap:wrap; gap:8px; align-items:center; }
  .mini-directory span { border:1px solid #d8c8e9; background:#fff7df; border-radius:999px; padding:7px 10px; font-size:12px; font-weight:900; }
  .selectable-card { position:relative; }
  .select-pill { position:absolute; top:12px; left:12px; z-index:2; background:#fff7df; border:1px solid #d8c8e9; border-radius:999px; padding:6px 10px; font-size:11px; font-weight:900; }
  .table-wrap { overflow:auto; padding:8px; }
  table { width:100%; border-collapse:separate; border-spacing:0 8px; min-width:940px; }
  th { text-align:right; color:#665878; font-size:12px; padding:8px; }
  th button { border:0; background:transparent; cursor:pointer; font-weight:950; color:#5b21b6; }
  td { background:#fbf7ff; border-block:1px solid #dfd3ef; padding:12px; font-weight:850; font-size:13px; }
  tr td:first-child { border-inline-start:1px solid #dfd3ef; border-radius:0 16px 16px 0; }
  tr td:last-child { border-inline-end:1px solid #dfd3ef; border-radius:16px 0 0 16px; }
  td a { color:#3b146b; text-decoration:none; font-weight:950; }
  td small { display:block; color:#7a6a8e; margin-top:4px; }
  .breadcrumb { display:flex; align-items:center; gap:8px; color:#665878; font-weight:900; }
  .breadcrumb a { color:#5b21b6; text-decoration:none; }
  .detail-hero { padding:26px; background:linear-gradient(135deg,#4c1d95,#7c3aed 58%,#f4c84f 180%); border-radius:30px; color:#f4edff; box-shadow:0 24px 54px rgba(76,29,149,.2); }
  .detail-hero h1 { margin:12px 0 0; font-size:34px; font-weight:950; color:#f4edff; }
  .detail-hero p { margin:12px 0 0; line-height:2; color:#e3d7ff; font-size:14px; font-weight:850; }
  .detail-hero .chip { background:#f4edff; color:#35144d; border-color:#cdb8f5; }
  .stage { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin-top:18px; }
  .stage span { border:1px solid #cdb8f5; background:#f4edff; border-radius:16px; padding:10px; color:#3a2756; font-size:11px; font-weight:950; text-align:center; }
  .stage .active { background:#f4c84f; border-color:#d39d05; color:#2b1c00; }
  .detail-grid { display:grid; grid-template-columns:minmax(0,1fr) 340px; gap:16px; align-items:start; }
  .side { position:sticky; top:90px; display:grid; gap:14px; }
  .tabbar { padding:8px; display:flex; gap:8px; flex-wrap:wrap; }
  .tabbar button { border:1px solid #d8c8e9; background:#fff7df; border-radius:16px; padding:10px 14px; cursor:pointer; font-weight:950; }
  .tabbar button.active { background:#7c3aed; color:#f3ecff; border-color:#5b21b6; }
  .edit-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; }
  .edit-grid label, .nested-edit-grid label { color:#665878; font-size:12px; font-weight:950; display:grid; gap:6px; }
  .edit-grid .wide { grid-column:1 / -1; }
  .dirty-chip { border:1px solid #d97706; color:#92400e; background:#fff7df; border-radius:999px; padding:7px 12px; font-size:12px; font-weight:950; }
  .content-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .info { border:1px solid #dfd3ef; background:#f8f2ff; border-radius:18px; padding:12px; }
  .info small { display:block; color:#7a6a8e; font-size:11px; font-weight:950; }
  .mini-area { min-height:84px; margin-top:8px; }
  .add-field-box, .form-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; align-items:end; margin-top:14px; }
  .nested-group { border:1px solid #dccbed; background:#fff7df; border-radius:22px; overflow:hidden; }
  .nested-group summary { cursor:pointer; padding:14px; display:flex; justify-content:space-between; align-items:center; }
  .nested-group b { display:block; }
  .nested-group small { display:block; color:#665878; margin-top:4px; }
  .nested-group i { font-style:normal; border-radius:999px; padding:5px 10px; background:#e8def8; font-weight:950; }
  .nested-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; padding:0 14px 14px; }
  .nested-card, .card { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:20px; padding:12px; }
  .nested-head { display:flex; justify-content:space-between; gap:10px; margin-bottom:10px; }
  .nested-head span { color:#7a6a8e; font-size:11px; font-weight:900; }
  .nested-edit-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; }
  .activity-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .note-list { display:grid; gap:8px; max-height:420px; overflow:auto; }
  .note { border:1px solid #e2d5ef; background:#fff7df; border-radius:16px; padding:10px; color:#4b3f5c; font-size:12px; font-weight:850; line-height:1.8; }
  .note p { margin:6px 0; }
  .action-zone { border:1px solid #cdb8f5; background:linear-gradient(135deg,#f5edff,#fff7df); border-radius:24px; padding:14px; }
  .danger-zone { border:1px solid #fb7185; background:#fff1f2; border-radius:24px; padding:14px; }
  .small-panel a { display:block; color:#5b21b6; font-weight:950; margin-top:10px; text-decoration:none; }
  .modal-backdrop { position:fixed; inset:0; background:rgba(33,21,47,.42); z-index:90; display:grid; place-items:center; padding:20px; }
  .confirm-modal, .command-modal { width:min(680px,100%); background:#fbf7ff; border:1px solid #d8c8e9; border-radius:28px; box-shadow:0 30px 80px rgba(33,21,47,.28); padding:22px; }
  .confirm-danger { border-color:#fb7185; }
  .confirm-modal h2 { margin:0; font-size:24px; }
  .confirm-modal p { line-height:1.9; color:#665878; font-weight:850; }
  .impact-box { border:1px solid #e6bb3f; border-radius:18px; padding:12px; background:#fff7df; margin:12px 0; }
  .impact-box ul { margin:8px 0 0; padding-inline-start:20px; line-height:1.9; }
  .label { display:block; color:#665878; font-size:12px; font-weight:950; margin:10px 0 6px; }
  .command-head { display:flex; gap:8px; align-items:center; }
  .command-input { flex:1; min-height:58px; border:1px solid #d7c5ea; border-radius:18px; padding:0 16px; background:#fbf7ff; outline:none; font-weight:950; }
  .command-results { display:grid; gap:8px; margin-top:14px; max-height:520px; overflow:auto; }
  .command-row { display:grid; grid-template-columns:70px 1fr; gap:8px; text-decoration:none; color:inherit; border:1px solid #dfd3ef; border-radius:16px; padding:12px; background:#fff7df; }
  .command-row span { color:#7c3aed; font-size:11px; font-weight:950; }
  .command-row small { grid-column:2; color:#665878; font-weight:850; }
  .toast-stack { position:fixed; inset-inline-start:20px; inset-block-end:20px; z-index:110; display:grid; gap:10px; width:min(410px,calc(100vw - 40px)); }
  .toast { border:1px solid #cdb8f5; background:#fbf7ff; border-radius:20px; padding:12px; box-shadow:0 18px 45px rgba(33,21,47,.17); display:flex; justify-content:space-between; gap:10px; align-items:flex-start; }
  .toast-error { border-color:#fb7185; }
  .toast-warn { border-color:#f6b21a; }
  .toast b { display:block; font-weight:950; }
  .toast p { margin:5px 0 0; color:#665878; font-size:12px; line-height:1.7; }
  .toast-actions { display:flex; gap:6px; flex-wrap:wrap; }
  .loading-strip { position:fixed; inset-inline:324px 0; inset-block-start:0; background:#f6b21a; color:#332000; text-align:center; padding:7px; font-weight:950; z-index:60; }
  .impersonation-banner { border:1px solid #fb7185; background:#fff1f2; color:#7f1d1d; border-radius:22px; padding:12px 14px; display:flex; justify-content:space-between; gap:10px; align-items:center; font-weight:950; }
  .impersonation-banner button { border:1px solid #fb7185; background:#ffe4e6; border-radius:14px; padding:8px 12px; cursor:pointer; font-weight:950; }
  .chart-grid { display:grid; gap:10px; }
  .bar-row { display:grid; grid-template-columns:90px 1fr 44px; gap:10px; align-items:center; font-weight:950; }
  .bar-row div { height:18px; background:#e8def8; border-radius:999px; overflow:hidden; }
  .bar-row i { display:block; height:100%; background:linear-gradient(90deg,#7c3aed,#f6b21a); border-radius:999px; }

  .channel-row { display:flex; gap:10px; flex-wrap:wrap; margin:10px 0; }
  .channel-row label { border:1px solid #d8c8e9; background:#fff7df; color:#4b3f5c; border-radius:999px; padding:8px 11px; font-size:12px; font-weight:950; display:flex; gap:7px; align-items:center; }
  .communication-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(320px,.8fr); gap:14px; align-items:start; }
  .communication-history { max-height:520px; }
  .muted { color:#665878; font-weight:850; line-height:1.9; }
  .inline-reply { display:flex; flex-direction:column; gap:8px; align-items:flex-start; }
  .inline-reply-box { width:100%; border:1px solid #cdb8f5; background:#f5edff; border-radius:16px; padding:10px; }
  .user-preview { border:1px solid #cdb8f5; background:linear-gradient(135deg,#f5edff,#fff7df); border-radius:18px; padding:12px; margin:10px 0; }
  .user-preview b { display:block; color:#5b21b6; }
  .user-preview small { display:block; margin-top:5px; color:#665878; font-weight:900; }
  .user-preview p { margin:8px 0 0; line-height:1.8; color:#3a2756; font-weight:850; }
  .thread-unread { border-color:#f6b21a; background:#fff7df; box-shadow:0 0 0 2px rgba(246,178,26,.18) inset; }
  .empty-state { border:1px dashed #cdb8f5; border-radius:20px; padding:22px; text-align:center; color:#665878; background:#f8f2ff; }
  .empty-state b { display:block; color:#4c1d95; font-size:17px; }
  .full-card { margin-top:14px; }

  .form-grid.compact { grid-template-columns:160px minmax(180px,1fr) minmax(180px,1fr); margin-top:0; }
  .spinner { width:14px; height:14px; border:2px solid #ccb8ec; border-top-color:#5b21b6; border-radius:999px; display:inline-block; animation:adminSpin .8s linear infinite; margin-inline-end:6px; vertical-align:-2px; }
  @keyframes adminSpin { to { transform:rotate(360deg); } }
  .denied { max-width:680px; margin:70px auto; }

  .communication-helper { margin:0 0 14px; border:1px solid #d8c4f4; background:#f3eefe; color:#3b2169; border-radius:18px; padding:12px 14px; display:grid; gap:4px; font-weight:850; }
  .communication-helper span { color:#6b5a7f; font-size:13px; line-height:1.9; }
  .preview-stack { display:grid; gap:10px; margin:12px 0; }
  .preview-in_app { border-color:#cdb8f5; background:#f5efff; }
  .preview-sms { border-color:#f2d074; background:#fff7df; }
  .preview-email { border-color:#b8ddff; background:#eff7ff; }
  .validation-box { margin:12px 0; border:1px solid #f0a7a7; background:#fff0f0; color:#8a1f1f; border-radius:16px; padding:10px 12px; display:grid; gap:6px; font-size:13px; font-weight:850; }
  .validation-box span { display:block; }
  .conversation-summary { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px; margin-bottom:12px; }
  .conversation-summary span, .mini-stat { border:1px solid #dfd3ef; border-radius:16px; background:#fff7df; padding:10px; font-size:12px; font-weight:900; color:#4b3a63; }
  .sla-dashboard { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; }
  .mini-stat { display:grid; gap:4px; background:linear-gradient(135deg,#fff7df,#f6efff); }
  .mini-stat b { font-size:26px; color:#5b21b6; }
  .mini-stat span { color:#6b5a7f; }
  .sla-pill { display:inline-flex; border-radius:999px; padding:6px 10px; border:1px solid #dfd3ef; background:#f6efff; font-weight:950; }
  .sla-pill.breached { border-color:#f2a4a4; background:#fff0f0; color:#b91c1c; }
  .sla-pill.near_breach { border-color:#f2d074; background:#fff7df; color:#92400e; }
  .sla-pill.healthy { border-color:#bddfcf; background:#edfff5; color:#047857; }
  .escalation-card { margin-top:14px; }
  .bulk-message-field { min-width:240px; }


  .outcome-card { background:linear-gradient(135deg,#fff7df,#f5edff); }
  .outcome-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; }
  .outcome-item { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:18px; padding:12px; display:grid; gap:5px; }
  .outcome-item small { color:#7a6a8e; font-weight:950; }
  .outcome-item b { color:#4c1d95; font-size:14px; line-height:1.7; }
  .outcome-item span { color:#665878; font-size:12px; font-weight:850; }
  .communication-sections { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; align-items:start; }
  .redesigned-communications .card h3 { margin:0 0 8px; color:#3b146b; }
  .preview-shell h3, .timeline-card h3 { margin:0 0 10px; }
  .visual-previews { display:grid; gap:12px; }
  .visual-preview { border:1px solid #d8c8e9; border-radius:20px; padding:12px; background:#f8f2ff; }
  .visual-preview-head { display:flex; justify-content:space-between; gap:10px; margin-bottom:10px; color:#665878; font-size:12px; font-weight:950; }
  .in-app-card { border:1px solid #cdb8f5; background:linear-gradient(135deg,#f5edff,#fff7df); border-radius:18px; padding:14px; box-shadow:0 14px 30px rgba(91,33,182,.09); }
  .in-app-card small, .email-preview small, .sms-bubble small { display:block; color:#7a6a8e; font-weight:900; }
  .in-app-card strong, .email-preview strong { display:block; margin-top:6px; color:#4c1d95; font-weight:950; }
  .in-app-card p, .email-preview p, .sms-bubble p { margin:8px 0 0; line-height:1.9; color:#3a2756; font-weight:850; }
  .sms-bubble { border:1px solid #e6bb3f; background:#fff7df; border-radius:22px 22px 6px 22px; padding:14px; max-width:360px; margin-inline-start:auto; }
  .email-preview { border:1px solid #b8ddff; background:#eff7ff; border-radius:14px; padding:14px; }
  .timeline-list { position:relative; display:grid; gap:10px; padding-inline-start:18px; max-height:620px; overflow:auto; }
  .timeline-list:before { content:""; position:absolute; inset-block:4px; inset-inline-start:7px; width:2px; background:#d8c8e9; }
  .timeline-event { position:relative; border:1px solid #dfd3ef; background:#fbf7ff; border-radius:18px; padding:11px 13px; }
  .timeline-event i { position:absolute; inset-inline-start:-18px; inset-block-start:18px; width:12px; height:12px; border-radius:999px; background:#7c3aed; border:2px solid #f5edff; }
  .timeline-public { border-color:#cdb8f5; background:linear-gradient(135deg,#f8f2ff,#fff7df); }
  .timeline-delivery i { background:#0ea5e9; }
  .timeline-log i { background:#f6b21a; }
  .timeline-notification i { background:#2dd4bf; }
  .timeline-event b { display:block; color:#3b146b; }
  .timeline-event p { margin:5px 0; color:#4b3f5c; line-height:1.8; font-weight:850; }
  .timeline-event small { color:#7a6a8e; font-weight:850; }
  .senior-dashboard { margin-top:0; }
  .senior-grid { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px; margin-bottom:12px; }
  .backlog-list { display:grid; gap:8px; }
  .backlog-row { position:relative; overflow:hidden; border:1px solid #dfd3ef; background:#fbf7ff; border-radius:16px; min-height:42px; display:flex; align-items:center; justify-content:space-between; padding:8px 12px; font-weight:950; }
  .backlog-row i { position:absolute; inset-block:0; inset-inline-start:0; background:rgba(124,58,237,.12); z-index:0; }
  .backlog-row span, .backlog-row b { position:relative; z-index:1; }
  .user-history-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-bottom:12px; }
  .profile-card { border:1px solid #dfd3ef; background:#f8f2ff; border-radius:18px; padding:12px; display:grid; gap:5px; }
  .profile-card b { color:#4c1d95; }
  .profile-card span, .profile-card small { color:#665878; font-weight:850; }
  .internal-log-card { background:linear-gradient(135deg,#fff7df,#fbf7ff); }
  .compact-head { margin-bottom:10px; }
  .preview-card, .timeline-wrapper { min-height:100%; }



  .strong-outcome-card { border-color:#c8b6ef; box-shadow:0 22px 55px rgba(91,33,182,.12); }
  .outcome-hero-row { display:grid; grid-template-columns:1.1fr .9fr; gap:12px; margin-bottom:12px; }
  .outcome-main-box, .outcome-delivery-box { border:1px solid #d8c8e9; background:linear-gradient(135deg,#f5edff,#fff7df); border-radius:22px; padding:16px; display:grid; gap:7px; }
  .outcome-main-box small, .outcome-delivery-box small { color:#6b5a7f; font-weight:950; }
  .outcome-main-box b, .outcome-delivery-box b { color:#3b146b; font-size:18px; line-height:1.7; }
  .outcome-main-box span, .outcome-delivery-box span { color:#665878; font-weight:850; }
  .outcome-delivery-box.danger { border-color:#fb7185; background:#fff1f2; }
  .outcome-delivery-box.success { border-color:#86efac; background:#edfff5; }
  .strong-outcome-grid .outcome-item { min-height:126px; }
  .strong-timeline-card { border-radius:22px; }
  .timeline-kpis { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin:10px 0 12px; }
  .timeline-kpis span { border:1px solid #dfd3ef; background:#fbf7ff; color:#4b3f5c; border-radius:16px; padding:10px; font-size:12px; font-weight:900; }
  .timeline-kpis span b { color:#5b21b6; font-size:17px; }
  .timeline-kpis .danger { border-color:#fb7185; background:#fff1f2; color:#991b1b; }
  .timeline-kpis .success { border-color:#86efac; background:#edfff5; color:#047857; }
  .timeline-kpis .amber { border-color:#e6bb3f; background:#fff7df; color:#92400e; }
  .timeline-filters { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:12px; }
  .timeline-filters button { border:1px solid #d8c8e9; background:#fff7df; color:#3a2756; border-radius:999px; padding:8px 11px; cursor:pointer; font-weight:950; font-size:12px; }
  .timeline-filters button.active { background:#7c3aed; color:#f4edff; border-color:#5b21b6; }
  .visual-timeline-list { padding-inline-start:24px; }
  .visual-timeline-event { padding:0; display:grid; grid-template-columns:1fr; overflow:visible; }
  .visual-timeline-event i { width:28px; height:28px; inset-inline-start:-29px; inset-block-start:16px; display:grid; place-items:center; color:#f4edff; font-style:normal; font-size:10px; font-weight:950; }
  .visual-timeline-event i span { transform:translateY(-1px); }
  .timeline-event-content { padding:13px 14px; }
  .timeline-event-head { display:flex; justify-content:space-between; gap:10px; align-items:center; }
  .timeline-event-head em { font-style:normal; border:1px solid #d8c8e9; background:#f8f2ff; color:#5b21b6; border-radius:999px; padding:4px 8px; font-size:10px; font-weight:950; text-wrap:nowrap; }
  .timeline-meta-row { display:flex; gap:8px; flex-wrap:wrap; align-items:center; color:#7a6a8e; font-size:11px; font-weight:900; }
  .timeline-meta-row strong { color:#3b146b; }
  .timeline-meta-row mark { background:#fff7df; color:#734500; border:1px solid #e6bb3f; border-radius:999px; padding:3px 7px; }
  .tone-danger { border-color:#fb7185; background:#fff1f2; }
  .tone-success { border-color:#86efac; background:#edfff5; }
  .tone-info { border-color:#93c5fd; background:#eff7ff; }
  .tone-purple { border-color:#cdb8f5; background:#f5edff; }
  .tone-amber { border-color:#e6bb3f; background:#fff7df; }
  .tone-muted { background:#fbf7ff; }
  .timeline-empty { margin-top:8px; }
  .strong-senior-dashboard { border-color:#cdb8f5; }
  .strong-senior-grid .mini-stat { min-height:112px; }
  .mini-stat.danger { border-color:#fb7185; background:#fff1f2; }
  .mini-stat.amber { border-color:#e6bb3f; background:#fff7df; }
  .mini-stat small { color:#7a6a8e; font-weight:850; }
  .senior-dashboard-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:12px; margin-top:12px; }
  .senior-block { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:22px; padding:14px; }
  .senior-block h3 { margin:0 0 10px; color:#3b146b; }
  .senior-block.full-width { grid-column:1 / -1; }
  .detailed-backlog-row { display:grid; grid-template-columns:1fr auto; gap:4px 12px; align-items:center; }
  .detailed-backlog-row small { grid-column:1 / -1; color:#665878; position:relative; z-index:1; }
  .senior-alert-list, .failed-message-grid { display:grid; gap:8px; }
  .senior-alert-row { border:1px solid #dfd3ef; background:#fff7df; border-radius:16px; padding:10px; display:grid; gap:4px; color:inherit; text-decoration:none; font-weight:900; }
  .senior-alert-row.breached { border-color:#fb7185; background:#fff1f2; }
  .senior-alert-row.near_breach { border-color:#e6bb3f; background:#fff7df; }
  .senior-alert-row span, .senior-alert-row small { color:#665878; }
  .failed-message-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }
  .failed-message-card { border:1px solid #fb7185; background:#fff1f2; border-radius:16px; padding:11px; display:grid; gap:5px; font-weight:850; }
  .failed-message-card b { color:#991b1b; }
  .failed-message-card p { margin:0; line-height:1.8; color:#4b3f5c; }


  .action-outcome-board { border:1px solid #c4b5fd; background:linear-gradient(135deg,#f4edff,#fff7df); box-shadow:0 24px 60px rgba(91,33,182,.14); overflow:hidden; }
  .outcome-ribbon { margin:-18px -18px 18px; padding:14px 18px; background:linear-gradient(135deg,#4c1d95,#7c3aed); color:#f4edff; display:flex; justify-content:space-between; gap:12px; align-items:center; font-weight:950; }
  .outcome-ribbon span { opacity:.88; }
  .outcome-ribbon b { font-size:15px; }
  .outcome-danger .outcome-ribbon { background:linear-gradient(135deg,#991b1b,#e11d48); }
  .outcome-success .outcome-ribbon { background:linear-gradient(135deg,#065f46,#10b981); }
  .outcome-amber .outcome-ribbon { background:linear-gradient(135deg,#92400e,#f59e0b); color:#2b1c00; }
  .outcome-board-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(360px,.9fr); gap:14px; align-items:stretch; }
  .outcome-primary-card { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:24px; padding:18px; display:grid; gap:8px; }
  .outcome-primary-card small, .outcome-summary-strip small { color:#6b5a7f; font-weight:950; }
  .outcome-primary-card strong { color:#321052; font-size:22px; font-weight:950; line-height:1.6; }
  .outcome-primary-card p { margin:0; color:#4b3f5c; line-height:1.9; font-weight:850; }
  .outcome-primary-card em { font-style:normal; color:#7a6a8e; font-weight:850; }
  .outcome-steps-card { display:grid; gap:8px; }
  .outcome-step { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:18px; padding:10px 12px; display:grid; grid-template-columns:34px 1fr; gap:2px 10px; align-items:center; }
  .outcome-step i { grid-row:1 / span 2; width:30px; height:30px; border-radius:999px; display:grid; place-items:center; background:#e8def8; color:#4c1d95; font-style:normal; font-weight:950; }
  .outcome-step span { color:#6b5a7f; font-size:12px; font-weight:950; }
  .outcome-step b { color:#321052; font-size:13px; line-height:1.6; }
  .outcome-step.done { border-color:#86efac; background:#edfff5; }
  .outcome-step.done i { background:#10b981; color:#ecfdf5; }
  .outcome-step.info { border-color:#93c5fd; background:#eff7ff; }
  .outcome-step.info i { background:#2563eb; color:#eff6ff; }
  .outcome-step.danger { border-color:#fb7185; background:#fff1f2; }
  .outcome-step.danger i { background:#e11d48; color:#fff1f2; }
  .outcome-summary-strip { display:grid; grid-template-columns:1.5fr .8fr .8fr; gap:10px; margin-top:14px; }
  .outcome-summary-strip div { border:1px solid #d8c8e9; background:#fff7df; border-radius:18px; padding:12px; display:grid; gap:4px; }
  .outcome-summary-strip b { color:#321052; line-height:1.7; }
  .outcome-summary-strip span { color:#665878; font-size:12px; font-weight:850; }

  .timeline-pro-card { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:24px; padding:14px; box-shadow:0 18px 42px rgba(91,33,182,.08); }
  .timeline-pro-head { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; margin-bottom:12px; }
  .timeline-pro-head span { color:#7c3aed; font-size:11px; font-weight:950; letter-spacing:.04em; }
  .timeline-pro-head h3 { margin:4px 0 6px; color:#321052; font-size:21px; }
  .timeline-pro-head p { margin:0; color:#665878; line-height:1.8; font-weight:850; }
  .timeline-health { min-width:142px; border:1px solid #86efac; background:#edfff5; border-radius:18px; padding:11px; display:grid; gap:3px; text-align:center; }
  .timeline-health b { color:#047857; }
  .timeline-health small { color:#065f46; font-weight:900; }
  .timeline-health.amber { border-color:#e6bb3f; background:#fff7df; }
  .timeline-health.amber b { color:#92400e; }
  .timeline-health.danger { border-color:#fb7185; background:#fff1f2; }
  .timeline-health.danger b { color:#991b1b; }
  .timeline-digest-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin-bottom:12px; }
  .timeline-digest-grid div { border:1px solid #dfd3ef; background:linear-gradient(135deg,#f8f2ff,#fff7df); border-radius:18px; padding:11px; display:grid; gap:4px; min-height:104px; }
  .timeline-digest-grid small { color:#6b5a7f; font-weight:950; }
  .timeline-digest-grid b { color:#321052; font-size:16px; line-height:1.6; }
  .timeline-digest-grid span { color:#665878; font-size:12px; line-height:1.7; font-weight:850; }
  .pro-filters { margin-top:2px; }
  .timeline-pro-list { position:relative; display:grid; gap:10px; max-height:650px; overflow:auto; padding-inline-start:30px; padding-block:4px; }
  .timeline-pro-list:before { content:""; position:absolute; inset-block:8px; inset-inline-start:14px; width:3px; border-radius:999px; background:linear-gradient(#7c3aed,#f6b21a,#10b981); }
  .timeline-pro-event { position:relative; display:grid; grid-template-columns:34px 1fr; gap:12px; border:1px solid #dfd3ef; background:#fbf7ff; border-radius:20px; padding:12px; box-shadow:0 10px 26px rgba(33,21,47,.04); }
  .timeline-pro-event.public-event { border-color:#cdb8f5; background:linear-gradient(135deg,#f5edff,#fff7df); }
  .timeline-pro-event.failed-event { border-color:#fb7185; background:#fff1f2; }
  .timeline-rail { position:relative; display:grid; place-items:start center; gap:6px; }
  .timeline-rail i { width:34px; height:34px; border-radius:999px; display:grid; place-items:center; background:#7c3aed; color:#f4edff; font-style:normal; font-size:12px; font-weight:950; box-shadow:0 0 0 5px #fbf7ff; }
  .timeline-rail span { color:#7a6a8e; font-size:10px; font-weight:950; }
  .timeline-pro-title { display:flex; justify-content:space-between; gap:10px; align-items:flex-start; }
  .timeline-pro-title b { color:#321052; font-size:15px; line-height:1.7; }
  .timeline-pro-title div { display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end; }
  .timeline-pro-title em, .timeline-pro-title strong { font-style:normal; border:1px solid #d8c8e9; background:#f8f2ff; color:#5b21b6; border-radius:999px; padding:4px 8px; font-size:10px; font-weight:950; }
  .timeline-pro-title strong { color:#334155; background:#fff7df; border-color:#e6bb3f; }
  .timeline-pro-body p { margin:6px 0 8px; color:#4b3f5c; line-height:1.85; font-weight:850; }
  .timeline-pro-meta { display:flex; flex-wrap:wrap; gap:7px; align-items:center; color:#7a6a8e; font-size:11px; font-weight:900; }
  .timeline-pro-meta span, .timeline-pro-meta mark { border:1px solid #e2d5ef; background:#fbf7ff; color:#665878; border-radius:999px; padding:3px 7px; }
  .timeline-pro-meta mark { background:#fff7df; border-color:#e6bb3f; color:#734500; }
  .timeline-pro-event.tone-danger .timeline-rail i { background:#e11d48; }
  .timeline-pro-event.tone-success .timeline-rail i { background:#10b981; }
  .timeline-pro-event.tone-info .timeline-rail i { background:#2563eb; }
  .timeline-pro-event.tone-amber .timeline-rail i { background:#f59e0b; color:#2b1c00; }
  .timeline-pro-event.tone-muted .timeline-rail i { background:#64748b; }

  .senior-command-center { border-color:#cdb8f5; background:linear-gradient(135deg,#f8f2ff,#fff7df); box-shadow:0 24px 58px rgba(91,33,182,.12); }
  .senior-hero { display:flex; justify-content:space-between; gap:14px; align-items:flex-start; border-bottom:1px solid #dfd3ef; padding-bottom:14px; margin-bottom:14px; }
  .senior-hero span { color:#7c3aed; font-size:11px; font-weight:950; letter-spacing:.04em; }
  .senior-hero h2 { margin:5px 0 7px; color:#321052; font-size:25px; }
  .senior-hero p { margin:0; color:#665878; line-height:1.9; font-weight:850; }
  .senior-pressure { min-width:160px; border:1px solid #86efac; background:#edfff5; border-radius:22px; padding:13px; display:grid; gap:4px; text-align:center; }
  .senior-pressure small { color:#065f46; font-weight:950; }
  .senior-pressure b { color:#047857; font-size:28px; }
  .senior-pressure span { color:#065f46; font-weight:950; }
  .senior-pressure.amber { border-color:#e6bb3f; background:#fff7df; }
  .senior-pressure.amber b, .senior-pressure.amber span, .senior-pressure.amber small { color:#92400e; }
  .senior-pressure.danger { border-color:#fb7185; background:#fff1f2; }
  .senior-pressure.danger b, .senior-pressure.danger span, .senior-pressure.danger small { color:#991b1b; }
  .senior-metrics-row { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:10px; margin-bottom:14px; }
  .senior-metrics-row div { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:18px; padding:12px; display:grid; gap:4px; min-height:110px; }
  .senior-metrics-row b { color:#321052; font-size:26px; }
  .senior-metrics-row span { color:#3a2756; font-weight:950; }
  .senior-metrics-row small { color:#665878; font-weight:850; line-height:1.6; }
  .senior-metrics-row .danger { border-color:#fb7185; background:#fff1f2; }
  .senior-metrics-row .amber { border-color:#e6bb3f; background:#fff7df; }
  .senior-metrics-row .success { border-color:#86efac; background:#edfff5; }
  .senior-ops-grid { display:grid; grid-template-columns:minmax(0,1.1fr) minmax(0,.9fr); gap:12px; }
  .senior-ops-card { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:22px; padding:14px; }
  .senior-ops-card.failed-card-pro { grid-column:1 / -1; }
  .senior-card-head { display:flex; justify-content:space-between; gap:10px; margin-bottom:12px; }
  .senior-card-head h3 { margin:0; color:#321052; }
  .senior-card-head span { color:#665878; font-weight:850; font-size:12px; }
  .backlog-table { display:grid; gap:9px; }
  .backlog-pro-row { border:1px solid #e2d5ef; background:#fff7df; border-radius:17px; padding:10px; display:grid; gap:8px; }
  .backlog-name { display:flex; justify-content:space-between; gap:8px; align-items:center; }
  .backlog-name b { color:#321052; }
  .backlog-name small { color:#665878; font-weight:850; }
  .backlog-meter { height:9px; background:#e8def8; border-radius:999px; overflow:hidden; }
  .backlog-meter i { display:block; height:100%; background:linear-gradient(90deg,#7c3aed,#f6b21a); border-radius:999px; }
  .backlog-badges { display:flex; flex-wrap:wrap; gap:6px; }
  .backlog-badges span { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:999px; padding:4px 7px; color:#665878; font-size:11px; font-weight:900; }
  .backlog-badges span.danger { border-color:#fb7185; background:#fff1f2; color:#991b1b; }
  .breach-list-pro { display:grid; gap:8px; }
  .breach-pro-row { border:1px solid #dfd3ef; background:#fff7df; border-radius:17px; padding:11px; display:grid; gap:4px; color:inherit; text-decoration:none; }
  .breach-pro-row.breached { border-color:#fb7185; background:#fff1f2; }
  .breach-pro-row.near_breach { border-color:#e6bb3f; background:#fff7df; }
  .breach-pro-row b { color:#321052; }
  .breach-pro-row span, .breach-pro-row small { color:#665878; font-weight:850; }
  .pro-failed-grid { grid-template-columns:repeat(3,minmax(0,1fr)); }

  .communication-sections { align-items:stretch; }
  .quick-reply-card, .official-decision-card { position:relative; overflow:hidden; }
  .quick-reply-card:before, .official-decision-card:before { content:"پاسخ سریع"; position:absolute; inset-block-start:0; inset-inline-start:0; background:#10b981; color:#ecfdf5; padding:5px 10px; border-radius:0 0 14px 0; font-size:11px; font-weight:950; }
  .official-decision-card:before { content:"تصمیم رسمی"; background:#7c3aed; color:#f4edff; }
  .quick-reply-card h3, .official-decision-card h3 { padding-top:18px; }

  .media-header { padding:24px; }
  .media-kpi-grid { display:grid; grid-template-columns:repeat(5,minmax(0,1fr)); gap:12px; }
  .media-kpi-grid > div { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:22px; padding:14px; display:grid; gap:4px; }
  .media-kpi-grid small { color:#665878; font-weight:950; }
  .media-kpi-grid b { font-size:24px; color:#4c1d95; }
  .add-media-grid, .media-edit-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; }
  .media-edit-grid .wide, .add-media-grid .wide { grid-column:1 / -1; }
  .media-filter-row { display:grid; grid-template-columns:minmax(0,1fr) 190px 190px; gap:10px; margin-bottom:14px; }
  .media-card-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; align-items:start; }
  .media-card-grid.single-record { grid-template-columns:1fr; }
  .media-card { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:26px; padding:12px; display:grid; grid-template-columns:210px minmax(0,1fr); gap:12px; box-shadow:0 16px 34px rgba(33,21,47,.07); }
  .media-card.compact { grid-template-columns:180px minmax(0,1fr); }
  .media-card.needs-action { border-color:#f59e0b; background:#fff7df; }
  .media-preview { width:100%; min-height:170px; max-height:260px; object-fit:cover; border-radius:20px; border:1px solid #d8c8e9; background:#efe4ff; display:block; }
  video.media-preview { object-fit:contain; background:#21152f; }
  .media-preview.placeholder { display:grid; place-items:center; gap:4px; color:#4c1d95; font-weight:950; }
  .media-card-body { display:grid; gap:10px; min-width:0; }
  .media-card-head { display:flex; justify-content:space-between; gap:10px; align-items:flex-start; }
  .media-card-head b, .media-card-head small { display:block; }
  .media-card-head small { color:#665878; font-weight:850; margin-top:3px; }
  .status-pill { border:1px solid currentColor; border-radius:999px; padding:6px 10px; font-size:11px; font-weight:950; background:#f5edff; text-wrap:nowrap; }
  .status-pill.success { color:#059669; }
  .status-pill.danger { color:#e11d48; }
  .status-pill.amber { color:#d97706; }
  .status-pill.info { color:#2563eb; }
  .media-meta-row { display:flex; flex-wrap:wrap; gap:7px; color:#665878; font-size:11px; font-weight:950; }
  .media-meta-row span { border:1px solid #d8c8e9; border-radius:999px; padding:5px 9px; background:#f4edff; }
  .media-actions { align-items:stretch; }

  @media (max-width:1200px) { .media-kpi-grid, .media-card-grid { grid-template-columns:1fr; } .media-card { grid-template-columns:1fr; } .admin-sidebar { width:280px; } .admin-main { width:calc(100% - 280px); margin-inline-end:280px; } .loading-strip { inset-inline-end:0; inset-inline-start:280px; } .kpi-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .detail-grid, .command-grid { grid-template-columns:1fr; } .side { position:static; } .record-card { grid-template-columns:66px 1fr; } .next-box { grid-column:1 / -1; } }
  @media (max-width:1024px) { .media-filter-row, .add-media-grid, .media-edit-grid { grid-template-columns:1fr; } .communication-grid { grid-template-columns:1fr; } .reply-grid { grid-template-columns:1fr; } .admin-shell { display:block; } .admin-sidebar { position:relative; width:auto; inset:auto; max-height:none; } .admin-main { width:100%; margin-inline-end:0; padding:16px; } .loading-strip { inset-inline:0; } .topbar { position:relative; top:auto; grid-template-columns:1fr; } .advanced-filters, .edit-grid, .content-grid, .nested-list, .activity-grid, .add-field-box, .form-grid { grid-template-columns:1fr 1fr; } }
  @media (max-width:768px) { .admin-main { padding:12px; } .page-title { font-size:27px; } .kpi-grid, .advanced-filters, .edit-grid, .content-grid, .nested-list, .activity-grid, .add-field-box, .form-grid { grid-template-columns:1fr; } .record-card { grid-template-columns:1fr; } .record-index { min-height:70px; } .top-actions, .search-wrap { align-items:stretch; } .top-actions > *, .search-wrap > * { width:100%; } .stage { grid-template-columns:1fr 1fr; } }


  /* Final operational communication polish */
  .outcome-command-board { border-width:2px; border-color:#a78bfa; background:linear-gradient(135deg,#f3eaff,#fff2bd); box-shadow:0 30px 80px rgba(76,29,149,.18); }
  .outcome-hero-line { display:flex; justify-content:space-between; gap:16px; align-items:stretch; border-bottom:1px solid #d8c8e9; padding-bottom:16px; margin-bottom:16px; }
  .outcome-hero-line span { color:#6d28d9; font-size:12px; font-weight:950; letter-spacing:.05em; }
  .outcome-hero-line h2 { margin:5px 0 7px; color:#2e0d4f; font-size:26px; line-height:1.45; }
  .outcome-hero-line p { margin:0; color:#4b3f5c; line-height:1.85; font-weight:850; }
  .outcome-status-pill { min-width:180px; border:1px solid #c4b5fd; background:#f8f2ff; border-radius:24px; padding:14px; display:grid; gap:5px; text-align:center; }
  .outcome-status-pill small { color:#6b5a7f; font-weight:950; }
  .outcome-status-pill b { color:#4c1d95; font-size:20px; }
  .outcome-status-pill i { color:#7a6a8e; font-style:normal; font-weight:850; }
  .outcome-verdict-grid { display:grid; grid-template-columns:minmax(0,1fr) minmax(330px,.85fr); gap:14px; }
  .outcome-verdict-card { border:1px solid #cdb8f5; background:#fbf7ff; border-radius:26px; padding:18px; display:grid; gap:8px; }
  .outcome-verdict-card small { color:#6b5a7f; font-weight:950; }
  .outcome-verdict-card strong { color:#2e0d4f; font-size:24px; line-height:1.6; }
  .outcome-verdict-card p { margin:0; color:#4b3f5c; line-height:1.9; font-weight:900; }
  .outcome-verdict-card em { color:#7a6a8e; font-style:normal; font-weight:850; }
  .outcome-mini-flow { display:grid; gap:9px; }
  .outcome-flow-node { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:18px; padding:11px; display:grid; grid-template-columns:34px 1fr; gap:3px 10px; align-items:center; }
  .outcome-flow-node i { grid-row:1 / span 2; width:30px; height:30px; display:grid; place-items:center; border-radius:999px; background:#e8def8; color:#4c1d95; font-style:normal; font-weight:950; }
  .outcome-flow-node span { color:#6b5a7f; font-size:12px; font-weight:950; }
  .outcome-flow-node b { color:#2e0d4f; font-size:13px; line-height:1.6; }
  .outcome-flow-node.done { border-color:#86efac; background:#edfff5; }
  .outcome-flow-node.done i { background:#10b981; color:#ecfdf5; }
  .outcome-flow-node.danger { border-color:#fb7185; background:#fff1f2; }
  .outcome-flow-node.danger i { background:#e11d48; color:#fff1f2; }
  .outcome-answer-row { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-top:14px; }
  .outcome-answer-row div { border:1px solid #d8c8e9; background:#fff7df; border-radius:18px; padding:12px; display:grid; gap:4px; min-height:86px; }
  .outcome-answer-row small { color:#6b5a7f; font-weight:950; }
  .outcome-answer-row b { color:#321052; line-height:1.65; }
  .outcome-answer-row span { color:#665878; font-size:12px; font-weight:850; }
  .outcome-empty-board { display:flex; gap:14px; align-items:center; border:2px dashed #c4b5fd; background:#f8f2ff; }
  .outcome-empty-icon { width:58px; height:58px; border-radius:22px; display:grid; place-items:center; background:#7c3aed; color:#f4edff; font-size:28px; font-weight:950; }
  .outcome-empty-board span { color:#7c3aed; font-weight:950; }
  .outcome-empty-board h2 { margin:4px 0; color:#321052; }
  .outcome-empty-board p { margin:0; color:#665878; line-height:1.8; font-weight:850; }

  .timeline-command-card { border:1px solid #cdb8f5; background:linear-gradient(135deg,#fbf7ff,#fff7df); border-radius:26px; padding:16px; box-shadow:0 18px 44px rgba(76,29,149,.1); }
  .timeline-command-head { display:flex; justify-content:space-between; gap:14px; align-items:flex-start; margin-bottom:14px; }
  .timeline-command-head span { color:#7c3aed; font-size:11px; font-weight:950; letter-spacing:.05em; }
  .timeline-command-head h3 { margin:4px 0 6px; color:#321052; font-size:24px; }
  .timeline-command-head p { margin:0; color:#665878; line-height:1.8; font-weight:850; }
  .timeline-score-badge { min-width:95px; border:1px solid #86efac; background:#edfff5; border-radius:22px; padding:12px; display:grid; text-align:center; gap:3px; }
  .timeline-score-badge b { color:#047857; font-size:26px; }
  .timeline-score-badge small { color:#065f46; font-weight:950; }
  .timeline-score-badge.amber { border-color:#e6bb3f; background:#fff7df; }
  .timeline-score-badge.amber b, .timeline-score-badge.amber small { color:#92400e; }
  .timeline-score-badge.danger { border-color:#fb7185; background:#fff1f2; }
  .timeline-score-badge.danger b, .timeline-score-badge.danger small { color:#991b1b; }
  .timeline-stage-map { position:relative; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-bottom:12px; }
  .timeline-stage-map:before { content:""; position:absolute; inset-inline:28px; top:25px; height:3px; background:linear-gradient(90deg,#7c3aed,#f6b21a,#10b981); border-radius:999px; }
  .timeline-stage-node { position:relative; z-index:1; border:1px solid #dfd3ef; background:#fbf7ff; border-radius:20px; padding:12px; display:grid; gap:5px; min-height:138px; }
  .timeline-stage-node i { width:32px; height:32px; border-radius:999px; display:grid; place-items:center; background:#e8def8; color:#4c1d95; font-style:normal; font-weight:950; box-shadow:0 0 0 6px #fbf7ff; }
  .timeline-stage-node small { color:#6b5a7f; font-weight:950; }
  .timeline-stage-node b { color:#321052; line-height:1.6; }
  .timeline-stage-node span { color:#665878; font-size:12px; line-height:1.75; font-weight:850; }
  .timeline-stage-node.done { border-color:#86efac; background:#edfff5; }
  .timeline-stage-node.done i { background:#10b981; color:#ecfdf5; }
  .timeline-stage-node.amber { border-color:#e6bb3f; background:#fff7df; }
  .timeline-stage-node.amber i { background:#f59e0b; color:#2b1c00; }
  .timeline-stage-node.danger { border-color:#fb7185; background:#fff1f2; }
  .timeline-stage-node.danger i { background:#e11d48; color:#fff1f2; }
  .timeline-kpi-strip { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:9px; margin-bottom:10px; }
  .timeline-kpi-strip div { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:16px; padding:10px; display:grid; gap:2px; }
  .timeline-kpi-strip b { color:#321052; font-size:18px; }
  .timeline-kpi-strip span { color:#665878; font-size:12px; font-weight:850; }
  .timeline-readable-list { position:relative; display:grid; gap:12px; max-height:720px; overflow:auto; padding:6px 0 6px 18px; }
  .timeline-readable-list:before { content:""; position:absolute; inset-block:10px; inset-inline-start:16px; width:4px; border-radius:999px; background:linear-gradient(#7c3aed,#f6b21a,#10b981); }
  .timeline-readable-event { position:relative; display:grid; grid-template-columns:46px 1fr; gap:12px; align-items:start; border:1px solid #dfd3ef; background:#fbf7ff; border-radius:22px; padding:12px; box-shadow:0 12px 30px rgba(33,21,47,.05); }
  .timeline-readable-event.public-event { border-color:#c4b5fd; background:linear-gradient(135deg,#f5edff,#fff7df); }
  .timeline-readable-event.failed-event { border-color:#fb7185; background:#fff1f2; }
  .timeline-marker { display:grid; place-items:center; gap:4px; }
  .timeline-marker i { width:42px; height:42px; border-radius:16px; display:grid; place-items:center; background:#7c3aed; color:#f4edff; font-style:normal; font-weight:950; box-shadow:0 0 0 5px #fbf7ff; }
  .timeline-marker span { color:#7a6a8e; font-size:10px; font-weight:950; }
  .timeline-readable-body header { display:flex; justify-content:space-between; gap:10px; align-items:flex-start; }
  .timeline-readable-body header b { color:#321052; font-size:15px; line-height:1.6; }
  .timeline-readable-body header small { display:block; color:#7a6a8e; font-weight:850; margin-top:2px; }
  .timeline-tags { display:flex; flex-wrap:wrap; gap:5px; justify-content:flex-end; }
  .timeline-tags em, .timeline-tags strong, .timeline-tags mark { font-style:normal; border:1px solid #d8c8e9; background:#f8f2ff; color:#5b21b6; border-radius:999px; padding:4px 8px; font-size:10px; font-weight:950; }
  .timeline-tags strong { background:#fff7df; border-color:#e6bb3f; color:#734500; }
  .timeline-tags mark { background:#edfff5; border-color:#86efac; color:#065f46; }
  .timeline-readable-body p { margin:8px 0; color:#4b3f5c; line-height:1.85; font-weight:850; }
  .timeline-readable-body footer { display:flex; flex-wrap:wrap; gap:7px; }
  .timeline-readable-body footer span { border:1px solid #e2d5ef; background:#fbf7ff; border-radius:999px; padding:4px 8px; color:#665878; font-size:11px; font-weight:900; }
  .timeline-readable-event.tone-danger .timeline-marker i { background:#e11d48; }
  .timeline-readable-event.tone-success .timeline-marker i { background:#10b981; }
  .timeline-readable-event.tone-info .timeline-marker i { background:#2563eb; }
  .timeline-readable-event.tone-amber .timeline-marker i { background:#f59e0b; color:#2b1c00; }
  .rich-empty { border:1px dashed #c4b5fd; background:#f8f2ff; border-radius:22px; padding:18px; display:grid; gap:7px; }

  /* Outcome Summary Card - جدید و برجسته */
  .outcome-summary-card {
    border-radius: 20px;
    padding: 16px 20px;
    margin-bottom: 16px;
    border: 1px solid #c4b5fd;
    background: linear-gradient(135deg, #f5edff, #fff7df);
  }
  .outcome-summary-card.tone-success {
    border-color: #86efac;
    background: linear-gradient(135deg, #edfff5, #f0fdf4);
  }
  .outcome-summary-card.tone-amber {
    border-color: #e6bb3f;
    background: linear-gradient(135deg, #fff7df, #fefce8);
  }
  .outcome-summary-card.tone-danger {
    border-color: #fb7185;
    background: linear-gradient(135deg, #fff1f2, #fef2f2);
  }
  .outcome-summary-card.tone-info {
    border-color: #93c5fd;
    background: linear-gradient(135deg, #eff6ff, #f0f9ff);
  }

  .outcome-main {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 12px;
  }
  .outcome-status {
    display: flex;
    gap: 12px;
    align-items: flex-start;
  }
  .status-dot {
    width: 14px;
    height: 14px;
    border-radius: 999px;
    margin-top: 6px;
    flex-shrink: 0;
  }
  .dot-success { background: #10b981; }
  .dot-amber { background: #f59e0b; }
  .dot-danger { background: #e11d48; }
  .dot-info { background: #3b82f6; }

  .outcome-status b {
    font-size: 17px;
    color: #321052;
    display: block;
    margin-bottom: 4px;
  }
  .outcome-status p {
    margin: 0;
    color: #665878;
    font-size: 13px;
    line-height: 1.6;
    font-weight: 850;
  }

  .outcome-kpis {
    display: flex;
    gap: 16px;
    flex-shrink: 0;
  }
  .outcome-kpis div {
    text-align: center;
    min-width: 68px;
  }
  .outcome-kpis b {
    font-size: 20px;
    color: #321052;
    display: block;
    line-height: 1.2;
  }
  .outcome-kpis small {
    font-size: 11px;
    color: #6b5a7f;
    font-weight: 950;
  }

  .latest-public-preview {
    border-top: 1px solid #d8c8e9;
    padding-top: 12px;
    margin-top: 8px;
  }
  .latest-public-preview small {
    color: #7a6a8e;
    font-weight: 950;
    font-size: 11px;
  }
  .latest-public-preview p {
    margin: 6px 0 0;
    color: #4b3f5c;
    font-size: 14px;
    line-height: 1.7;
    font-weight: 850;
  }

  .improved-timeline .timeline-readable-event {
    border-radius: 18px;
    padding: 14px 16px;
  }
  .rich-empty b { color:#321052; font-size:16px; }
  .rich-empty p, .rich-empty span { color:#665878; line-height:1.8; font-weight:850; }

  .senior-response-pro { border-width:2px; }
  .senior-leader-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin-bottom:12px; }
  .leader-metric { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:20px; padding:13px; display:grid; gap:5px; min-height:124px; }
  .leader-metric small { color:#6b5a7f; font-weight:950; }
  .leader-metric b { color:#321052; font-size:27px; line-height:1.35; }
  .leader-metric span { color:#665878; line-height:1.65; font-size:12px; font-weight:850; }
  .leader-metric.danger { border-color:#fb7185; background:#fff1f2; }
  .leader-metric.amber { border-color:#e6bb3f; background:#fff7df; }
  .sla-distribution-bar { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; margin-bottom:13px; }
  .sla-dist-item { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:16px; padding:10px; display:flex; justify-content:space-between; align-items:center; gap:8px; }
  .sla-dist-item b { color:#321052; font-size:20px; }
  .sla-dist-item span { color:#665878; font-weight:950; font-size:12px; }
  .sla-dist-item.danger { border-color:#fb7185; background:#fff1f2; }
  .sla-dist-item.amber { border-color:#e6bb3f; background:#fff7df; }
  .sla-dist-item.purple { border-color:#c4b5fd; background:#f8f2ff; }
  .senior-pro-grid { grid-template-columns:minmax(0,1.35fr) minmax(0,.9fr); }
  .backlog-pro-row.detailed { padding:12px; border-radius:20px; }

  .communication-split-workspace { background:linear-gradient(135deg,#fbf7ff,#fff8d9); }
  .communication-decision-lanes { display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1fr); gap:14px; align-items:stretch; }
  .lane-card { border-width:2px; min-height:520px; }
  .lane-title { display:flex; gap:11px; align-items:flex-start; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid #dfd3ef; }
  .lane-title i { width:36px; height:36px; border-radius:14px; display:grid; place-items:center; font-style:normal; font-weight:950; }
  .lane-title h3 { margin:0 0 5px; color:#321052; }
  .lane-title p { margin:0; color:#665878; line-height:1.75; font-weight:850; }
  .lane-quick { border-color:#86efac; background:#edfff5; }
  .lane-quick .lane-title i { background:#10b981; color:#ecfdf5; }
  .lane-official { border-color:#c4b5fd; background:#f8f2ff; }
  .lane-official .lane-title i { background:#7c3aed; color:#f4edff; }
  .decision-required-box { border:1px solid #c4b5fd; background:#fbf7ff; border-radius:18px; padding:11px; display:grid; gap:9px; margin:8px 0; }
  .decision-required-box b { color:#4c1d95; }
  .compact-errors { margin-top:8px; }
  .communication-followup-grid { display:grid; grid-template-columns:minmax(330px,.72fr) minmax(0,1.28fr); gap:14px; margin-top:14px; align-items:start; }

  .inline-preview-box { margin-top:12px; border:1px solid #d8c8e9; border-radius:18px; background:#fbf7ff; padding:12px; display:grid; gap:10px; }
  .inline-preview-box h4 { margin:0; color:#321052; font-size:13px; font-weight:950; }
  .official-preview { background:#f6efff; border-color:#c4b5fd; }
  .timeline-only-grid { grid-template-columns:1fr; }
  .lane-card .preview-card { background:transparent; border:0; padding:0; }
  .conversation-link-tags { display:flex; gap:6px; flex-wrap:wrap; margin-top:6px; }
  .conversation-link-tags span { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:999px; padding:4px 8px; color:#665878; font-size:10px; font-weight:900; }

  .outcome-command-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:14px; padding-top:13px; border-top:1px dashed #d8c8e9; }
  .outcome-command-actions.empty-actions { padding-top:10px; border-top:0; }
  .outcome-mini-action { border-color:#c4b5fd; background:#f8f2ff; color:#4c1d95; }
  .outcome-mini-action.green { border-color:#86efac; background:#edfff5; color:#065f46; }
  .outcome-mini-action.purple { border-color:#c4b5fd; background:#f1e7ff; color:#4c1d95; }
  .outcome-mini-action.amber { border-color:#e6bb3f; background:#fff7df; color:#734500; }
  .timeline-triage-board { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin:12px 0 14px; }
  .triage-card { border:1px solid #dfd3ef; background:#fbf7ff; border-radius:18px; padding:12px; min-height:142px; display:grid; gap:6px; align-content:start; box-shadow:0 10px 26px rgba(33,21,47,.04); }
  .triage-card small { color:#7a6a8e; font-weight:950; font-size:11px; }
  .triage-card b { color:#321052; font-size:14px; line-height:1.6; }
  .triage-card p { margin:0; color:#4b3f5c; line-height:1.75; font-weight:850; font-size:12px; }
  .triage-card span { color:#7a6a8e; font-weight:900; font-size:11px; }
  .triage-card.user-last { border-color:#c4b5fd; background:linear-gradient(135deg,#f8f2ff,#fbf7ff); }
  .triage-card.admin-last { border-color:#86efac; background:#edfff5; }
  .triage-card.delivery-last { border-color:#93c5fd; background:#eff6ff; }
  .triage-card.sla-last { border-color:#dfd3ef; background:#fbf7ff; }
  .triage-card.danger { border-color:#fb7185; background:#fff1f2; }
  .triage-card.amber { border-color:#e6bb3f; background:#fff7df; }
  .empty-action-hints { margin-top:10px; border:1px solid #dfd3ef; background:#fbf7ff; border-radius:14px; padding:10px; }
  .empty-action-hints span { color:#5b21b6; font-weight:900; }
  .timeline-filter-empty { border-color:#e6bb3f; background:#fff7df; }
  .senior-action-strip { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:10px; margin-bottom:13px; }
  .senior-action-strip div { border:1px solid #c4b5fd; background:linear-gradient(135deg,#f8f2ff,#fff7df); border-radius:18px; padding:12px; display:grid; gap:4px; }
  .senior-action-strip small { color:#7a6a8e; font-weight:950; }
  .senior-action-strip b { color:#321052; font-size:16px; }
  .senior-action-strip span { color:#665878; font-weight:850; line-height:1.65; font-size:12px; }
  .strong-helper { border:1px solid #c4b5fd; background:linear-gradient(135deg,#f8f2ff,#fff8d9); border-radius:18px; padding:12px; margin-bottom:10px; display:grid; gap:5px; }
  .communication-route-tabs { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:14px; }
  .communication-route-tabs a { text-decoration:none; border:1px solid #d8c8e9; background:#fbf7ff; color:#4c1d95; border-radius:999px; padding:8px 12px; font-size:12px; font-weight:950; }


  .communication-action-bar { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; margin:12px 0 14px; }
  .communication-action-bar a { border:1px solid #d8c8e9; background:#fbf7ff; color:#321052; text-decoration:none; border-radius:18px; padding:12px; display:grid; gap:5px; box-shadow:0 10px 28px rgba(33,21,47,.05); }
  .communication-action-bar a b { font-size:14px; font-weight:950; }
  .communication-action-bar a span { color:#665878; font-size:12px; font-weight:850; line-height:1.6; }
  .communication-action-bar .actionbar-primary { border-color:#86efac; background:#edfff5; }
  .communication-action-bar .actionbar-purple { border-color:#c4b5fd; background:#f5edff; }
  .communication-action-bar .actionbar-amber { border-color:#e6bb3f; background:#fff7df; }
  .outcome-actionbar-title { margin-top:14px; border-top:1px dashed #d8c8e9; padding-top:12px; display:flex; justify-content:space-between; gap:10px; align-items:center; }
  .outcome-actionbar-title b { color:#321052; font-size:15px; }
  .outcome-actionbar-title span { color:#665878; font-weight:850; font-size:12px; }
  .outcome-sticky-actions { border-top:0; margin-top:8px; padding-top:0; background:linear-gradient(135deg,#f8f2ff,#fff7df); border:1px solid #d8c8e9; border-radius:18px; padding:10px; }
  .outcome-mini-action.primary-action { min-width:180px; font-weight:950; }
  .timeline-grouped-stack { display:grid; gap:14px; }
  .timeline-event-group { border:1px solid #dfd3ef; border-radius:24px; background:#fbf7ff; overflow:hidden; box-shadow:0 12px 30px rgba(33,21,47,.04); }
  .timeline-event-group.group-user { border-color:#c4b5fd; background:#f7f1ff; }
  .timeline-event-group.group-admin { border-color:#86efac; background:#edfff5; }
  .timeline-event-group.group-decision { border-color:#e6bb3f; background:#fff7df; }
  .timeline-event-group.group-delivery { border-color:#bfdbfe; background:#eff6ff; }
  .timeline-event-group.group-audit { border-color:#e2d5ef; background:#f8f5fb; }
  .timeline-group-head { width:100%; border:0; background:transparent; display:flex; justify-content:space-between; align-items:center; gap:12px; text-align:right; padding:13px 14px; cursor:pointer; }
  .timeline-group-head b { color:#321052; font-size:16px; }
  .timeline-group-head span { display:block; color:#665878; font-weight:850; font-size:12px; margin-top:4px; }
  .group-head-meta { display:flex; align-items:center; gap:8px; flex-wrap:wrap; justify-content:flex-end; }
  .group-head-meta strong { background:#321052; color:#f8f2ff; border-radius:999px; padding:5px 10px; }
  .group-head-meta em { border:1px solid #d8c8e9; background:#fbf7ff; color:#665878; border-radius:999px; padding:4px 8px; font-size:11px; font-style:normal; font-weight:900; }
  .group-head-meta em.danger { color:#9f1239; border-color:#fb7185; background:#fff1f2; }
  .group-head-meta i { color:#7c3aed; font-size:12px; font-style:normal; font-weight:950; }
  .timeline-group-collapsed { border-top:1px solid #dfd3ef; padding:12px 14px; display:grid; gap:5px; }
  .timeline-group-collapsed small { color:#7a6a8e; font-weight:900; }
  .timeline-group-collapsed b { color:#321052; }
  .timeline-group-collapsed p { margin:0; color:#665878; font-weight:850; line-height:1.8; }
  .timeline-group-events { display:grid; gap:10px; padding:0 12px 12px; }
  .timeline-more-hint { border:1px dashed #d8c8e9; color:#665878; background:#fbf7ff; border-radius:14px; padding:10px; text-align:center; font-weight:900; }
  .event-body-public { color:#2f1853 !important; background:#fff7df; border:1px solid #f3d987; border-radius:14px; padding:8px 10px; }
  .official-decision-mode-banner { border:1px solid #c4b5fd; background:#f5edff; border-radius:18px; padding:11px 12px; display:grid; gap:4px; margin-bottom:10px; }
  .official-decision-mode-banner b { color:#321052; font-size:15px; }
  .official-decision-mode-banner span { color:#665878; font-weight:850; line-height:1.7; font-size:12px; }
  .official-decision-mode-banner.refund { border-color:#86efac; background:#edfff5; }
  .official-decision-mode-banner.report { border-color:#e6bb3f; background:#fff7df; }

  .outcome-priority-strip { margin:14px 0 4px; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }
  .priority-action { border:1px solid #d8c8e9; border-radius:18px; padding:12px 13px; min-height:72px; display:grid; align-content:center; gap:4px; text-align:right; cursor:pointer; box-shadow:0 12px 26px rgba(33,21,47,.07); color:#321052; text-decoration:none; }
  .priority-action b { font-size:15px; font-weight:950; color:#2f1853; }
  .priority-action span { font-size:12px; color:#665878; font-weight:900; }
  .priority-reply { background:linear-gradient(135deg,#edfff5,#f8f2ff); border-color:#86efac; }
  .priority-decision { background:linear-gradient(135deg,#f5edff,#fff7df); border-color:#c4b5fd; }
  .priority-escalate { background:linear-gradient(135deg,#fff7df,#fbf7ff); border-color:#e6bb3f; }
  .priority-delivery { background:linear-gradient(135deg,#eff6ff,#fbf7ff); border-color:#93c5fd; }
  .empty-priority-actions { grid-template-columns:repeat(3,minmax(0,1fr)); margin-top:14px; }
  .timeline-group-toolbar { margin:10px 0 12px; border:1px solid #d8c8e9; background:#fbf7ff; border-radius:18px; padding:10px 12px; display:flex; justify-content:space-between; align-items:center; gap:12px; }
  .timeline-group-toolbar b { color:#321052; font-weight:950; display:block; }
  .timeline-group-toolbar span { color:#665878; font-weight:850; font-size:12px; line-height:1.8; }
  .timeline-toolbar-actions { display:flex; flex-wrap:wrap; gap:8px; }
  .timeline-toolbar-actions button { cursor:pointer; border:1px solid #c4b5fd; background:#f5edff; color:#4c1d95; border-radius:999px; padding:8px 11px; font-weight:950; }
  .communication-work-queue { display:grid; grid-template-columns:1.35fr repeat(3,minmax(0,1fr)); gap:10px; margin:12px 0 14px; }
  .queue-now-card, .queue-action-card { border:1px solid #d8c8e9; border-radius:20px; padding:13px; background:#fbf7ff; display:grid; gap:5px; text-decoration:none; color:#321052; box-shadow:0 12px 28px rgba(33,21,47,.05); }
  .queue-now-card { background:linear-gradient(135deg,#f8f2ff,#fff8d9); border-color:#c4b5fd; }
  .queue-now-card small, .queue-action-card span { color:#665878; font-weight:900; font-size:12px; }
  .queue-now-card b, .queue-action-card b { color:#321052; font-weight:950; font-size:15px; }
  .queue-now-card span { color:#7c2d12; font-weight:900; font-size:12px; }
  .queue-action-card.reply { border-color:#86efac; background:#edfff5; }
  .queue-action-card.decision { border-color:#c4b5fd; background:#f5edff; }
  .queue-action-card.escalate { border-color:#e6bb3f; background:#fff7df; }

  .outcome-primary-command-row { border:2px solid #7c3aed; border-radius:20px; background:linear-gradient(135deg,#f6f0ff,#fff7df); padding:12px 14px; display:flex; justify-content:space-between; gap:12px; align-items:center; margin:12px 0 10px; box-shadow:0 16px 36px rgba(109,40,217,.10); }
  .outcome-primary-command-row small { color:#6b5a7f; font-weight:950; display:block; font-size:11px; }
  .outcome-primary-command-row b { color:#321052; font-size:16px; font-weight:950; }
  .outcome-primary-command-row span { color:#5b21b6; font-weight:900; font-size:12px; line-height:1.8; max-width:46%; }
  .timeline-operator-capsule { margin:12px 0; border:2px solid #c4b5fd; border-radius:22px; background:linear-gradient(135deg,#fbf7ff,#fff8d9); padding:13px; display:grid; grid-template-columns:1fr 2.2fr; gap:12px; align-items:center; box-shadow:0 14px 34px rgba(72,35,126,.07); }
  .timeline-operator-capsule small { color:#6b5a7f; font-weight:950; font-size:11px; }
  .timeline-operator-capsule b { color:#321052; font-weight:950; line-height:1.8; }
  .timeline-operator-capsule ul { list-style:none; padding:0; margin:0; display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:8px; }
  .timeline-operator-capsule li { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:15px; padding:8px 10px; display:grid; gap:3px; }
  .timeline-operator-capsule li span { color:#7a6a8e; font-weight:900; font-size:11px; }
  .timeline-operator-capsule li b { color:#321052; font-size:12px; overflow:hidden; text-overflow:ellipsis; }
  .timeline-filters button:first-child { border-color:#7c3aed; background:#f5edff; }

  .outcome-direct-board { border-width:2px; border-color:#c4b5fd; }
  .always-visible-actions { position:relative; z-index:2; }
  .outcome-inline-action-deck { margin:14px 0 16px; border:1px solid #c4b5fd; border-radius:22px; background:linear-gradient(135deg,#fbf7ff,#f6f0ff); padding:14px; display:grid; gap:12px; box-shadow:0 16px 36px rgba(72,35,126,.08); }
  .inline-action-head { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; }
  .inline-action-head b { color:#321052; font-weight:950; font-size:16px; }
  .inline-action-head span { color:#665878; font-weight:850; font-size:12px; line-height:1.8; }
  .inline-action-tabs { display:flex; flex-wrap:wrap; gap:8px; }
  .inline-action-tabs button { border:1px solid #d8c8e9; background:#fbf7ff; color:#321052; border-radius:999px; padding:8px 12px; cursor:pointer; font-weight:950; }
  .inline-action-tabs button.active { background:#6d28d9; color:#fdf7e7; border-color:#6d28d9; }
  .inline-action-form { border:1px solid #dfd3ef; border-radius:18px; background:#fffaf0; padding:12px; display:grid; gap:10px; }
  .inline-form-footer { display:flex; flex-wrap:wrap; gap:8px; align-items:center; justify-content:flex-start; }
  .compact-note { min-height:58px; }
  .outcome-secondary-link-row { display:flex; flex-wrap:wrap; gap:8px; padding-top:10px; border-top:1px solid #dfd3ef; }
  .communication-queue-focus-board { display:grid; grid-template-columns:1.35fr repeat(3,minmax(0,1fr)); gap:10px; margin:0 0 14px; }
  .queue-focus-main, .queue-focus-tile { border:1px solid #d8c8e9; border-radius:22px; padding:14px; background:#fbf7ff; box-shadow:0 12px 28px rgba(33,21,47,.05); display:grid; gap:5px; }
  .queue-focus-main { background:linear-gradient(135deg,#f6f0ff,#fff8d9); border-color:#c4b5fd; }
  .queue-focus-main small, .queue-focus-tile span { color:#665878; font-weight:900; font-size:12px; }
  .queue-focus-main b, .queue-focus-tile b { color:#321052; font-weight:950; line-height:1.8; }
  .queue-focus-main p, .queue-focus-tile small { margin:0; color:#7a6a8e; font-weight:850; font-size:12px; line-height:1.7; }
  .queue-focus-tile.hot { background:#fff7df; border-color:#e6bb3f; }
  .queue-focus-tile.danger { background:#fff1f2; border-color:#fda4af; }
  .timeline-next-hint { margin:10px 0 0; border:1px dashed #c4b5fd; background:#f8f2ff; border-radius:14px; padding:9px 10px; display:flex; gap:8px; align-items:center; flex-wrap:wrap; }
  .timeline-next-hint b { color:#321052; font-weight:950; }
  .timeline-next-hint span { color:#5b21b6; font-weight:900; }


  .case-snapshot-card { border:2px solid #c4b5fd; background:linear-gradient(135deg,#f8f2ff,#fff8d9); border-radius:26px; padding:15px; display:grid; gap:13px; box-shadow:0 18px 45px rgba(72,35,126,.10); }
  .case-snapshot-card.danger { border-color:#fb7185; background:linear-gradient(135deg,#fff1f2,#fff7df); }
  .case-snapshot-card.amber { border-color:#e6bb3f; background:linear-gradient(135deg,#fff7df,#f8f2ff); }
  .case-snapshot-card.complex { outline:2px solid rgba(124,58,237,.14); }
  .case-snapshot-main { display:flex; justify-content:space-between; align-items:flex-start; gap:14px; }
  .case-snapshot-main small, .case-snapshot-grid span { color:#6b5a7f; font-weight:950; font-size:11px; }
  .case-snapshot-main h2 { margin:3px 0 5px; color:#321052; font-size:22px; }
  .case-snapshot-main p { margin:0; color:#4b3f5c; font-weight:850; line-height:1.75; }
  .case-primary-cta { cursor:pointer; border:0; border-radius:18px; background:#6d28d9; color:#fdf7e7; padding:12px 18px; font-weight:950; min-width:150px; box-shadow:0 12px 26px rgba(109,40,217,.22); }
  .case-snapshot-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }
  .case-snapshot-grid div { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:18px; padding:10px; display:grid; gap:4px; }
  .case-snapshot-grid b { color:#321052; overflow:hidden; text-overflow:ellipsis; text-wrap:nowrap; }
  .case-snapshot-grid small { color:#7a6a8e; font-weight:850; }
  .case-blocker-strip { border:1px solid #e6bb3f; background:#fff7df; border-radius:16px; padding:10px 12px; display:flex; gap:10px; flex-wrap:wrap; align-items:center; }
  .case-blocker-strip b { color:#7c2d12; }
  .case-blocker-strip span { color:#5f4420; font-weight:850; line-height:1.7; }
  .complex-case-panel { border-color:#c4b5fd; background:linear-gradient(135deg,#fbf7ff,#fff8d9); }
  .complex-blockers { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; margin-bottom:12px; }
  .complex-blockers div { border:1px solid #e6bb3f; background:#fff7df; border-radius:18px; padding:10px; display:grid; gap:4px; }
  .complex-blockers b { color:#7c2d12; }
  .complex-blockers span { color:#5f4420; font-weight:850; line-height:1.7; }
  .guided-checklist { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:10px; }
  .guided-step { cursor:pointer; text-align:right; border:1px solid #d8c8e9; background:#fbf7ff; border-radius:18px; padding:12px; display:grid; gap:6px; min-height:120px; }
  .guided-step i { width:28px; height:28px; border-radius:999px; background:#f5edff; display:grid; place-items:center; color:#5b21b6; font-style:normal; font-weight:950; }
  .guided-step b { color:#321052; }
  .guided-step span { color:#665878; font-weight:850; line-height:1.65; font-size:12px; }
  .guided-step.done { border-color:#86efac; background:#edfff5; }
  .guided-step.done i { background:#10b981; color:#ecfdf5; }
  .timeline-view-controls { display:flex; flex-wrap:wrap; justify-content:space-between; gap:10px; margin:10px 0 12px; }
  .segmented-control { border:1px solid #d8c8e9; background:#fbf7ff; border-radius:999px; padding:4px; display:flex; flex-wrap:wrap; gap:4px; }
  .segmented-control button { cursor:pointer; border:0; background:transparent; color:#5b4b69; border-radius:999px; padding:7px 10px; font-weight:950; }
  .segmented-control button.active { background:#6d28d9; color:#fdf7e7; }
  .field:disabled, .textarea:disabled, select:disabled { opacity:.65; cursor:not-allowed; background:#f3edf8; }

  @media (max-width:1100px) { .communication-decision-lanes, .communication-followup-grid, .outcome-verdict-grid, .outcome-answer-row, .timeline-stage-map, .timeline-kpi-strip, .senior-leader-grid, .sla-distribution-bar, .senior-pro-grid, .timeline-triage-board, .senior-action-strip, .communication-action-bar, .outcome-priority-strip, .communication-work-queue, .communication-queue-focus-board, .case-snapshot-grid, .complex-blockers, .guided-checklist, .timeline-operator-capsule, .timeline-operator-capsule ul { grid-template-columns:1fr; } .timeline-stage-map:before { display:none; } .timeline-group-toolbar, .outcome-primary-command-row { align-items:flex-start; flex-direction:column; } .outcome-primary-command-row span { max-width:100%; } }
`;
