"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, MessageSquarePlus, PencilLine, RefreshCw, Save, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AdminToast, Badge, Button, Card, EmptyState, FilterSelect, RiskBadge, StatusBadge, cn } from "./AdminPrimitives";
import { entityDisplayName, getRisk, getStatus, type AnyRecord } from "../_lib/admin-config";
import { adminCommentDestination } from "@/lib/admin/comment-destination";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type ToastMessage = { type: "ok" | "error" | "warning"; text: string } | null;
type EntityType = "product" | "campaign" | "need" | "idea" | "user" | "creator";

type CommentFormState = {
  title: string;
  authorUserId: string;
  body: string;
  status: string;
  riskLevel: string;
  reportCount: string;
  adminNote: string;
};

const EMPTY_FORM: CommentFormState = {
  title: "",
  authorUserId: "ADMIN",
  body: "",
  status: "published",
  riskLevel: "low",
  reportCount: "0",
  adminNote: "",
};

const statusOptions = [
  { value: "published", label: "منتشرشده" },
  { value: "pending_review", label: "در انتظار بررسی" },
  { value: "flagged", label: "پرچم‌دار" },
  { value: "hidden", label: "مخفی" },
  { value: "removed", label: "حذف‌شده" },
  { value: "rejected", label: "ردشده" },
];

const riskOptions = [
  { value: "low", label: "کم" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "بالا" },
  { value: "critical", label: "بحرانی" },
];

const entityLabels: Record<EntityType, string> = {
  product: "محصول",
  campaign: "همراهی/کمپین",
  need: "نیاز",
  idea: "ایده",
  user: "کاربر",
  creator: "سازنده",
};

function normalizeNumber(value: string) {
  const normalized = value.replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit))).replace(/[^\d-]/g, "");
  return Math.max(0, Number(normalized) || 0);
}

function commentSummary(record: AnyRecord) {
  return String(record.body ?? record.originalBody ?? "").trim() || "بدون متن";
}

function toForm(record: AnyRecord): CommentFormState {
  return {
    title: String(record.title ?? ""),
    authorUserId: String(record.authorUserId ?? record.userId ?? "ADMIN"),
    body: String(record.body ?? ""),
    status: String(record.status ?? record.moderationStatus ?? "published"),
    riskLevel: String(record.riskLevel ?? "low"),
    reportCount: String(record.reportCount ?? 0),
    adminNote: String(record.adminNote ?? record.adminEditReason ?? ""),
  };
}

function buildPayload(form: CommentFormState, entityType: EntityType, entityId: string, entityTitle?: string) {
  return {
    title: form.title.trim() || `کامنت برای ${entityLabels[entityType]} ${entityTitle || entityId}`,
    entityType,
    entityId,
    authorUserId: form.authorUserId.trim() || "ADMIN",
    body: form.body.trim(),
    status: form.status,
    moderationStatus: form.status,
    riskLevel: form.riskLevel,
    reportCount: normalizeNumber(form.reportCount),
    adminNote: form.adminNote.trim(),
  };
}

function authorLabel(user: AnyRecord) {
  return String(user.name ?? user.title ?? user.phone ?? user.email ?? user.id ?? "کاربر");
}

async function readAdminJson(res: Response) {
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { return { error: text.slice(0, 180) || "پاسخ API قابل خواندن نیست" }; }
}

