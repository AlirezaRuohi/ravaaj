"use client";

import type { AdminDecisionLog, AdminRecord, AdminSlaStatus } from "../_lib/admin-types";

type CaseAction = () => void;

function cx(...items: Array<string | false | undefined>) {
  return items.filter(Boolean).join(" ");
}

function statusFromSla(record: AdminRecord): AdminSlaStatus {
  if (record.slaStatus) return record.slaStatus;
  if (record.priority === "critical" || record.riskLevel === "بحرانی") return "near_breach";
  return "healthy";
}

function latestIso(...values: Array<string | undefined>) {
  return values.find(Boolean) || "";
}

function compactText(value?: string, fallback = "—") {
  const clean = (value || "").trim();
  if (!clean) return fallback;
  return clean.length > 150 ? `${clean.slice(0, 150)}…` : clean;
}

function conversationSignals(record: AdminRecord, logs: AdminDecisionLog[]) {
  const messages = record.conversations?.flatMap((conversation) => conversation.messages || []) || [];
  const deliveries = record.conversations?.flatMap((conversation) => conversation.deliveries || []) || [];
  const plainMessages = record.messages || [];
  const communications = record.communications || [];
  const notifications = record.notifications || [];
  const latestUserMessage = [...messages.filter((message) => message.role === "user" || message.role === "creator"), ...plainMessages.filter((message) => message.role === "user" || message.role === "creator")]
    .sort((a, b) => latestIso(b.createdAtIso, b.createdAt).localeCompare(latestIso(a.createdAtIso, a.createdAt)))[0];
  const latestAdminMessage = [...messages.filter((message) => message.role === "admin" || message.role === "finance"), ...plainMessages.filter((message) => message.role === "admin" || message.role === "finance")]
    .sort((a, b) => latestIso(b.createdAtIso, b.createdAt).localeCompare(latestIso(a.createdAtIso, a.createdAt)))[0];
  const latestDelivery = [...deliveries, ...communications, ...notifications]
    .sort((a, b) => latestIso((b as any).readAtIso, (b as any).deliveredAtIso, (b as any).sentAtIso, (b as any).createdAtIso, (b as any).createdAt).localeCompare(latestIso((a as any).readAtIso, (a as any).deliveredAtIso, (a as any).sentAtIso, (a as any).createdAtIso, (a as any).createdAt)))[0] as any;
  const failed = deliveries.filter((item) => item.status === "failed").length + communications.filter((item) => item.status === "failed" || item.deliveryStatus === "failed").length + notifications.filter((item) => item.status === "failed").length;
  const delivered = deliveries.filter((item) => ["delivered", "read"].includes(item.status)).length + communications.filter((item) => ["delivered", "read"].includes(item.status) || ["delivered", "read"].includes(item.deliveryStatus || "draft")).length + notifications.filter((item) => ["delivered", "read"].includes(item.status)).length;
  const read = deliveries.filter((item) => item.status === "read").length + communications.filter((item) => item.status === "read" || item.deliveryStatus === "read").length + notifications.filter((item) => item.status === "read").length;
  const publicEvents = messages.filter((message) => message.audience !== "internal").length + plainMessages.filter((message) => !message.internal).length + communications.filter((item) => item.audience !== "internal").length;
  const latestPublicBody = latestUserMessage?.body || latestAdminMessage?.body || communications[0]?.body || record.summary;
  const latestPublicTitle = latestUserMessage?.subject || latestUserMessage?.body || latestAdminMessage?.subject || communications[0]?.subject || "ارتباط عمومی ثبت نشده";
  return {
    latestUserMessage,
    latestAdminMessage,
    latestDelivery,
    failed,
    delivered,
    read,
    publicEvents,
    latestPublicBody,
    latestPublicTitle,
    latestLog: logs.find((log) => log.recordId === record.id),
  };
}

