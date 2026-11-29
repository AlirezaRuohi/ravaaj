"use client";

import Link from "next/link";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";
import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock3,
  FileText,
  Flag,
  Inbox,
  LifeBuoy,
  MessageSquareReply,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  AdminToast,
  Badge,
  Button,
  Card,
  FilterSelect,
  PageHeader,
  RiskBadge,
  StatusBadge,
  cn,
} from "./AdminPrimitives";
import {
  getRisk,
  getStatus,
  type AnyRecord,
} from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { isValidTextInput } from "@/lib/validation/input-validation";
import { TicketAttachmentField, TicketAttachmentLink } from "@/components/support/TicketAttachmentField";
import { ticketRequest, TICKET_FILE_LIMIT, type TicketAttachment } from "@/lib/support/ticket-files";

type CaseKind = "tickets" | "complaints";
type DetailTab = "summary" | "conversation" | "actions" | "timeline";
type ToastMessage = { type: "ok" | "error" | "warning"; text: string } | null;

const SUPPORT_PAGE_SIZE = 8;

type CaseForm = {
  title: string;
  subject: string;
  body: string;
  audienceId: string;
  complainantUserId: string;
  audienceName: string;
  ticketType: string;
  complaintType: string;
  againstType: string;
  againstId: string;
  relatedEntityType: string;
  relatedEntityId: string;
  priority: string;
  riskLevel: string;
  status: string;
  dueAt: string;
  assignedTeam: string;
  assignedAdminId: string;
  evidenceIds: string;
  channels: string;
  internalNote: string;
};

const PRIORITY_OPTIONS = [
  { value: "all", label: "همه اولویت‌ها" },
  { value: "normal", label: "عادی" },
  { value: "important", label: "مهم" },
  { value: "urgent", label: "فوری" },
  { value: "critical", label: "بحرانی" },
];

const RISK_OPTIONS = [
  { value: "all", label: "همه ریسک‌ها" },
  { value: "low", label: "کم" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "بالا" },
  { value: "critical", label: "بحرانی" },
];

const TICKET_STATUS_OPTIONS = [
  { value: "all", label: "همه وضعیت‌ها" },
  { value: "open", label: "باز" },
  { value: "in_review", label: "در بررسی" },
  { value: "waiting_user", label: "منتظر کاربر" },
  { value: "waiting_creator", label: "منتظر سازنده" },
  { value: "answered", label: "پاسخ داده‌شده" },
  { value: "escalated", label: "ارجاع‌شده" },
  { value: "resolved", label: "حل‌شده" },
  { value: "closed", label: "بسته" },
];

const COMPLAINT_STATUS_OPTIONS = [
  { value: "all", label: "همه وضعیت‌ها" },
  { value: "open", label: "باز" },
  { value: "in_review", label: "در بررسی" },
  { value: "waiting_evidence", label: "منتظر مدرک" },
  { value: "waiting_response", label: "منتظر پاسخ طرف مقابل" },
  { value: "escalated", label: "ارجاع‌شده" },
  { value: "resolved", label: "حل‌شده" },
  { value: "rejected", label: "رد شده" },
  { value: "closed", label: "بسته" },
];

const TEAM_OPTIONS = [
  { value: "", label: "بدون ارجاع" },
  { value: "Support", label: "پشتیبانی" },
  { value: "Trust & Safety", label: "اعتماد و ایمنی" },
  { value: "Finance", label: "مالی" },
  { value: "Content", label: "محتوا" },
  { value: "Legal", label: "حقوقی" },
];

const TYPE_OPTIONS = {
  tickets: [
    { value: "support", label: "پشتیبانی عمومی" },
    { value: "campaign", label: "همراهی/کمپین" },
    { value: "payment", label: "پرداخت" },
    { value: "evidence", label: "درخواست مدرک" },
    { value: "technical", label: "فنی" },
  ],
  complaints: [
    { value: "general", label: "عمومی" },
    { value: "external_payment", label: "پرداخت خارج از رواج" },
    { value: "misleading_media", label: "رسانه/تصویر گمراه‌کننده" },
    { value: "delivery_delay", label: "تأخیر تحویل" },
    { value: "abuse", label: "تخلف/سوءاستفاده" },
  ],
};

const RELATED_TYPE_OPTIONS = [
  { value: "", label: "بدون اتصال" },
  { value: "product", label: "محصول" },
  { value: "campaign", label: "همراهی/کمپین" },
  { value: "need", label: "نیاز" },
  { value: "idea", label: "ایده" },
  { value: "user", label: "کاربر" },
  { value: "creator", label: "سازنده" },
  { value: "media", label: "رسانه" },
  { value: "payment", label: "پرداخت" },
];

function emptyForm(kind: CaseKind): CaseForm {
  return {
    title: "",
    subject: "",
    body: "",
    audienceId: "",
    complainantUserId: "",
    audienceName: "",
    ticketType: kind === "tickets" ? "support" : "",
    complaintType: kind === "complaints" ? "general" : "",
    againstType: "product",
    againstId: "",
    relatedEntityType: "",
    relatedEntityId: "",
    priority: kind === "tickets" ? "normal" : "important",
    riskLevel: kind === "tickets" ? "low" : "medium",
    status: "open",
    dueAt: "",
    assignedTeam: kind === "tickets" ? "Support" : "Trust & Safety",
    assignedAdminId: "",
    evidenceIds: "",
    channels: "dashboard, notification",
    internalNote: "",
  };
}

function toFaNumber(value: number | string) {
  return new Intl.NumberFormat("fa-IR").format(Number(value) || 0);
}

function statusOptions(kind: CaseKind) {
  return kind === "tickets" ? TICKET_STATUS_OPTIONS : COMPLAINT_STATUS_OPTIONS;
}

function titleOf(kind: CaseKind) {
  return kind === "tickets" ? "مرکز تیکت‌ها" : "مرکز شکایت‌ها و گزارش تخلف";
}

function descriptionOf(kind: CaseKind) {
  return kind === "tickets"
    ? "صف پشتیبانی واقعی با پاسخ ادمین، ارجاع، SLA، یادداشت داخلی و بستن پرونده."
    : "داوری و رسیدگی به شکایت‌ها با Evidence، تصمیم، Enforcement، ارجاع و ثبت دلیل.";
}

function apiPath(kind: CaseKind, id?: string) {
  return `/api/admin/${kind}${id ? `/${encodeURIComponent(id)}` : ""}`;
}

function getCaseTitle(row: AnyRecord) {
  return String(row.subject ?? row.title ?? row.id ?? "بدون عنوان");
}

function getOwner(row: AnyRecord, kind: CaseKind) {
  return kind === "tickets"
    ? String(row.audienceName ?? row.audienceId ?? row.userId ?? "—")
    : String(row.complainantName ?? row.complainantUserId ?? row.userId ?? "—");
}

function getRelated(row: AnyRecord, kind: CaseKind) {
  if (kind === "complaints") {
    return (
      [row.againstType, row.againstId].filter(Boolean).join(" · ") ||
      [row.relatedEntityType, row.relatedEntityId]
        .filter(Boolean)
        .join(" · ") ||
      "—"
    );
  }
  return (
    [row.relatedEntityType, row.relatedEntityId].filter(Boolean).join(" · ") ||
    "—"
  );
}