export function AdminInlineComments({
  entityType,
  entityId,
  entityTitle,
  className = "",
  onRowsChange,
}: {
  entityType: EntityType;
  entityId: string;
  entityTitle?: string;
  className?: string;
  onRowsChange?: (summary: { rows: AnyRecord[]; count: number }) => void;
}) {
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [users, setUsers] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<CommentFormState>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CommentFormState>(EMPTY_FORM);
  const [deleting, setDeleting] = useState<AnyRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [message, setMessage] = useState<ToastMessage>(null);
  const rowsRef = useRef<AnyRecord[]>([]);

  function setSyncedRows(nextRows: AnyRecord[]) {
    rowsRef.current = nextRows;
    setRows(nextRows);
    onRowsChange?.({ rows: nextRows, count: nextRows.length });
  }

  const load = useCallback(async () => {
    if (!entityId) return;
    setLoading(true);
    try {
      const params = new URLSearchParams({ entityType, entityId, pageSize: "100" });
      const [commentsRes, usersRes] = await Promise.all([
        fetch(`/api/admin/comments?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/admin/users?pageSize=100", { cache: "no-store" }).catch(() => null),
      ]);
      const commentsJson = await readAdminJson(commentsRes);
      if (!commentsRes.ok) throw new Error(commentsJson?.error ?? "دریافت کامنت‌ها ناموفق بود");
      const nextRows = Array.isArray(commentsJson.data) ? commentsJson.data : [];
      setSyncedRows(nextRows);
      if (usersRes?.ok) {
        const usersJson = await readAdminJson(usersRes);
        setUsers(Array.isArray(usersJson.data) ? usersJson.data : []);
      }
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "خطا در دریافت کامنت‌ها" });
    } finally {
      setLoading(false);
    }
  }, [entityId, entityType]);

  useEffect(() => scheduleEffectTask(() => {
    setCreateForm({ ...EMPTY_FORM, title: entityTitle ? `کامنت برای ${entityTitle}` : "" });
    setCreateOpen(false);
    setEditingId(null);
    setDeleting(null);
    void load();
  }), [entityTitle, load]);

  const authorOptions = useMemo(() => {
    const options = [
      { value: "ADMIN", label: "ادمین سیستم", hint: "کامنت رسمی پنل" },
      ...users.map((user) => ({ value: String(user.id ?? ""), label: authorLabel(user), hint: String(user.phone ?? user.email ?? "") })).filter((item) => item.value),
    ];
    const seen = new Set<string>();
    return options.filter((item) => {
      if (seen.has(item.value)) return false;
      seen.add(item.value);
      return true;
    });
  }, [users]);

  function openEdit(record: AnyRecord) {
    setEditingId(String(record.id ?? ""));
    setEditForm(toForm(record));
    setCreateOpen(false);
    setDeleting(null);
  }

  async function submitCreate() {
    const payload = buildPayload(createForm, entityType, entityId, entityTitle);
    if (!payload.body) return setMessage({ type: "warning", text: "متن کامنت را وارد کن." });
    setSaving(true);
    try {
      const res = await fetch("/api/admin/comments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await readAdminJson(res);
      if (!res.ok) throw new Error(json?.error ?? "ثبت کامنت ناموفق بود");
      setMessage({ type: "ok", text: json?.message ?? "کامنت ثبت شد." });
      const created = json?.data as AnyRecord | undefined;
      if (created?.id) {
        const nextRows = [created, ...rowsRef.current.filter((row) => String(row.id ?? "") !== String(created.id))];
        setSyncedRows(nextRows);
      }
      setCreateForm({ ...EMPTY_FORM, title: entityTitle ? `کامنت برای ${entityTitle}` : "" });
      setCreateOpen(false);
      await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ثبت کامنت ناموفق بود" });
    } finally {
      setSaving(false);
    }
  }

  async function submitEdit(recordId: string) {
    const payload = buildPayload(editForm, entityType, entityId, entityTitle);
    if (!payload.body) return setMessage({ type: "warning", text: "متن کامنت نمی‌تواند خالی باشد." });
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/comments/${encodeURIComponent(recordId)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await readAdminJson(res);
      if (!res.ok) throw new Error(json?.error ?? "ویرایش کامنت ناموفق بود");
      setMessage({ type: "ok", text: json?.message ?? "کامنت ویرایش شد." });
      const updated = json?.data as AnyRecord | undefined;
      if (updated?.id) {
        const nextRows = rowsRef.current.map((row) => String(row.id ?? "") === String(updated.id) ? { ...row, ...updated } : row);
        setSyncedRows(nextRows);
      }
      setEditingId(null);
      await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ویرایش کامنت ناموفق بود" });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    const recordId = String(deleting?.id ?? "");
    if (!recordId || deleteReason.trim().length < 5) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/comments/${encodeURIComponent(recordId)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });
      const json = await readAdminJson(res);
      if (!res.ok) throw new Error(json?.error ?? "حذف کامنت ناموفق بود");
      const pendingApproval = Boolean(json?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: json?.message ?? (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "کامنت حذف شد.") });
      if (!pendingApproval) {
        const nextRows = rowsRef.current.filter((row) => String(row.id ?? "") !== recordId);
        setSyncedRows(nextRows);
      }
      setDeleting(null);
      setDeleteReason("");
      await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "حذف کامنت ناموفق بود" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className={cn("relative overflow-visible border-violet-100 bg-white", className)}>
      <div className="border-b border-violet-100 bg-slate-50 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <Badge tone="violet">Comment Admin Inline</Badge>
              <Badge>{entityLabels[entityType]}</Badge>
              <Badge><span dir="ltr">{entityId}</span></Badge>
            </div>
            <h3 className="text-base font-black text-slate-950">مدیریت کامنت‌های همین آیتم</h3>
            <p className="mt-1 text-xs font-bold leading-6 text-slate-500">ثبت، ویرایش و حذف همین‌جا انجام می‌شود؛ برای ثبت کامنت می‌توان نویسنده را از کاربران انتخاب کرد یا شناسه را دستی وارد کرد.</p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={load} disabled={loading || saving}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>
            <Button size="sm" onClick={() => { setCreateOpen((current) => !current); setEditingId(null); setDeleting(null); }} disabled={saving}><MessageSquarePlus className="h-4 w-4" /> ثبت کامنت</Button>
          </div>
        </div>
      </div>

      <AdminToast message={message} onClose={() => setMessage(null)} />

      <div className="space-y-4 p-4">
        {createOpen ? (
          <InlineCommentForm
            title="ثبت کامنت جدید"
            description="این کامنت به همین آیتم متصل می‌شود و با نویسنده انتخاب‌شده در سیستم ثبت می‌گردد."
            form={createForm}
            usersOptions={authorOptions}
            saving={saving}
            submitLabel="ثبت کامنت"
            onChange={setCreateForm}
            onCancel={() => setCreateOpen(false)}
            onSubmit={submitCreate}
          />
        ) : null}

        {loading ? <div className="rounded-2xl bg-slate-50 p-6 text-center text-sm font-black text-slate-400"><Loader2 className="ml-2 inline h-4 w-4 animate-spin" />در حال دریافت کامنت‌ها…</div> : null}

        {!loading && rows.length === 0 ? (
          <EmptyState title="هنوز کامنتی برای این آیتم ثبت نشده" description="از دکمه ثبت کامنت استفاده کن و در صورت نیاز نویسنده را از کاربران انتخاب کن." action={<Button size="sm" onClick={() => setCreateOpen(true)}>ثبت اولین کامنت</Button>} />
        ) : null}

        {!loading && rows.length ? (
          <div className="space-y-3">
            {rows.map((record) => {
              const recordId = String(record.id ?? "");
              const editing = editingId === recordId;
              return (
                <article key={recordId || commentSummary(record)} className="overflow-visible rounded-[1.25rem] border border-slate-100 bg-slate-50/70 p-3 ring-1 ring-white">
                  {editing ? (
                    <InlineCommentForm
                      title={`ویرایش ${recordId}`}
                      description="ویرایش از همین صفحه انجام می‌شود و originalBody برای Audit حفظ می‌شود."
                      form={editForm}
                      usersOptions={authorOptions}
                      saving={saving}
                      submitLabel="ذخیره ویرایش"
                      onChange={setEditForm}
                      onCancel={() => setEditingId(null)}
                      onSubmit={() => submitEdit(recordId)}
                    />
                  ) : (
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                      <div className="min-w-0 flex-1">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <StatusBadge status={getStatus(record)} />
                          <RiskBadge risk={getRisk(record)} />
                          {record.adminCreated ? <Badge tone="violet">ثبت ادمین</Badge> : null}
                          {record.adminEdited ? <Badge tone="blue">ویرایش‌شده</Badge> : null}
                          {Number(record.reportCount ?? 0) > 0 ? <Badge tone="amber">{record.reportCount} گزارش</Badge> : null}
                        </div>
                        <p className="text-sm font-black text-slate-950">{entityDisplayName(record)}</p>
                        <p className="mt-2 whitespace-pre-line rounded-2xl bg-white p-3 text-sm font-bold leading-7 text-slate-600 ring-1 ring-slate-100">{commentSummary(record)}</p>
                        <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-black text-slate-400">
                          <Badge>نویسنده: <AdminUserIdTooltip userId={String(record.authorUserId ?? record.userId ?? "ADMIN")} /></Badge>
                          {(() => {
                            const location = adminCommentDestination(record);
                            return location.href ? <Link href={location.href} target={location.isPublic ? "_blank" : undefined}
                              rel={location.isPublic ? "noopener noreferrer" : undefined}
                              className="inline-flex items-center rounded-lg border border-violet-100 bg-white px-2 py-1 text-violet-700 hover:bg-violet-50">
                              {location.isPublic ? "مشاهده محل کامنت" : "مشاهده مقصد"}
                            </Link> : null;
                          })()}
                          <Badge>آپدیت: {record.updatedAt ?? "—"}</Badge>
                          {record.adminNote ? <Badge tone="blue">یادداشت داخلی دارد</Badge> : null}
                        </div>
                      </div>
                      <div className="flex shrink-0 flex-wrap gap-2 lg:flex-col">
                        <Button type="button" variant="secondary" size="sm" onClick={() => openEdit(record)} disabled={saving}><PencilLine className="h-4 w-4" /> ویرایش</Button>
                        <Button type="button" variant="danger" size="sm" onClick={() => { setDeleting(record); setEditingId(null); setCreateOpen(false); }} disabled={saving}><Trash2 className="h-4 w-4" /> حذف</Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : null}
      </div>

      {deleting ? (
        <div className="border-t border-rose-100 bg-rose-50 p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="min-w-0 flex-1">
              <p className="text-sm font-black text-rose-700"><AlertTriangle className="ml-1 inline h-4 w-4" /> حذف کامنت</p>
              <p className="mt-1 line-clamp-2 text-xs font-bold leading-6 text-rose-600">{commentSummary(deleting)}</p>
              <textarea value={deleteReason} onChange={(event) => setDeleteReason(event.target.value)} className="admin-textarea mt-3 min-h-[4rem] bg-white" placeholder="دلیل حذف برای Audit…" />
            </div>
            <div className="flex shrink-0 gap-2">
              <Button variant="secondary" size="sm" onClick={() => { setDeleting(null); setDeleteReason(""); }} disabled={saving}><X className="h-4 w-4" /> انصراف</Button>
              <Button variant="danger" size="sm" onClick={confirmDelete} disabled={saving || deleteReason.trim().length < 5}><Trash2 className="h-4 w-4" /> انتقال به بایگانی</Button>
            </div>
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function InlineCommentForm({ title, description, form, usersOptions, saving, submitLabel, onChange, onCancel, onSubmit }: { title: string; description: string; form: CommentFormState; usersOptions: Array<{ value: string; label: string; hint?: string }>; saving: boolean; submitLabel: string; onChange: (form: CommentFormState) => void; onCancel: () => void; onSubmit: () => void }) {
  const hasSelectedAuthor = usersOptions.some((option) => option.value === form.authorUserId);
  const options = hasSelectedAuthor ? usersOptions : [{ value: form.authorUserId, label: form.authorUserId || "نویسنده سفارشی", hint: "شناسه دستی" }, ...usersOptions];
  return (
    <div className="overflow-visible rounded-[1.25rem] border border-violet-100 bg-violet-50/50 p-3">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-sm font-black text-violet-800">{title}</p>
          <p className="mt-1 text-xs font-bold leading-6 text-violet-600">{description}</p>
        </div>
        <Button variant="ghost" size="sm" onClick={onCancel} disabled={saving}><X className="h-4 w-4" /> بستن</Button>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <FilterSelect label="ثبت به‌جای کاربر" value={form.authorUserId} onChange={(value) => onChange({ ...form, authorUserId: value })} options={options} />
        <Field label="شناسه نویسنده سفارشی"><input value={form.authorUserId} onChange={(event) => onChange({ ...form, authorUserId: event.target.value })} className="admin-input" placeholder="ADMIN یا شناسه کاربر" dir="ltr" /></Field>
        <FilterSelect label="وضعیت انتشار" value={form.status} onChange={(value) => onChange({ ...form, status: value })} options={statusOptions} />
        <FilterSelect label="سطح ریسک" value={form.riskLevel} onChange={(value) => onChange({ ...form, riskLevel: value })} options={riskOptions} />
        <Field label="عنوان داخلی" className="lg:col-span-2"><input value={form.title} onChange={(event) => onChange({ ...form, title: event.target.value })} className="admin-input" placeholder="عنوان کوتاه برای ادمین" /></Field>
        <Field label="متن کامنت" className="lg:col-span-2"><textarea value={form.body} onChange={(event) => onChange({ ...form, body: event.target.value })} className="admin-textarea min-h-[7rem]" placeholder="متن کامنت…" /></Field>
        <Field label="تعداد گزارش"><input value={form.reportCount} onChange={(event) => onChange({ ...form, reportCount: event.target.value })} className="admin-input" inputMode="numeric" /></Field>
        <Field label="یادداشت داخلی"><input value={form.adminNote} onChange={(event) => onChange({ ...form, adminNote: event.target.value })} className="admin-input" placeholder="دلیل/توضیح برای Audit" /></Field>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] font-bold leading-5 text-violet-600"><CheckCircle2 className="ml-1 inline h-3.5 w-3.5" /> تغییرات در Audit Log ثبت می‌شود.</p>
        <Button onClick={onSubmit} disabled={saving}><Save className="h-4 w-4" /> {saving ? "در حال ذخیره…" : submitLabel}</Button>
      </div>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={cn("block", className)}><span className="mb-1.5 block text-xs font-black text-slate-500">{label}</span>{children}</label>;
}