function caseSignals(record: AdminRecord, logs: AdminDecisionLog[]) {
  const kpis = conversationSignals(record, logs);
  const sla = statusFromSla(record);
  const openReports = (record.reports || []).filter((item) => ["open", "in_review"].includes(item.status)).length;
  const openRequests = (record.requests || []).filter((item) => ["new", "waiting_creator"].includes(item.status)).length;
  const openRefund = record.section === "refunds" && !["refunded", "rejected", "closed", "resolved"].includes(record.status);
  const openTicket = record.section === "tickets" && !["answered", "closed", "resolved"].includes(record.status);
  const settlementSensitive = record.section === "settlements" || record.related?.some((item) => item.section === "settlements") || record.riskFlags?.some((flag) => flag.includes("تسویه"));
  const riskCritical = record.riskLevel === "بحرانی" || record.priority === "critical";
  const deliveryProblem = kpis.failed > 0;
  const needsReplyNow = Boolean(record.needsAdminReply || record.unreadByAdmin || openTicket || openRequests);
  const blockers = [
    openRefund && settlementSensitive ? "refund باز است و تسویه/پرداخت مرتبط دارد؛ قبل از آزادسازی تسویه تصمیم مالی را ثبت کن." : "",
    deliveryProblem ? "یک یا چند پیام ناموفق است؛ وضعیت تحویل را به‌روزرسانی یا ارسال را دوباره شبیه‌سازی کن." : "",
    needsReplyNow ? "آخرین حرکت از سمت کاربر است؛ قبل از بستن پرونده پاسخ عمومی ثبت کن." : "",
    openReports ? `${openReports.toLocaleString("fa-IR")} گزارش باز یا در حال بررسی وجود دارد؛ نتیجه گزارش باید عمومی و قابل پیگیری باشد.` : "",
    sla === "breached" ? "SLA breach شده؛ پرونده باید ارجاع یا فوراً پاسخ داده شود." : "",
    sla === "near_breach" ? "SLA نزدیک breach است؛ پرونده را در صف فوری نگه دار." : "",
  ].filter(Boolean);
  const complexityScore = [openRefund, openTicket, openReports > 0, openRequests > 0, settlementSensitive, deliveryProblem, riskCritical, sla !== "healthy"].filter(Boolean).length;
  const primaryAction: "quick_reply" | "official_decision" | "escalate" | "delivery" = needsReplyNow ? "quick_reply" : openRefund || openReports ? "official_decision" : sla === "breached" || riskCritical ? "escalate" : deliveryProblem ? "delivery" : "quick_reply";
  return { kpis, sla, openReports, openRequests, openRefund, openTicket, settlementSensitive, blockers, complexityScore, isComplex: complexityScore >= 3, primaryAction };
}

export function CaseSnapshotCard({ record, logs, onQuickReply, onOfficialDecision, onEscalate, onDelivery }: { record: AdminRecord; logs: AdminDecisionLog[]; onQuickReply: CaseAction; onOfficialDecision: CaseAction; onEscalate: CaseAction; onDelivery: CaseAction }) {
  const state = caseSignals(record, logs);
  const actionLabel = state.primaryAction === "quick_reply" ? "پاسخ سریع" : state.primaryAction === "official_decision" ? "تصمیم رسمی" : state.primaryAction === "escalate" ? "ارجاع" : "تحویل";
  const actionHandler = state.primaryAction === "quick_reply" ? onQuickReply : state.primaryAction === "official_decision" ? onOfficialDecision : state.primaryAction === "escalate" ? onEscalate : onDelivery;
  const deliveryLabel = state.kpis.failed ? "ناموفق" : state.kpis.read ? "خوانده‌شده" : state.kpis.delivered ? "تحویل‌شده" : "بدون ارسال";
  return (
    <section className={cx("case-snapshot-card", state.isComplex && "complex", state.sla === "breached" && "danger", state.sla === "near_breach" && "amber")} aria-label="خلاصه فشرده پرونده">
      <div className="case-snapshot-main">
        <div>
          <small>خلاصه عملیاتی پرونده</small>
          <h2>{state.isComplex ? "پرونده پیچیده" : state.primaryAction === "quick_reply" ? "نیازمند پاسخ" : state.primaryAction === "official_decision" ? "نیازمند تصمیم رسمی" : state.primaryAction === "escalate" ? "نیازمند ارجاع" : "نیازمند بررسی تحویل"}</h2>
          <p>{compactText(state.kpis.latestPublicBody, record.summary)}</p>
        </div>
        <button type="button" className="case-primary-cta" onClick={actionHandler}>{actionLabel}</button>
      </div>
      <div className="case-snapshot-grid">
        <div><span>آخرین پیام کاربر</span><b>{compactText(state.kpis.latestUserMessage?.body || state.kpis.latestUserMessage?.subject, "ثبت نشده")}</b><small>{state.kpis.latestUserMessage?.createdAt || "—"}</small></div>
        <div><span>تحویل/خواندن</span><b>{deliveryLabel}</b><small>{state.kpis.failed ? `${state.kpis.failed.toLocaleString("fa-IR")} خطا` : `${state.kpis.read.toLocaleString("fa-IR")} خوانده`}</small></div>
        <div><span>SLA</span><b>{state.sla === "breached" ? "Breach" : state.sla === "near_breach" ? "نزدیک breach" : "سالم"}</b><small>{record.slaDueAt || "مهلت عادی"}</small></div>
        <div><span>اقدام بعدی</span><b>{actionLabel}</b><small>{record.assignee}</small></div>
      </div>
      {state.blockers.length ? <div className="case-blocker-strip"><b>{state.blockers.length.toLocaleString("fa-IR")} نکته حساس</b><span>{state.blockers[0]}</span></div> : null}
    </section>
  );
}