function priorityLabel(priority: unknown) {
  return PRIORITY_OPTIONS.find((option) => option.value === priority)?.label ?? "عادی";
}

function priorityTone(
  priority?: string,
): "slate" | "amber" | "rose" | "violet" {
  if (priority === "critical") return "rose";
  if (priority === "urgent") return "amber";
  if (priority === "important") return "violet";
  return "slate";
}

function patchFormFromRecord(row: AnyRecord, kind: CaseKind): CaseForm {
  const form = emptyForm(kind);
  return {
    ...form,
    title: String(row.title ?? row.subject ?? ""),
    subject: String(row.subject ?? row.title ?? ""),
    body: String(row.body ?? row.message ?? ""),
    audienceId: String(row.audienceId ?? row.userId ?? ""),
    complainantUserId: String(row.complainantUserId ?? row.userId ?? ""),
    audienceName: String(row.audienceName ?? row.complainantName ?? ""),
    ticketType: String(row.ticketType ?? row.category ?? form.ticketType),
    complaintType: String(row.complaintType ?? form.complaintType),
    againstType: String(row.againstType ?? form.againstType),
    againstId: String(row.againstId ?? ""),
    relatedEntityType: String(row.relatedEntityType ?? ""),
    relatedEntityId: String(row.relatedEntityId ?? ""),
    priority: String(row.priority ?? form.priority),
    riskLevel: String(getRisk(row) ?? form.riskLevel),
    status: String(getStatus(row) ?? form.status),
    dueAt: String(row.dueAt ?? ""),
    assignedTeam: String(row.assignedTeam ?? form.assignedTeam),
    assignedAdminId: String(row.assignedAdminId ?? ""),
    evidenceIds: Array.isArray(row.evidenceIds)
      ? row.evidenceIds.join(", ")
      : String(row.evidenceIds ?? ""),
    channels: Array.isArray(row.channels)
      ? row.channels.join(", ")
      : String(row.channels ?? form.channels),
    internalNote: String(row.internalNote ?? ""),
  };
}