export function ComplexCasePanel({ record, logs, onQuickReply, onOfficialDecision, onEscalate }: { record: AdminRecord; logs: AdminDecisionLog[]; onQuickReply: CaseAction; onOfficialDecision: CaseAction; onEscalate: CaseAction }) {
  const state = caseSignals(record, logs);
  if (!state.isComplex && !state.blockers.length) return null;
  const hasPublicReason = Boolean(state.kpis.latestAdminMessage?.publicReason || state.kpis.latestLog?.publicReason || record.publicResponseTemplate);
  const steps = [
    { title: "پیام کاربر خوانده شود", done: !record.unreadByAdmin, action: onQuickReply, hint: record.unreadByAdmin ? "پیام خوانده‌نشده وجود دارد." : "پیام‌های کاربر خوانده شده‌اند." },
    { title: "تصمیم رسمی/دلیل عمومی ثبت شود", done: hasPublicReason, action: onOfficialDecision, hint: "برای refund/report/رد/اصلاح، دلیل عمومی لازم است." },
    { title: "تحویل/خواندن پیام بررسی شود", done: !state.kpis.failed && (state.kpis.delivered > 0 || state.kpis.read > 0), action: onQuickReply, hint: state.kpis.failed ? "پیام ناموفق وجود دارد." : "وضعیت تحویل قابل قبول است." },
    { title: "ارجاع یا بستن پرونده", done: ["closed", "resolved", "answered"].includes(record.status), action: onEscalate, hint: "اگر چند ریسک همزمان وجود دارد، پرونده را به تیم مقصد ارجاع بده." },
  ];
  return (
    <section className="surface panel complex-case-panel">
      <div className="panel-head"><div><h2 className="panel-title">حالت پرونده پیچیده</h2><p className="panel-sub">این پرونده چند سیگنال همزمان دارد؛ مسیر تصمیم را مرحله‌ای جلو ببر تا اقدام متناقض ثبت نشود.</p></div><span className="chip">امتیاز پیچیدگی {state.complexityScore.toLocaleString("fa-IR")}</span></div>
      <div className="complex-blockers">{state.blockers.length ? state.blockers.map((item) => <div key={item}><b>هشدار</b><span>{item}</span></div>) : <div><b>بدون هشدار بحرانی</b><span>با این حال چک‌لیست تصمیم را کامل کن.</span></div>}</div>
      <div className="guided-checklist">{steps.map((step, index) => <button type="button" key={step.title} className={cx("guided-step", step.done && "done")} onClick={step.action}><i>{step.done ? "✓" : index + 1}</i><b>{step.title}</b><span>{step.hint}</span></button>)}</div>
    </section>
  );
}