export function SupportCaseAdminClient({
  kind,
  initialId,
}: {
  kind: CaseKind;
  initialId?: string;
}) {
  const isDetailPage = Boolean(initialId);
  const basePath = kind === "tickets" ? "/admin/tickets" : "/admin/complaints";
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [selectedId, setSelectedId] = useState(initialId ?? "");
  const sendingReplyRef = useRef(false);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [risk, setRisk] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastMessage>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState<CaseForm>(() => emptyForm(kind));
  const [replyText, setReplyText] = useState("");
  const [replyAttachment, setReplyAttachment] = useState<File | null>(null);
  const [noteText, setNoteText] = useState("");
  const [decisionText, setDecisionText] = useState("");
  const [enforcementText, setEnforcementText] = useState("");
  const [closeReason, setCloseReason] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteReason, setDeleteReason] = useState("");
  const [queuePage, setQueuePage] = useState(1);

  const selected = useMemo(
    () => rows.find((row) => String(row.id) === selectedId) ?? rows[0] ?? null,
    [rows, selectedId],
  );

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (q && !JSON.stringify(row).toLowerCase().includes(q)) return false;
      if (status !== "all" && !String(getStatus(row)).includes(status))
        return false;
      if (priority !== "all" && String(row.priority ?? "normal") !== priority)
        return false;
      if (risk !== "all" && String(getRisk(row)) !== risk) return false;
      return true;
    });
  }, [rows, query, status, priority, risk]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredRows.length / SUPPORT_PAGE_SIZE),
  );
  const safeQueuePage = Math.min(queuePage, totalPages);
  const pagedRows = useMemo(() => {
    const start = (safeQueuePage - 1) * SUPPORT_PAGE_SIZE;
    return filteredRows.slice(start, start + SUPPORT_PAGE_SIZE);
  }, [filteredRows, safeQueuePage]);

  const updateQuery = (value: string) => {
    setQuery(value);
    setQueuePage(1);
  };
  const updateStatus = (value: string) => {
    setStatus(value);
    setQueuePage(1);
  };
  const updatePriority = (value: string) => {
    setPriority(value);
    setQueuePage(1);
  };
  const updateRisk = (value: string) => {
    setRisk(value);
    setQueuePage(1);
  };

  const stats = useMemo(() => {
    const open = rows.filter(
      (row) =>
        !["closed", "resolved", "removed", "rejected"].includes(
          String(getStatus(row)),
        ),
    ).length;
    const urgent = rows.filter((row) =>
      ["urgent", "critical"].includes(String(row.priority)),
    ).length;
    const critical = rows.filter(
      (row) => String(getRisk(row)) === "critical",
    ).length;
    const overdue = rows.filter(
      (row) =>
        String(row.dueAt ?? "").includes("۲۸") ||
        String(row.slaStatus ?? "") === "overdue",
    ).length;
    return { open, urgent, critical, overdue };
  }, [rows]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (isDetailPage && initialId) {
        const res = await fetch(apiPath(kind, initialId), {
          cache: "no-store",
        });
        const data = await res.json();
        if (!res.ok)
          throw new Error(data?.error || "دریافت جزئیات پرونده ناموفق بود.");
        setRows(data?.data ? [data.data] : []);
        setSelectedId(initialId);
        return;
      }

      const params = new URLSearchParams({ pageSize: "100" });
      const res = await fetch(`${apiPath(kind)}?${params.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "دریافت اطلاعات ناموفق بود.");
      const list = Array.isArray(data?.data) ? data.data : [];
      setRows(list);
      setSelectedId("");
    } catch (error) {
      setToast({
        type: "error",
        text: error instanceof Error ? error.message : "خطا در دریافت اطلاعات",
      });
    } finally {
      setLoading(false);
    }
  }, [initialId, isDetailPage, kind]);

  useEffect(() => scheduleEffectTask(load), [load]);

  function openCreate() {
    setForm(emptyForm(kind));
    setCreateOpen(true);
  }

  function openEdit(row: AnyRecord) {
    setForm(patchFormFromRecord(row, kind));
    setEditOpen(true);
  }

  function setField<K extends keyof CaseForm>(key: K, value: CaseForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function request(
    method: "POST" | "PATCH" | "DELETE",
    path: string,
    body?: AnyRecord | FormData,
  ) {
    setSaving(true);
    try {
      const res = await fetch(path, {
        method,
        ...(body instanceof FormData
          ? { body }
          : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "عملیات ناموفق بود.");
      setToast({ type: "ok", text: data?.message || "عملیات انجام شد." });
      await load();
      return data;
    } catch (error) {
      setToast({
        type: "error",
        text: error instanceof Error ? error.message : "خطا در عملیات",
      });
      return null;
    } finally {
      setSaving(false);
    }
  }

  function validateCaseForm() {
    const title = kind === "tickets" ? form.subject || form.title : form.title || form.subject;
    const titleMax = kind === "tickets" ? 120 : 140;
    if (!isValidTextInput(title, { min: 3, max: titleMax })) {
      setToast({ type: "warning", text: "موضوع پرونده باید بین ۳ تا " + titleMax + " نویسه باشد." });
      return false;
    }
    if (kind === "tickets" && !isValidTextInput(form.body, { min: 5, max: 5000, multiline: true })) {
      setToast({ type: "warning", text: "شرح تیکت باید بین ۵ تا ۵۰۰۰ نویسه باشد." });
      return false;
    }
    const optionalFields: Array<[string, number, boolean]> = [
      [form.body, 5000, true],
      [form.audienceId, 240, false],
      [form.complainantUserId, 240, false],
      [form.audienceName, 120, false],
      [form.againstId, 240, false],
      [form.relatedEntityId, 240, false],
      [form.assignedAdminId, 120, false],
      [form.assignedTeam, 80, false],
      [form.dueAt, 80, false],
      [form.evidenceIds, 1200, false],
      [form.channels, 240, false],
      [form.internalNote, 1200, true],
    ];
    if (optionalFields.some(([value, max, multiline]) => !isValidTextInput(value, { max, multiline }))) {
      setToast({ type: "warning", text: "یکی از فیلدهای پرونده از طول یا قالب مجاز خارج است." });
      return false;
    }
    return true;
  }

  async function submitCreate() {
    if (!validateCaseForm()) return;
    const payload =
      kind === "tickets"
        ? {
            subject: form.subject || form.title,
            title: form.title || form.subject,
            body: form.body,
            audienceId: form.audienceId,
            audienceName: form.audienceName,
            ticketType: form.ticketType,
            category: form.ticketType,
            relatedEntityType: form.relatedEntityType,
            relatedEntityId: form.relatedEntityId,
            status: form.status,
            priority: form.priority,
            riskLevel: form.riskLevel,
            dueAt: form.dueAt,
            assignedTeam: form.assignedTeam,
            assignedAdminId: form.assignedAdminId,
            channels: form.channels,
            internalNote: form.internalNote,
          }
        : {
            title: form.title || form.subject,
            body: form.body,
            complainantUserId: form.complainantUserId,
            complainantName: form.audienceName,
            complaintType: form.complaintType,
            againstType: form.againstType,
            againstId: form.againstId,
            relatedEntityType: form.relatedEntityType || form.againstType,
            relatedEntityId: form.relatedEntityId || form.againstId,
            status: form.status,
            priority: form.priority,
            riskLevel: form.riskLevel,
            dueAt: form.dueAt,
            assignedTeam: form.assignedTeam,
            assignedAdminId: form.assignedAdminId,
            evidenceIds: form.evidenceIds,
            internalNote: form.internalNote,
          };
    const data = await request("POST", apiPath(kind), payload);
    if (data) setCreateOpen(false);
    if (data?.data?.id) {
      window.location.assign(
        `${basePath}/${encodeURIComponent(String(data.data.id))}`,
      );
    }
  }

  async function submitEdit() {
    if (!selected || !validateCaseForm()) return;
    const payload =
      kind === "tickets"
        ? {
            subject: form.subject || form.title,
            title: form.title || form.subject,
            body: form.body,
            audienceId: form.audienceId,
            audienceName: form.audienceName,
            ticketType: form.ticketType,
            category: form.ticketType,
            relatedEntityType: form.relatedEntityType,
            relatedEntityId: form.relatedEntityId,
            status: form.status,
            priority: form.priority,
            riskLevel: form.riskLevel,
            dueAt: form.dueAt,
            assignedTeam: form.assignedTeam,
            assignedAdminId: form.assignedAdminId,
            channels: form.channels,
            internalNote: form.internalNote,
          }
        : {
            title: form.title || form.subject,
            body: form.body,
            complainantUserId: form.complainantUserId,
            complainantName: form.audienceName,
            complaintType: form.complaintType,
            againstType: form.againstType,
            againstId: form.againstId,
            relatedEntityType: form.relatedEntityType,
            relatedEntityId: form.relatedEntityId,
            status: form.status,
            priority: form.priority,
            riskLevel: form.riskLevel,
            dueAt: form.dueAt,
            assignedTeam: form.assignedTeam,
            assignedAdminId: form.assignedAdminId,
            evidenceIds: form.evidenceIds,
            internalNote: form.internalNote,
          };
    const data = await request(
      "PATCH",
      apiPath(kind, String(selected.id)),
      payload,
    );
    if (data) setEditOpen(false);
  }

  async function quickPatch(payload: AnyRecord) {
    if (!selected) return;
    await request("PATCH", apiPath(kind, String(selected.id)), payload);
  }

  async function sendReply() {
    if (saving || sendingReplyRef.current || (replyAttachment && replyAttachment.size > TICKET_FILE_LIMIT)) return;
    if (!selected || !isValidTextInput(replyText, { min: 1, max: 5000, multiline: true })) {
      setToast({ type: "warning", text: "متن پاسخ باید حداکثر ۵۰۰۰ نویسه و غیرخالی باشد." });
      return;
    }
    sendingReplyRef.current = true;
    try {
      const path = apiPath(kind, String(selected.id));
      const data = selected.realTicket
        ? await request("POST", `${path}/reply`, replyAttachment ? ticketRequest({ body: replyText }, replyAttachment).body as FormData : { body: replyText })
        : await request("PATCH", path, { replyText, status: "answered" });
      if (data) {
        setReplyText("");
        setReplyAttachment(null);
      }
    } finally {
      sendingReplyRef.current = false;
    }
  }

  async function editMessage(messageId: string, body: string) {
    if (!selected || !messageId || !isValidTextInput(body, { min: 1, max: 5000, multiline: true })) {
      setToast({ type: "warning", text: "متن پیام باید حداکثر ۵۰۰۰ نویسه و غیرخالی باشد." });
      return;
    }
    await request(
      "PATCH",
      `${apiPath(kind, String(selected.id))}/messages/${encodeURIComponent(messageId)}`,
      { body },
    );
  }

  async function deleteMessage(messageId: string) {
    if (!selected || !messageId) return;
    await request(
      "DELETE",
      `${apiPath(kind, String(selected.id))}/messages/${encodeURIComponent(messageId)}`,
      { reason: "حذف پیام تیکت توسط ادمین" },
    );
  }

  async function addNote() {
    if (!selected || !isValidTextInput(noteText, { min: 1, max: 1200, multiline: true })) {
      setToast({ type: "warning", text: "یادداشت داخلی باید حداکثر ۱۲۰۰ نویسه و غیرخالی باشد." });
      return;
    }
    const data = await request("PATCH", apiPath(kind, String(selected.id)), {
      noteText,
    });
    if (data) setNoteText("");
  }

  async function submitDecision() {
    if (!selected || !isValidTextInput(decisionText, { min: 1, max: 2000, multiline: true })
      || !isValidTextInput(enforcementText, { max: 2000, multiline: true })) {
      setToast({ type: "warning", text: "متن تصمیم باید غیرخالی و متن اقدام اجرایی حداکثر ۲۰۰۰ نویسه باشد." });
      return;
    }
    const data = await request("PATCH", apiPath(kind, String(selected.id)), {
      decisionText,
      enforcementText,
      status: "resolved",
    });
    if (data) {
      setDecisionText("");
      setEnforcementText("");
    }
  }

  async function closeCase() {
    if (!selected || !isValidTextInput(closeReason, { min: 1, max: 1200, multiline: true })) {
      setToast({ type: "warning", text: "دلیل بستن پرونده باید حداکثر ۱۲۰۰ نویسه و غیرخالی باشد." });
      return;
    }
    const data = await request("PATCH", apiPath(kind, String(selected.id)), {
      closeReason,
      status: "closed",
    });
    if (data) setCloseReason("");
  }

  function openDeleteDialog() {
    setDeleteReason("");
    setDeleteOpen(true);
  }

  async function confirmRemove() {
    if (!selected) return;
    if (!isValidTextInput(deleteReason, { min: 5, max: 1200, multiline: true })) {
      setToast({ type: "warning", text: "دلیل حذف باید بین ۵ تا ۱۲۰۰ نویسه باشد." });
      return;
    }
    const data = await request("DELETE", apiPath(kind, String(selected.id)), {
      reason: deleteReason,
      mode: "soft",
    });
    if (data) {
      setDeleteOpen(false);
      if (isDetailPage) window.location.assign(basePath);
    }
  }

  return (
    <div className="space-y-5">
      <AdminToast message={toast} onClose={() => setToast(null)} />
      <PageHeader
        title={
          isDetailPage
            ? `جزئیات ${kind === "tickets" ? "تیکت" : "شکایت"}`
            : titleOf(kind)
        }
        description={
          isDetailPage
            ? "پرونده در صفحه مستقل باز شده تا صف رسیدگی و جزئیات با هم قاطی نشوند."
            : descriptionOf(kind)
        }
        badge={isDetailPage ? "صفحه جزئیات" : "صف رسیدگی"}
        back={isDetailPage ? { href: basePath, label: "بازگشت به لیست" } : undefined}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              onClick={load}
              disabled={loading || saving}
            >
              <RefreshCw className="h-4 w-4" /> بروزرسانی
            </Button>
            {!isDetailPage ? (
              <Button onClick={openCreate}>
                <Plus className="h-4 w-4" />{" "}
                {kind === "tickets" ? "تیکت جدید" : "شکایت جدید"}
              </Button>
            ) : null}
          </div>
        }
      />

      {!isDetailPage ? (
        <>
          <Card className="overflow-visible p-3 sm:p-4">
            <div className="grid gap-3 lg:grid-cols-[minmax(240px,1fr)_160px_160px_160px_auto] lg:items-end">
              <label className="relative block min-w-0">
                <span className="mb-1.5 block text-xs font-black text-slate-500">
                  جستجو
                </span>
                <Search className="pointer-events-none absolute left-3 top-[38px] h-4 w-4 text-slate-400" />
                <input
                  className="admin-search-input"
                  value={query}
                  onChange={(e) => updateQuery(e.target.value)}
                  placeholder="عنوان، شناسه، کاربر، محصول، یادداشت…"
                />
              </label>
              <FilterSelect
                label="وضعیت"
                value={status}
                onChange={updateStatus}
                options={statusOptions(kind)}
              />
              <FilterSelect
                label="اولویت"
                value={priority}
                onChange={updatePriority}
                options={PRIORITY_OPTIONS}
              />
              <FilterSelect
                label="ریسک"
                value={risk}
                onChange={updateRisk}
                options={RISK_OPTIONS}
              />
              <Button
                variant="secondary"
                onClick={() => {
                  setQuery("");
                  setStatus("all");
                  setPriority("all");
                  setRisk("all");
                  setQueuePage(1);
                }}
              >
                پاک‌کردن
              </Button>
            </div>
          </Card>

          <div className="grid gap-3 md:grid-cols-4">
            <SupportMetric
              title="پرونده باز"
              value={stats.open}
              tone="violet"
              icon={<Inbox className="h-5 w-5" />}
            />
            <SupportMetric
              title="فوری/بحرانی"
              value={stats.urgent}
              tone="amber"
              icon={<Clock3 className="h-5 w-5" />}
            />
            <SupportMetric
              title="ریسک بحرانی"
              value={stats.critical}
              tone="rose"
              icon={<ShieldAlert className="h-5 w-5" />}
            />
            <SupportMetric
              title="نزدیک/خارج SLA"
              value={stats.overdue}
              tone="slate"
              icon={<AlertTriangle className="h-5 w-5" />}
            />
          </div>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-sm font-black text-slate-950">صف رسیدگی</p>
                <p className="text-xs font-bold text-slate-400">
                  برای دیدن جزئیات، پرونده را در صفحه جدا باز کن.
                </p>
              </div>
              <Badge tone="blue">
                {toFaNumber(filteredRows.length)} مورد · صفحه{" "}
                {toFaNumber(safeQueuePage)} از {toFaNumber(totalPages)}
              </Badge>
            </div>

            <div className="divide-y divide-slate-100">
              {loading ? (
                <div className="p-3">
                  <SkeletonList />
                </div>
              ) : filteredRows.length === 0 ? (
                <EmptyState kind={kind} onCreate={openCreate} />
              ) : (
                pagedRows.map((row) => (
                  <Link
                    key={String(row.id)}
                    href={`${basePath}/${encodeURIComponent(String(row.id))}`}
                    className="grid gap-3 px-4 py-4 text-right transition hover:bg-violet-50/50 lg:grid-cols-[minmax(0,1.4fr)_180px_180px_150px_120px] lg:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-black text-slate-950">
                        {getCaseTitle(row)}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-slate-500">
                        {String(
                          row.body ?? row.message ?? row.decision ?? "بدون متن",
                        )}
                      </p>
                      <p className="mt-1 text-[11px] font-bold text-slate-400">
                        {row.id}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5 lg:justify-center">
                      <StatusBadge status={getStatus(row)} />
                      <RiskBadge risk={getRisk(row)} />
                    </div>
                    <div className="text-xs font-black text-slate-500">
                      {(kind === "tickets" ? row.audienceName : row.complainantName)
                        ? getOwner(row, kind)
                        : <AdminUserIdTooltip userId={getOwner(row, kind)} />}
                    </div>
                    <Badge
                      tone={priorityTone(String(row.priority ?? "normal"))}
                    >
                      {priorityLabel(row.priority)}
                    </Badge>
                    <span className="inline-flex items-center justify-center rounded-2xl bg-violet-600 px-3 py-2 text-xs font-black text-white">
                      مشاهده
                    </span>
                  </Link>
                ))
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-slate-100 bg-white px-3 py-3">
              <Button
                variant="secondary"
                onClick={() => setQueuePage((p) => Math.max(1, p - 1))}
                disabled={safeQueuePage <= 1}
              >
                قبلی
              </Button>
              <p className="text-xs font-black text-slate-500">
                {toFaNumber(
                  filteredRows.length
                    ? (safeQueuePage - 1) * SUPPORT_PAGE_SIZE + 1
                    : 0,
                )}{" "}
                تا{" "}
                {toFaNumber(
                  Math.min(filteredRows.length, safeQueuePage * SUPPORT_PAGE_SIZE),
                )}
              </p>
              <Button
                variant="secondary"
                onClick={() => setQueuePage((p) => Math.min(totalPages, p + 1))}
                disabled={safeQueuePage >= totalPages}
              >
                بعدی
              </Button>
            </div>
          </Card>
        </>
      ) : selected ? (
        <CaseDetail
          kind={kind}
          record={selected}
          saving={saving}
          replyText={replyText}
          setReplyText={setReplyText}
          replyAttachment={replyAttachment}
          setReplyAttachment={setReplyAttachment}
          noteText={noteText}
          setNoteText={setNoteText}
          decisionText={decisionText}
          setDecisionText={setDecisionText}
          enforcementText={enforcementText}
          setEnforcementText={setEnforcementText}
          closeReason={closeReason}
          setCloseReason={setCloseReason}
          onQuickPatch={quickPatch}
          onReply={sendReply}
          onMessageEdit={editMessage}
          onMessageDelete={deleteMessage}
          onNote={addNote}
          onDecision={submitDecision}
          onClose={closeCase}
          onEdit={() => openEdit(selected)}
          onRemove={openDeleteDialog}
        />
      ) : (
        <Card className="grid min-h-[420px] place-items-center p-8 text-center">
          <div>
            <LifeBuoy className="mx-auto h-10 w-10 text-slate-300" />
            <p className="mt-3 text-sm font-black text-slate-700">
              پرونده پیدا نشد
            </p>
            <p className="mt-1 text-xs font-bold text-slate-400">
              این پرونده حذف شده یا دسترسی مشاهده آن را نداری.
            </p>
            <div className="mt-4 flex justify-start">
              <Link href={basePath} className="ravaj-back-link">
                <ArrowRight className="h-4 w-4" />بازگشت به لیست
              </Link>
            </div>
          </div>
        </Card>
      )}

      {createOpen ? (
        <CaseDrawer
          title={kind === "tickets" ? "ثبت تیکت جدید" : "ثبت شکایت جدید"}
          kind={kind}
          form={form}
          setField={setField}
          onClose={() => setCreateOpen(false)}
          onSubmit={submitCreate}
          saving={saving}
        />
      ) : null}
      {editOpen && selected ? (
        <CaseDrawer
          title="ویرایش پرونده"
          kind={kind}
          form={form}
          setField={setField}
          onClose={() => setEditOpen(false)}
          onSubmit={submitEdit}
          saving={saving}
        />
      ) : null}
      {deleteOpen && selected ? (
        <DeleteDialog
          title={kind === "tickets" ? "انتقال تیکت به بایگانی" : "انتقال شکایت به بایگانی"}
          record={selected}
          reason={deleteReason}
          onReason={setDeleteReason}
          onClose={() => setDeleteOpen(false)}
          onSubmit={confirmRemove}
          saving={saving}
        />
      ) : null}
    </div>
  );
}

function SupportMetric({
  title,
  value,
  tone,
  icon,
}: {
  title: string;
  value: number;
  tone: "violet" | "amber" | "rose" | "slate";
  icon: ReactNode;
}) {
  const tones = {
    violet: "bg-violet-50 text-violet-700 ring-violet-100",
    amber: "bg-amber-50 text-amber-700 ring-amber-100",
    rose: "bg-rose-50 text-rose-700 ring-rose-100",
    slate: "bg-slate-50 text-slate-700 ring-slate-100",
  };
  return (
    <Card className="p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-black text-slate-500">{title}</p>
          <p className="mt-1 text-2xl font-black text-slate-950">
            {toFaNumber(value)}
          </p>
        </div>
        <div
          className={cn(
            "grid h-10 w-10 place-items-center rounded-2xl ring-1",
            tones[tone],
          )}
        >
          {icon}
        </div>
      </div>
    </Card>
  );
}

function formatTicketDate(value: unknown) {
  const raw = String(value ?? "");
  const date = new Date(raw);
  return Number.isFinite(date.getTime()) ? date.toLocaleString("fa-IR", { dateStyle: "medium", timeStyle: "short" }) : raw;
}

function CaseDetail(props: {
  kind: CaseKind;
  record: AnyRecord;
  saving: boolean;
  replyText: string;
  setReplyText: (v: string) => void;
  replyAttachment: File | null;
  setReplyAttachment: (file: File | null) => void;
  noteText: string;
  setNoteText: (v: string) => void;
  decisionText: string;
  setDecisionText: (v: string) => void;
  enforcementText: string;
  setEnforcementText: (v: string) => void;
  closeReason: string;
  setCloseReason: (v: string) => void;
  onQuickPatch: (payload: AnyRecord) => void;
  onReply: () => void;
  onMessageEdit: (messageId: string, body: string) => void;
  onMessageDelete: (messageId: string) => void;
  onNote: () => void;
  onDecision: () => void;
  onClose: () => void;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const { kind, record } = props;
  const [activeTab, setActiveTab] = useState<DetailTab>(kind === "tickets" ? "conversation" : "summary");
  const timeline = Array.isArray(record.timeline) ? record.timeline : [];
  const messages = Array.isArray(record.messages) ? record.messages : [];
  const tabs: { key: DetailTab; label: string }[] = [
    { key: "summary", label: "خلاصه" },
    {
      key: "conversation",
      label: kind === "tickets" ? "گفت‌وگو و پاسخ" : "مدارک و تصمیم",
    },
    { key: "actions", label: "عملیات" },
    { key: "timeline", label: "تایم‌لاین" },
  ];

  useEffect(() => scheduleEffectTask(() => {
    setActiveTab(kind === "tickets" ? "conversation" : "summary");
  }), [record.id, kind]);

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-slate-100 bg-slate-50 p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={getStatus(record)} />
              {kind === "complaints" ? <RiskBadge risk={getRisk(record)} /> : null}
              <Badge tone={priorityTone(String(record.priority ?? "normal"))}>
                اولویت {priorityLabel(record.priority)}
              </Badge>
              {record.realTicket ? (
                <Badge tone="emerald">تیکت واقعی کاربر</Badge>
              ) : null}
            </div>
            <h2 className="break-words text-lg font-black text-slate-950 sm:text-xl">
              {getCaseTitle(record)}
            </h2>
            {kind === "tickets" ? <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-slate-600">
              <span>{getOwner(record, kind)}</span>
              <span>{String(record.category ?? record.ticketType ?? "پشتیبانی")}</span>
              {record.createdAt ? <span>ثبت {formatTicketDate(record.createdAt)}</span> : null}
            </div> : null}
            <p className="mt-2 break-all text-xs font-bold text-slate-400">
              {record.id}
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" onClick={props.onEdit}>
              ویرایش
            </Button>
            <Button variant="danger" onClick={props.onRemove}>
              <Trash2 className="h-4 w-4" /> انتقال به بایگانی
            </Button>
          </div>
        </div>
      </div>

      <div className="border-b border-slate-100 bg-white px-3 py-2">
        <div className="grid grid-cols-2 gap-2 md:flex md:flex-wrap">
          {tabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "rounded-2xl px-4 py-2 text-xs font-black transition",
                activeTab === tab.key
                  ? "bg-violet-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {activeTab === "summary" ? (
          <div className="grid gap-4 xl:grid-cols-[1.05fr_.95fr]">
            <div className="space-y-4">
              <InfoGrid record={record} kind={kind} />
              <section className="rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
                <div className="mb-3 flex items-center gap-2">
                  <FileText className="h-4 w-4 text-violet-600" />
                  <p className="text-sm font-black text-slate-950">
                    شرح پرونده
                  </p>
                </div>
                <p className="whitespace-pre-wrap text-sm font-bold leading-7 text-slate-600">
                  {String(
                    record.body ?? record.message ?? "شرحی ثبت نشده است.",
                  )}
                </p>
              </section>
            </div>
            <section className="rounded-2xl border border-slate-100 bg-white p-4">
              <p className="mb-3 text-sm font-black text-slate-950">
                خلاصه رسیدگی
              </p>
              <div className="space-y-2">
                <CaseFact label="مالک پرونده" value={getOwner(record, kind)} />
                <CaseFact
                  label="موجودیت مرتبط"
                  value={getRelated(record, kind)}
                />
                <CaseFact
                  label="تیم مسئول"
                  value={
                    [record.assignedTeam, record.assignedAdminId]
                      .filter(Boolean)
                      .join(" · ") || "—"
                  }
                />
                <CaseFact
                  label="مهلت/SLA"
                  value={String(record.dueAt ?? "—")}
                />
              </div>
            </section>
          </div>
        ) : null}

        {activeTab === "conversation" ? (
          <div className={cn("grid gap-4", kind !== "tickets" && "xl:grid-cols-[1fr_360px]")}>
            {kind === "tickets" ? (
              <>
                <section className="rounded-2xl border border-slate-100 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <MessageSquareReply className="h-4 w-4 text-violet-600" />
                    <p className="text-sm font-black text-slate-950">
                      گفت‌وگو با کاربر
                    </p>
                  </div>
                  <div className="space-y-2">
                    {messages.length ? (
                      messages.map((m: AnyRecord) => (
                        <MessageBubble
                          key={String(m.id)}
                          message={m}
                          saving={props.saving}
                          onEdit={props.onMessageEdit}
                          onDelete={props.onMessageDelete}
                        />
                      ))
                    ) : (
                      <p className="text-xs font-bold text-slate-400">
                        پیامی غیر از متن اولیه ثبت نشده است.
                      </p>
                    )}
                  </div>
                </section>
                <Composer
                  title="پاسخ به کاربر"
                  icon={<Send className="h-4 w-4" />}
                  value={props.replyText}
                  onChange={props.setReplyText}
                  placeholder="پاسخ قابل مشاهده برای کاربر…"
                  button={props.saving ? "در حال ارسال…" : "ارسال پاسخ به کاربر"}
                  onSubmit={props.onReply}
                  disabled={props.saving || !props.replyText.trim() || Boolean(props.replyAttachment && props.replyAttachment.size > TICKET_FILE_LIMIT)}
                  maxLength={5000}
                >
                  {record.realTicket ? <TicketAttachmentField file={props.replyAttachment} onChange={props.setReplyAttachment} disabled={props.saving} /> : null}
                </Composer>
              </>
            ) : (
              <>
                <section className="rounded-2xl border border-slate-100 p-4">
                  <div className="mb-3 flex items-center gap-2">
                    <Flag className="h-4 w-4 text-rose-600" />
                    <p className="text-sm font-black text-slate-950">
                      Evidence و سابقه تصمیم
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {(Array.isArray(record.evidenceIds)
                      ? record.evidenceIds
                      : []
                    ).length ? (
                      record.evidenceIds.map((id: string) => (
                        <Badge key={id} tone="blue">
                          {id}
                        </Badge>
                      ))
                    ) : (
                      <Badge>مدرکی ثبت نشده</Badge>
                    )}
                    {record.decision ? (
                      <Badge tone="emerald">
                        تصمیم: {String(record.decision).slice(0, 90)}
                      </Badge>
                    ) : null}
                    {record.enforcementAction ? (
                      <Badge tone="rose">
                        اقدام: {String(record.enforcementAction).slice(0, 90)}
                      </Badge>
                    ) : null}
                  </div>
                </section>
                <Card className="p-4 shadow-none">
                  <p className="mb-3 text-sm font-black text-slate-950">
                    ثبت تصمیم شکایت
                  </p>
                  <textarea
                    value={props.decisionText}
                    onChange={(e) => props.setDecisionText(e.target.value)}
                    className="admin-textarea min-h-24"
                    maxLength={2000}
                    placeholder="تصمیم نهایی یا مرحله فعلی رسیدگی…"
                  />
                  <textarea
                    value={props.enforcementText}
                    onChange={(e) => props.setEnforcementText(e.target.value)}
                    className="admin-textarea mt-2 min-h-20"
                    maxLength={2000}
                    placeholder="اقدام اجرایی: اخطار، توقف محصول، توقف تسویه، ارجاع حقوقی…"
                  />
                  <Button
                    className="mt-3 w-full"
                    variant="success"
                    onClick={props.onDecision}
                    disabled={props.saving}
                  >
                    <CheckCircle2 className="h-4 w-4" /> ثبت تصمیم
                  </Button>
                </Card>
              </>
            )}
          </div>
        ) : null}

        {activeTab === "actions" ? (
          <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
            <Card className="p-4 shadow-none">
              <p className="mb-3 text-sm font-black text-slate-950">
                کنترل سریع پرونده
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <FilterSelect
                  label="وضعیت"
                  value={String(getStatus(record))}
                  onChange={(v) => props.onQuickPatch({ status: v })}
                  options={statusOptions(kind).filter((o) => o.value !== "all")}
                />
                <FilterSelect
                  label="اولویت"
                  value={String(record.priority ?? "normal")}
                  onChange={(v) => props.onQuickPatch({ priority: v })}
                  options={PRIORITY_OPTIONS.filter((o) => o.value !== "all")}
                />
                <FilterSelect
                  label="ریسک"
                  value={String(getRisk(record))}
                  onChange={(v) => props.onQuickPatch({ riskLevel: v })}
                  options={RISK_OPTIONS.filter((o) => o.value !== "all")}
                />
                <FilterSelect
                  label="تیم مسئول"
                  value={String(record.assignedTeam ?? "")}
                  onChange={(v) => props.onQuickPatch({ assignedTeam: v })}
                  options={TEAM_OPTIONS}
                />
              </div>
            </Card>
            <div className="space-y-4">
              <Composer
                title="یادداشت داخلی"
                icon={<FileText className="h-4 w-4" />}
                value={props.noteText}
                onChange={props.setNoteText}
                placeholder="فقط برای ادمین‌ها؛ برای کاربر نمایش داده نمی‌شود…"
                button="ثبت یادداشت"
                onSubmit={props.onNote}
                disabled={props.saving}
                maxLength={1200}
                variant="secondary"
              />
              <Composer
                title="بستن پرونده"
                icon={<CheckCircle2 className="h-4 w-4" />}
                value={props.closeReason}
                onChange={props.setCloseReason}
                placeholder="دلیل بستن پرونده را بنویس…"
                button="بستن پرونده"
                onSubmit={props.onClose}
                disabled={props.saving}
                maxLength={1200}
                variant="danger"
              />
            </div>
          </div>
        ) : null}

        {activeTab === "timeline" ? (
          <section className="rounded-2xl border border-slate-100 p-4">
            <div className="mb-3 flex items-center gap-2">
              <Clock3 className="h-4 w-4 text-slate-500" />
              <p className="text-sm font-black text-slate-950">
                تایم‌لاین عملیاتی
              </p>
            </div>
            <div className="space-y-2">
              {timeline.length ? (
                timeline.map((event: AnyRecord) => (
                  <TimelineItem key={String(event.id)} event={event} />
                ))
              ) : (
                <p className="text-xs font-bold text-slate-400">
                  هنوز رویدادی ثبت نشده است.
                </p>
              )}
            </div>
          </section>
        ) : null}
      </div>
    </Card>
  );
}

function CaseFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-3 py-2">
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p className="mt-1 break-words text-sm font-black text-slate-800">
        {value}
      </p>
    </div>
  );
}

function InfoGrid({ record, kind }: { record: AnyRecord; kind: CaseKind }) {
  const rows =
    kind === "tickets"
      ? [
          ["مخاطب", getOwner(record, kind)],
          ["نوع تیکت", String(record.ticketType ?? record.category ?? "—")],
          ["موجودیت مرتبط", getRelated(record, kind)],
          [
            "تیم/ادمین",
            [record.assignedTeam, record.assignedAdminId]
              .filter(Boolean)
              .join(" · ") || "—",
          ],
          ["مهلت/SLA", String(record.dueAt ?? "—")],
          [
            "کانال‌ها",
            Array.isArray(record.channels)
              ? record.channels.join("، ")
              : String(record.channels ?? "—"),
          ],
        ]
      : [
          ["شاکی", getOwner(record, kind)],
          ["نوع شکایت", String(record.complaintType ?? "—")],
          ["علیه", getRelated(record, kind)],
          [
            "تیم/ادمین",
            [record.assignedTeam, record.assignedAdminId]
              .filter(Boolean)
              .join(" · ") || "—",
          ],
          ["مهلت/SLA", String(record.dueAt ?? "—")],
          ["یادداشت", String(record.internalNote ?? "—")],
        ];
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="rounded-2xl border border-slate-100 bg-white p-3"
        >
          <p className="text-[11px] font-black text-slate-400">{label}</p>
          <p className="mt-1 break-words text-sm font-black text-slate-800">
            {value}
          </p>
        </div>
      ))}
    </div>
  );
}

function MessageBubble({
  message,
  saving,
  onEdit,
  onDelete,
}: {
  message: AnyRecord;
  saving: boolean;
  onEdit: (messageId: string, body: string) => void;
  onDelete: (messageId: string) => void;
}) {
  const support = String(message.sender) === "support";
  const messageId = String(message.id ?? "");
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(String(message.body ?? ""));

  useEffect(() => scheduleEffectTask(() => {
    if (!editing) setDraft(String(message.body ?? ""));
  }), [message.body, editing]);

  const isInitial = Boolean(message.systemInitial) || messageId.endsWith("-init");

  return (
    <div
      className={cn(
        "rounded-2xl border p-3",
        support
          ? "border-violet-100 bg-violet-50"
          : "border-slate-100 bg-slate-50",
      )}
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={support ? "violet" : "slate"}>
            {support ? "پشتیبانی" : "کاربر"}
          </Badge>
          {message.edited ? <Badge tone="amber">ویرایش‌شده</Badge> : null}
          {message.legacy ? <Badge>پاسخ قدیمی</Badge> : null}
        </div>
        <span className="text-[11px] font-bold text-slate-400">
          {formatTicketDate(message.createdAt)}
        </span>
      </div>

      {editing ? (
        <div className="space-y-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            maxLength={5000}
            className="admin-textarea min-h-24 bg-white"
            placeholder="متن پیام…"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
              انصراف
            </Button>
            <Button
              onClick={() => {
                onEdit(messageId, draft);
                setEditing(false);
              }}
              disabled={saving || !draft.trim()}
            >
              ذخیره ویرایش
            </Button>
          </div>
        </div>
      ) : (
        <>
          <p className="whitespace-pre-wrap text-sm font-bold leading-7 text-slate-700">
            {String(message.body ?? "")}
          </p>
          <TicketAttachmentLink attachment={message.attachment as TicketAttachment | undefined} />
          <div className="mt-3 flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(true)} disabled={saving}>
              ویرایش پیام
            </Button>
            {!isInitial ? (
              <Button variant="danger" onClick={() => onDelete(messageId)} disabled={saving}>
                حذف پیام
              </Button>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}

function TimelineItem({ event }: { event: AnyRecord }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge
          tone={
            event.kind === "reply" || event.kind === "decision"
              ? "emerald"
              : event.kind === "remove" || event.kind === "close"
                ? "rose"
                : "slate"
          }
        >
          {String(event.kind ?? "event")}
        </Badge>
        <span className="text-[11px] font-bold text-slate-400">
          {String(event.createdAt ?? "")}
        </span>
      </div>
      <p className="mt-2 whitespace-pre-wrap text-xs font-bold leading-6 text-slate-600">
        {String(event.body ?? "")}
      </p>
      {event.actorEmail ? (
        <p className="mt-1 text-[11px] font-bold text-slate-400">
          توسط {String(event.actorEmail)}
        </p>
      ) : null}
    </div>
  );
}

function Composer({
  title,
  icon,
  value,
  onChange,
  placeholder,
  button,
  onSubmit,
  disabled,
  variant = "primary",
  maxLength = 5000,
  children,
}: {
  title: string;
  icon: ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  button: string;
  onSubmit: () => void;
  disabled: boolean;
  variant?: "primary" | "secondary" | "danger";
  maxLength?: number;
  children?: ReactNode;
}) {
  return (
    <Card className="p-4 shadow-none">
      <div className="mb-3 flex items-center gap-2 text-sm font-black text-slate-950">
        {icon}
        {title}
      </div>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={maxLength}
        className="admin-textarea min-h-24"
        placeholder={placeholder}
        aria-label={title}
      />
      {children ? <div className="mt-2">{children}</div> : null}
      <Button
        className="mt-3 w-full"
        variant={variant}
        onClick={onSubmit}
        disabled={disabled}
      >
        {button}
      </Button>
    </Card>
  );
}

function CaseDrawer({
  title,
  kind,
  form,
  setField,
  onClose,
  onSubmit,
  saving,
}: {
  title: string;
  kind: CaseKind;
  form: CaseForm;
  setField: <K extends keyof CaseForm>(key: K, value: CaseForm[K]) => void;
  onClose: () => void;
  onSubmit: () => void;
  saving: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-950/40 p-3 backdrop-blur-sm lg:p-6"
      role="dialog"
      aria-modal="true"
    >
      <div className="mx-auto flex h-full max-w-4xl flex-col overflow-hidden rounded-[1.7rem] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 p-4">
          <div>
            <p className="text-lg font-black text-slate-950">{title}</p>
            <p className="mt-1 text-xs font-bold text-slate-400">
              فرم اختصاصی{" "}
              {kind === "tickets" ? "تیکت پشتیبانی" : "پرونده شکایت"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-2xl bg-slate-100 text-slate-500 transition hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="flex-1 overflow-auto p-4">
          <div className="grid gap-4 md:grid-cols-2">
            {kind === "tickets" ? (
              <>
                <Field
                  label="موضوع"
                  value={form.subject}
                  onChange={(v) => setField("subject", v)}
                  required
                  minLength={3}
                  maxLength={120}
                />
                <Field
                  label="شناسه کاربر / مخاطب"
                  value={form.audienceId}
                  onChange={(v) => setField("audienceId", v)}
                  maxLength={240}
                  hint="اگر شناسه کاربر واقعی باشد، تیکت واقعی برای او ساخته می‌شود."
                />
                <FilterSelect
                  label="نوع تیکت"
                  value={form.ticketType}
                  onChange={(v) => setField("ticketType", v)}
                  options={TYPE_OPTIONS.tickets}
                />
                <Field
                  label="نام نمایشی مخاطب"
                  value={form.audienceName}
                  onChange={(v) => setField("audienceName", v)}
                  maxLength={120}
                />
              </>
            ) : (
              <>
                <Field
                  label="عنوان شکایت"
                  value={form.title}
                  onChange={(v) => setField("title", v)}
                  required
                  minLength={3}
                  maxLength={140}
                />
                <Field
                  label="شناسه شاکی"
                  value={form.complainantUserId}
                  onChange={(v) => setField("complainantUserId", v)}
                  maxLength={240}
                />
                <FilterSelect
                  label="نوع شکایت"
                  value={form.complaintType}
                  onChange={(v) => setField("complaintType", v)}
                  options={TYPE_OPTIONS.complaints}
                />
                <Field
                  label="نام نمایشی شاکی"
                  value={form.audienceName}
                  onChange={(v) => setField("audienceName", v)}
                  maxLength={120}
                />
                <FilterSelect
                  label="نوع طرف شکایت"
                  value={form.againstType}
                  onChange={(v) => setField("againstType", v)}
                  options={RELATED_TYPE_OPTIONS.filter((o) => o.value)}
                />
                <Field
                  label="شناسه طرف شکایت"
                  value={form.againstId}
                  onChange={(v) => setField("againstId", v)}
                  maxLength={240}
                />
                <Field
                  label="شناسه‌های Evidence"
                  value={form.evidenceIds}
                  onChange={(v) => setField("evidenceIds", v)}
                  hint="با کاما جدا کن"
                />
              </>
            )}
            <FilterSelect
              label="وضعیت"
              value={form.status}
              onChange={(v) => setField("status", v)}
              options={statusOptions(kind).filter((o) => o.value !== "all")}
            />
            <FilterSelect
              label="اولویت"
              value={form.priority}
              onChange={(v) => setField("priority", v)}
              options={PRIORITY_OPTIONS.filter((o) => o.value !== "all")}
            />
            <FilterSelect
              label="ریسک"
              value={form.riskLevel}
              onChange={(v) => setField("riskLevel", v)}
              options={RISK_OPTIONS.filter((o) => o.value !== "all")}
            />
            <FilterSelect
              label="تیم مسئول"
              value={form.assignedTeam}
              onChange={(v) => setField("assignedTeam", v)}
              options={TEAM_OPTIONS}
            />
            <Field
              label="ادمین مسئول"
              value={form.assignedAdminId}
              onChange={(v) => setField("assignedAdminId", v)}
              placeholder="ADM-004 یا ایمیل ادمین"
              maxLength={120}
            />
            <Field
              label="مهلت/SLA"
              value={form.dueAt}
              onChange={(v) => setField("dueAt", v)}
              placeholder="مثلاً ۱۴۰۵/۰۴/۰۱ ۱۸:۰۰"
              maxLength={80}
            />
            <FilterSelect
              label="نوع موجودیت مرتبط"
              value={form.relatedEntityType}
              onChange={(v) => setField("relatedEntityType", v)}
              options={RELATED_TYPE_OPTIONS}
            />
            <Field
              label="شناسه موجودیت مرتبط"
              value={form.relatedEntityId}
              onChange={(v) => setField("relatedEntityId", v)}
              maxLength={240}
            />
            {kind === "tickets" ? (
              <Field
                label="کانال‌ها"
                value={form.channels}
                onChange={(v) => setField("channels", v)}
                maxLength={240}
                hint="dashboard, notification, email"
              />
            ) : null}
            <div className="md:col-span-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-black text-slate-500">
                  شرح پرونده
                </span>
                <textarea
                  value={form.body}
                  onChange={(e) => setField("body", e.target.value)}
                  minLength={kind === "tickets" ? 5 : undefined}
                  maxLength={5000}
                  required={kind === "tickets"}
                  className="admin-textarea min-h-32"
                  placeholder="متن تیکت یا شرح شکایت…"
                />
              </label>
            </div>
            <div className="md:col-span-2">
              <label className="block">
                <span className="mb-1.5 block text-xs font-black text-slate-500">
                  یادداشت داخلی
                </span>
                <textarea
                  value={form.internalNote}
                  onChange={(e) => setField("internalNote", e.target.value)}
                  maxLength={1200}
                  className="admin-textarea min-h-24"
                  placeholder="یادداشت فقط برای ادمین‌ها…"
                />
              </label>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50 p-4">
          <p className="text-xs font-bold text-slate-400">
            همه تغییرات Audit می‌شوند.
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              انصراف
            </Button>
            <Button onClick={onSubmit} disabled={saving}>
              {saving ? "در حال ذخیره…" : "ذخیره پرونده"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  placeholder,
  hint,
  required,
  minLength,
  maxLength,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  hint?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs font-black text-slate-500">
        {label}
        {required ? <span className="text-rose-500"> *</span> : null}
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        minLength={minLength}
        maxLength={maxLength}
        className="admin-input"
      />
      {hint ? (
        <span className="mt-1 block text-[11px] font-bold text-slate-400">
          {hint}
        </span>
      ) : null}
    </label>
  );
}

function DeleteDialog({
  title,
  record,
  reason,
  onReason,
  onClose,
  onSubmit,
  saving,
}: {
  title: string;
  record: AnyRecord;
  reason: string;
  onReason: (v: string) => void;
  onClose: () => void;
  onSubmit: () => void;
  saving: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-[90] grid place-items-center bg-slate-950/45 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      <Card className="w-full max-w-lg overflow-hidden">
        <div className="border-b border-rose-100 bg-rose-50 p-4">
          <div className="flex items-start gap-3">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-white text-rose-600 ring-1 ring-rose-100">
              <Trash2 className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-base font-black text-rose-950">{title}</p>
              <p className="mt-1 truncate text-xs font-bold text-rose-700">
                {getCaseTitle(record)} · {String(record.id)}
              </p>
            </div>
          </div>
        </div>
        <div className="p-4">
          <p className="text-sm font-bold leading-7 text-slate-600">
            رکورد ابتدا به بایگانی منتقل می‌شود. بازیابی و حذف دائمی کنترل‌شده
            از صفحه بایگانی قابل انجام است. دلیل حذف را وارد کن.
          </p>
          <textarea
            className="admin-textarea mt-3 min-h-28"
            value={reason}
            onChange={(e) => onReason(e.target.value)}
            maxLength={1200}
            placeholder="مثلاً تکراری، خطای ثبت، ادغام در پرونده دیگر…"
          />
        </div>
        <div className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 p-4">
          <Button variant="secondary" onClick={onClose}>
            انصراف
          </Button>
          <Button variant="danger" onClick={onSubmit} disabled={saving || reason.trim().length < 5}>
            {saving ? "در حال انتقال…" : "انتقال به بایگانی"}
          </Button>
        </div>
      </Card>
    </div>
  );
}

function EmptyState({
  kind,
  onCreate,
}: {
  kind: CaseKind;
  onCreate: () => void;
}) {
  return (
    <div className="grid min-h-72 place-items-center rounded-2xl border border-dashed border-slate-200 p-6 text-center">
      <div>
        <LifeBuoy className="mx-auto h-10 w-10 text-slate-300" />
        <p className="mt-3 text-sm font-black text-slate-700">
          {kind === "tickets" ? "تیکتی پیدا نشد" : "شکایتی پیدا نشد"}
        </p>
        <p className="mt-1 text-xs font-bold text-slate-400">
          فیلترها را پاک کن یا پرونده جدید بساز.
        </p>
        <Button className="mt-4" onClick={onCreate}>
          <Plus className="h-4 w-4" /> ساخت پرونده
        </Button>
      </div>
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-100" />
      ))}
    </div>
  );
}
