"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { MessageSquarePlus, PencilLine, RefreshCw, Save, Search, Trash2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { AdminToast, Badge, Button, Card, EmptyState, FilterSelect, MetricCard, PageHeader, PermissionNotice, RiskBadge, StatusBadge, cn } from "./AdminPrimitives";
import { entityDisplayName, getRisk, getStatus, routeBySlug, type AnyRecord } from "../_lib/admin-config";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { isValidIntegerInput, isValidTextInput, normalizeInputDigits } from "@/lib/validation/input-validation";
import { adminCommentDestination } from "@/lib/admin/comment-destination";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";

type ToastMessage = { type: "ok" | "error" | "warning"; text: string } | null;
type CommentFormState = {
  id?: string;
  title: string;
  entityType: string;
  entityId: string;
  authorUserId: string;
  body: string;
  status: string;
  riskLevel: string;
  reportCount: string;
  adminNote: string;
};

const EMPTY_FORM: CommentFormState = {
  title: "",
  entityType: "product",
  entityId: "",
  authorUserId: "ADMIN",
  body: "",
  status: "published",
  riskLevel: "low",
  reportCount: "0",
  adminNote: "",
};

const statusOptions = [
  { value: "all", label: "همه وضعیت‌ها" },
  { value: "published", label: "منتشرشده" },
  { value: "pending_review", label: "در انتظار بررسی" },
  { value: "flagged", label: "پرچم‌دار" },
  { value: "hidden", label: "مخفی" },
  { value: "removed", label: "حذف‌شده" },
  { value: "rejected", label: "ردشده" },
];
const formStatusOptions = statusOptions.filter((option) => option.value !== "all" && option.value !== "removed");
const riskOptions = [
  { value: "all", label: "همه ریسک‌ها" },
  { value: "low", label: "کم" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "بالا" },
  { value: "critical", label: "بحرانی" },
];
const formRiskOptions = riskOptions.filter((option) => option.value !== "all");
const entityTypeOptions = [
  { value: "product", label: "محصول" },
  { value: "campaign", label: "کمپین" },
  { value: "need", label: "نیاز" },
  { value: "idea", label: "ایده" },
  { value: "user", label: "کاربر" },
  { value: "creator", label: "سازنده" },
];

function toForm(record: AnyRecord): CommentFormState {
  return {
    id: String(record.id ?? ""),
    title: String(record.title ?? ""),
    entityType: String(record.entityType ?? "product"),
    entityId: String(record.entityId ?? ""),
    authorUserId: String(record.authorUserId ?? record.userId ?? "ADMIN"),
    body: String(record.body ?? ""),
    status: String(record.status ?? record.moderationStatus ?? "published"),
    riskLevel: String(record.riskLevel ?? "low"),
    reportCount: String(record.reportCount ?? 0),
    adminNote: String(record.adminNote ?? record.adminEditReason ?? ""),
  };
}

function normalizeNumber(value: string) {
  const normalized = normalizeInputDigits(value).trim();
  const number = Number(normalized);
  return Number.isSafeInteger(number) && number >= 0 ? number : 0;
}

function buildPayload(form: CommentFormState) {
  return {
    title: form.title.trim(),
    entityType: form.entityType,
    entityId: form.entityId.trim(),
    authorUserId: form.authorUserId.trim() || "ADMIN",
    body: form.body.trim(),
    status: form.status,
    moderationStatus: form.status,
    riskLevel: form.riskLevel,
    reportCount: normalizeNumber(form.reportCount),
    adminNote: form.adminNote.trim(),
  };
}

function commentSummary(record: AnyRecord) {
  return String(record.body ?? record.originalBody ?? "").trim() || "بدون متن";
}

function normalizeScopedEntityType(value: string | null): string {
  const type = String(value ?? "").trim().toLowerCase();
  const aliases: Record<string, string> = {
    products: "product",
    product: "product",
    campaigns: "campaign",
    campaign: "campaign",
    hamrahi: "campaign",
    needs: "need",
    need: "need",
    ideas: "idea",
    idea: "idea",
    users: "user",
    user: "user",
    creators: "creator",
    creator: "creator",
  };
  return aliases[type] ?? type;
}

function entityTypeLabel(value: string) {
  const labels: Record<string, string> = {
    product: "محصول",
    campaign: "همراهی/کمپین",
    need: "نیاز",
    idea: "ایده",
    user: "کاربر",
    creator: "سازنده",
  };
  return labels[value] ?? value;
}

function commentEntityMatches(recordType: unknown, scopedType: string) {
  if (!scopedType) return true;
  const actual = normalizeScopedEntityType(String(recordType ?? ""));
  if (scopedType === "need" || scopedType === "idea") return actual === "need" || actual === "idea";
  return actual === scopedType;
}

function scopedForm(base: CommentFormState, entityType: string, entityId: string): CommentFormState {
  if (!entityType && !entityId) return { ...base };
  return {
    ...base,
    entityType: entityType || base.entityType,
    entityId: entityId || base.entityId,
    title: entityId ? `کامنت ادمین برای ${entityTypeLabel(entityType || base.entityType)} ${entityId}` : base.title,
  };
}

async function readCommentAdminJson(res: Response) {
  const text = await res.text();
  try { return JSON.parse(text); }
  catch { return { error: text.slice(0, 180) || "پاسخ API قابل خواندن نیست" }; }
}

export function CommentAdminClient() {
  const config = routeBySlug.comments;
  const searchParams = useSearchParams();
  const scopedEntityType = normalizeScopedEntityType(searchParams.get("entityType"));
  const scopedEntityId = String(searchParams.get("entityId") ?? "").trim();
  const shouldOpenCreate = searchParams.get("create") === "1";
  const hasScope = Boolean(scopedEntityId);
  const [rows, setRows] = useState<AnyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [risk, setRisk] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AnyRecord | null>(null);
  const [form, setForm] = useState<CommentFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<AnyRecord | null>(null);
  const [deleteReason, setDeleteReason] = useState("");
  const [message, setMessage] = useState<ToastMessage>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      if (!hasScope && query.trim()) params.set("q", query.trim());
      if (status !== "all") params.set("status", status);
      if (risk !== "all") params.set("risk", risk);
      if (scopedEntityType) params.set("entityType", scopedEntityType);
      if (scopedEntityId) params.set("entityId", scopedEntityId);
      params.set("pageSize", "100");
      const res = await fetch(`/api/admin/comments?${params.toString()}`, { cache: "no-store" });
      const json = await readCommentAdminJson(res);
      if (!res.ok) throw new Error(json?.error ?? "خطا در دریافت کامنت‌ها");
      setRows(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطای نامشخص");
    } finally {
      setLoading(false);
    }
  }, [hasScope, query, risk, scopedEntityId, scopedEntityType, status]);

  useEffect(() => scheduleEffectTask(() => {
    if (hasScope) setQuery(scopedEntityId);
    else setQuery("");
    if (hasScope && shouldOpenCreate) {
      setEditing(null);
      setForm(scopedForm(EMPTY_FORM, scopedEntityType, scopedEntityId));
      setFormOpen(true);
    }
    void load();
  }), [hasScope, load, scopedEntityId, scopedEntityType, shouldOpenCreate]);

  const filtered = useMemo(() => rows.filter((record) => {
    const haystack = JSON.stringify(record).toLowerCase();
    const okQuery = !query.trim() || haystack.includes(query.trim().toLowerCase());
    const okStatus = status === "all" || getStatus(record) === status || String(record.moderationStatus ?? "").includes(status);
    const okRisk = risk === "all" || getRisk(record) === risk;
    const okScope = !hasScope || (String(record.entityId ?? "") === scopedEntityId && commentEntityMatches(record.entityType, scopedEntityType));
    return okScope && okQuery && okStatus && okRisk;
  }), [hasScope, query, risk, rows, scopedEntityId, scopedEntityType, status]);

  const publishedCount = filtered.filter((record) => getStatus(record) === "published").length;
  const flaggedCount = filtered.filter((record) => ["flagged", "hidden"].includes(getStatus(record))).length;
  const highRiskCount = filtered.filter((record) => ["high", "critical"].includes(getRisk(record))).length;

  function openCreate() {
    setEditing(null);
    setForm(scopedForm(EMPTY_FORM, scopedEntityType, scopedEntityId));
    setFormOpen(true);
  }

  function openEdit(record: AnyRecord) {
    setEditing(record);
    setForm(toForm(record));
    setFormOpen(true);
  }

  async function submitForm() {
    const payload = buildPayload(form);
    if (!isValidTextInput(payload.body, { min: 1, max: 5000, multiline: true })) {
      setMessage({ type: "warning", text: "متن کامنت باید حداکثر ۵۰۰۰ نویسه و غیرخالی باشد." });
      return;
    }
    if (!isValidTextInput(payload.entityId, { min: 1, max: 240 })) {
      setMessage({ type: "warning", text: "شناسه محصول/کمپین/نیاز مقصد معتبر نیست." });
      return;
    }
    if (!isValidTextInput(payload.title, { max: 140 })
      || !isValidTextInput(payload.authorUserId, { max: 240 })
      || !isValidTextInput(payload.adminNote, { max: 1200, multiline: true })) {
      setMessage({ type: "warning", text: "یکی از فیلدهای متنی از طول مجاز خارج است." });
      return;
    }
    if (!isValidIntegerInput(form.reportCount, { min: 0, max: 1_000_000 })) {
      setMessage({ type: "warning", text: "تعداد گزارش باید عدد صحیح بین صفر تا یک میلیون باشد." });
      return;
    }
    setSaving(true);
    try {
      const id = editing?.id ? encodeURIComponent(String(editing.id)) : "";
      const res = await fetch(editing ? `/api/admin/comments/${id}` : "/api/admin/comments", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await readCommentAdminJson(res);
      if (!res.ok) throw new Error(json?.error ?? "ذخیره کامنت ناموفق بود");
      setMessage({ type: "ok", text: json?.message ?? (editing ? "کامنت ویرایش شد." : "کامنت ثبت شد.") });
      setFormOpen(false);
      setEditing(null);
      await load();
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ذخیره کامنت ناموفق بود" });
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    if (!deleting?.id || deleteReason.trim().length < 5) return;
    setSaving(true);
    try {
      const target = deleting.replyParentId
        ? `/api/admin/comments/${encodeURIComponent(String(deleting.replyParentId))}/replies/${encodeURIComponent(String(deleting.id))}`
        : `/api/admin/comments/${encodeURIComponent(String(deleting.id))}`;
      const res = await fetch(target, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: deleteReason.trim() }),
      });
      const json = await readCommentAdminJson(res);
      if (!res.ok) throw new Error(json?.error ?? "حذف کامنت ناموفق بود");
      const pendingApproval = Boolean(json?.data?.pendingApproval);
      setMessage({ type: pendingApproval ? "warning" : "ok", text: json?.message ?? (pendingApproval ? "درخواست حذف برای تأیید دوم ثبت شد." : "کامنت حذف شد.") });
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
    <div>
      <PageHeader
        title={config.title}
        description={hasScope ? `مدیریت کامنت‌های مرتبط با ${entityTypeLabel(scopedEntityType)} ${scopedEntityId}: ثبت، ویرایش و حذف امن همراه با Audit.` : "مدیریت کامل کامنت‌ها: ثبت کامنت توسط ادمین، ویرایش متن و وضعیت، حذف امن همراه با Audit."}
        badge={config.badge}
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={load} disabled={loading}><RefreshCw className="h-4 w-4" /> به‌روزرسانی</Button>
            <Button onClick={openCreate}><MessageSquarePlus className="h-4 w-4" /> ثبت کامنت</Button>
          </div>
        }
      />
      <PermissionNotice critical />
      {hasScope ? (
        <Card className="mb-4 border-violet-100 bg-violet-50/50 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm font-black text-violet-800">فیلتر مقصد فعال است</p>
              <p className="mt-1 text-xs font-bold leading-6 text-violet-700">فقط کامنت‌های {entityTypeLabel(scopedEntityType)} با شناسه <span dir="ltr" className="font-black">{scopedEntityId}</span> نمایش داده می‌شود.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={openCreate}><MessageSquarePlus className="h-4 w-4" /> ثبت کامنت برای همین آیتم</Button>
              <Link href="/admin/comments" className="inline-flex h-9 items-center justify-center rounded-2xl bg-white px-3 text-xs font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-violet-100">نمایش همه کامنت‌ها</Link>
            </div>
          </div>
        </Card>
      ) : null}
      <AdminToast message={message} onClose={() => setMessage(null)} />

      <div className="mb-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <MetricCard title="کل کامنت‌ها" value={rows.length} description="کامنت‌های قابل مدیریت" />
        <MetricCard title="منتشرشده" value={publishedCount} description="کامنت‌های فعال عمومی" tone="emerald" />
        <MetricCard title="Flag/Hidden" value={flaggedCount} description="نیازمند توجه Trust" tone={flaggedCount ? "amber" : "slate"} />
        <MetricCard title="ریسک بالا" value={highRiskCount} description="High/Critical" tone={highRiskCount ? "rose" : "slate"} />
      </div>

      <CommentFilters query={query} onQuery={setQuery} status={status} onStatus={setStatus} risk={risk} onRisk={setRisk} onClear={() => { setQuery(""); setStatus("all"); setRisk("all"); }} />

      {loading ? <div className="rounded-2xl bg-white p-10 text-center text-sm font-black text-slate-400">در حال دریافت کامنت‌ها…</div> : null}
      {error ? <div className="rounded-2xl bg-rose-50 p-4 text-sm font-black text-rose-700">{error}</div> : null}

      {!loading && !error ? (
        filtered.length ? (
          <div className="grid gap-4 xl:grid-cols-2">
            {filtered.map((record) => <CommentCard key={String(record.id)} record={record} onEdit={openEdit} onDelete={setDeleting} />)}
          </div>
        ) : (
          <EmptyState title="کامنتی برای نمایش وجود ندارد" description="فیلترها را تغییر بده یا یک کامنت جدید ثبت کن." action={<Button onClick={openCreate}>ثبت کامنت جدید</Button>} />
        )
      ) : null}

      <CommentFormDrawer
        open={formOpen}
        mode={editing ? "edit" : "create"}
        form={form}
        saving={saving}
        onChange={setForm}
        onClose={() => { if (!saving) { setFormOpen(false); setEditing(null); } }}
        onSubmit={submitForm}
      />
      <DeleteCommentDialog
        record={deleting}
        reason={deleteReason}
        saving={saving}
        onReason={setDeleteReason}
        onCancel={() => { if (!saving) { setDeleting(null); setDeleteReason(""); } }}
        onConfirm={confirmDelete}
      />
    </div>
  );
}

function CommentFilters({ query, onQuery, status, onStatus, risk, onRisk, onClear }: { query: string; onQuery: (value: string) => void; status: string; onStatus: (value: string) => void; risk: string; onRisk: (value: string) => void; onClear: () => void }) {
  return (
    <Card className="relative z-20 mb-4 overflow-visible">
      <div className="border-b border-slate-100 bg-white p-4">
        <label className="relative block min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input value={query} onChange={(event) => onQuery(event.target.value)} placeholder="جستجو در متن، شناسه، نویسنده یا مقصد کامنت…" className="admin-search-input" />
        </label>
      </div>
      <div className="bg-slate-50/70 p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
          <FilterSelect label="وضعیت" value={status} onChange={onStatus} options={statusOptions} />
          <FilterSelect label="ریسک" value={risk} onChange={onRisk} options={riskOptions} />
          <Button type="button" variant="secondary" size="sm" className="h-10" onClick={onClear}>پاک‌کردن فیلترها</Button>
        </div>
      </div>
    </Card>
  );
}

function CommentCard({ record, onEdit, onDelete }: { record: AnyRecord; onEdit: (record: AnyRecord) => void; onDelete: (record: AnyRecord) => void }) {
  const id = String(record.id ?? "");
  const destination = adminCommentDestination(record);
  const replies = Array.isArray(record.replies) ? record.replies as AnyRecord[] : [];
  const replyCount = Number(record.replyCount ?? replies.length);
  const destinationTitle = String(record.entityTitle ?? "").trim() || String(record.entityId ?? "").trim() || "مقصد نامشخص";
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <StatusBadge status={getStatus(record)} />
            <RiskBadge risk={getRisk(record)} />
            {record.adminCreated ? <Badge tone="violet">ثبت ادمین</Badge> : null}
            {record.adminEdited ? <Badge tone="blue">ویرایش ادمین</Badge> : null}
            {Number(record.reportCount ?? 0) > 0 ? <Badge tone="amber">{record.reportCount} گزارش</Badge> : null}
          </div>
          <Link href={`/admin/comments/${encodeURIComponent(id)}`} className="block truncate text-base font-black text-slate-950 hover:text-violet-700">
            {entityDisplayName(record)}
          </Link>
          <p className="mt-2 line-clamp-3 text-sm font-bold leading-7 text-slate-600">{commentSummary(record)}</p>
          <div className="mt-3 rounded-xl border border-violet-100 bg-violet-50/60 p-3">
            <p className="text-xs font-black text-violet-800">محل ثبت این گفت‌وگو</p>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700">
              <span>{destination.label}: {destinationTitle}</span>
              {destination.href ? (
                <Link href={destination.href} target={destination.isPublic ? "_blank" : undefined}
                  rel={destination.isPublic ? "noopener noreferrer" : undefined}
                  className="rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-black text-violet-700 hover:bg-violet-100">
                  {destination.isPublic ? "مشاهده مستقیم کامنت در سایت" : "مشاهده مقصد در پنل"}
                </Link>
              ) : <span className="text-xs text-amber-700">آدرس مستقیم این مقصد موجود نیست</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-bold text-slate-500">
              <span>شناسه مقصد: <span dir="ltr">{String(record.entityId ?? "—")}</span></span>
              <span>· شناسه گفت‌وگو: <span dir="ltr">{id}</span></span>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-black text-slate-500">
            <Badge>نویسنده: <AdminUserIdTooltip userId={String(record.authorUserId ?? record.userId ?? "ADMIN")} /></Badge>
            <Badge>آپدیت: {record.updatedAt ?? "—"}</Badge>
            {replyCount > 0 ? <Badge tone="blue">{replyCount.toLocaleString("fa-IR")} پاسخ</Badge> : null}
          </div>
          {replies.length > 0 ? (
            <details className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3">
              <summary className="cursor-pointer text-xs font-black text-slate-700">
                {replyCount > replies.length ? `مشاهده آخرین ${replies.length.toLocaleString("fa-IR")} پاسخ از ${replyCount.toLocaleString("fa-IR")} پاسخ` : `مشاهده ${replyCount.toLocaleString("fa-IR")} پاسخ`}
              </summary>
              <div className="mt-3 space-y-2">
                {replies.map((reply) => (
                  <div key={String(reply.id)} className="rounded-lg border border-slate-100 bg-white p-3 text-xs leading-6">
                    <p className="whitespace-pre-wrap font-bold text-slate-700">{String(reply.text ?? "")}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <span>پاسخ توسط <AdminUserIdTooltip userId={String(reply.userId ?? "—")} knownName={null} /></span>
                      <span>· در گفت‌وگوی «{destinationTitle}»</span>
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3">
                      {destination.href ? <Link href={destination.href} target={destination.isPublic ? "_blank" : undefined} rel={destination.isPublic ? "noopener noreferrer" : undefined} className="inline-flex text-[11px] font-black text-violet-700 hover:underline">رفتن به محل پاسخ</Link> : null}
                      <button type="button" onClick={() => onDelete({ ...reply, replyParentId: id, body: reply.text })} className="text-[11px] font-black text-rose-700 hover:underline">حذف پاسخ</button>
                    </div>
                  </div>
                ))}
              </div>
            </details>
          ) : null}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
          <Button type="button" variant="secondary" size="sm" onClick={() => onEdit(record)}><PencilLine className="h-4 w-4" /> ویرایش</Button>
          <Button type="button" variant="danger" size="sm" onClick={() => onDelete(record)}><Trash2 className="h-4 w-4" /> انتقال به بایگانی</Button>
        </div>
      </div>
    </Card>
  );
}

function CommentFormDrawer({ open, mode, form, saving, onChange, onClose, onSubmit }: { open: boolean; mode: "create" | "edit"; form: CommentFormState; saving: boolean; onChange: (form: CommentFormState) => void; onClose: () => void; onSubmit: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex justify-end bg-slate-950/35 p-2 backdrop-blur-sm" role="dialog" aria-modal="true">
      <button aria-label="بستن" className="absolute inset-0" onClick={onClose} />
      <aside className="relative flex h-full w-full max-w-[560px] flex-col overflow-hidden rounded-[1.55rem] bg-white shadow-2xl ring-1 ring-slate-200 sm:m-3">
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-slate-100 p-4">
          <div className="min-w-0">
            <p className="text-xs font-black text-violet-700">{mode === "edit" ? "ویرایش کامنت" : "ثبت کامنت"}</p>
            <h2 className="mt-1 text-lg font-black text-slate-950">{mode === "edit" ? "ویرایش کامنت" : "ثبت کامنت جدید توسط ادمین"}</h2>
            <p className="mt-1 text-xs font-bold text-slate-400">تمام تغییرات در گزارش ممیزی ذخیره می‌شود.</p>
          </div>
          <button onClick={onClose} disabled={saving} className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600"><X className="h-5 w-5" /></button>
        </header>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 admin-scrollbar">
          <div className="grid gap-3 sm:grid-cols-2">
            <FilterSelect label="نوع مقصد" value={form.entityType} onChange={(value) => onChange({ ...form, entityType: value })} options={entityTypeOptions} />
            <Field label="شناسه مقصد"><input value={form.entityId} onChange={(event) => onChange({ ...form, entityId: event.target.value })} className="admin-input" maxLength={240} required placeholder="مثلاً PRD-3001" /></Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <FilterSelect label="وضعیت انتشار" value={form.status} onChange={(value) => onChange({ ...form, status: value })} options={formStatusOptions} />
            <FilterSelect label="سطح ریسک" value={form.riskLevel} onChange={(value) => onChange({ ...form, riskLevel: value })} options={formRiskOptions} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="شناسه نویسنده"><input value={form.authorUserId} onChange={(event) => onChange({ ...form, authorUserId: event.target.value })} className="admin-input" maxLength={240} placeholder="ADMIN یا USR-1001" /></Field>
            <Field label="تعداد گزارش"><input value={form.reportCount} onChange={(event) => onChange({ ...form, reportCount: event.target.value })} className="admin-input" type="number" min={0} max={1_000_000} step={1} inputMode="numeric" /></Field>
          </div>
          <Field label="عنوان"><input value={form.title} onChange={(event) => onChange({ ...form, title: event.target.value })} className="admin-input" maxLength={140} placeholder="عنوان داخلی/نمایشی کامنت" /></Field>
          <Field label="متن کامنت"><textarea value={form.body} onChange={(event) => onChange({ ...form, body: event.target.value })} className="admin-textarea min-h-[9rem]" maxLength={5000} required placeholder="متن کامنتی که باید ثبت یا ویرایش شود…" /></Field>
          <Field label="یادداشت داخلی"><textarea value={form.adminNote} onChange={(event) => onChange({ ...form, adminNote: event.target.value })} className="admin-textarea" maxLength={1200} placeholder="دلیل ثبت/ویرایش برای Audit و پیگیری داخلی…" /></Field>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-bold leading-6 text-amber-800">برای کامنت‌هایی که متنشان توسط ادمین تغییر می‌کند، مقدار originalBody حفظ می‌شود و فقط body جدید نمایش داده می‌شود.</div>
        </div>
        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-100 p-4">
          <Button variant="secondary" onClick={onClose} disabled={saving}>انصراف</Button>
          <Button onClick={onSubmit} disabled={saving}><Save className="h-4 w-4" /> {saving ? "در حال ذخیره…" : mode === "edit" ? "ذخیره ویرایش" : "ثبت کامنت"}</Button>
        </footer>
      </aside>
    </div>
  );
}

function DeleteCommentDialog({ record, reason, saving, onReason, onCancel, onConfirm }: { record: AnyRecord | null; reason: string; saving: boolean; onReason: (value: string) => void; onCancel: () => void; onConfirm: () => void }) {
  if (!record) return null;
  return (
    <div className="fixed inset-0 z-[75] grid place-items-center bg-slate-950/40 p-4 backdrop-blur-sm" role="dialog" aria-modal="true">
      <div className="w-full max-w-md overflow-hidden rounded-[1.5rem] bg-white shadow-2xl ring-1 ring-slate-200">
        <div className="border-b border-rose-100 bg-rose-50 p-4">
          <p className="text-sm font-black text-rose-700">{record.replyParentId ? "انتقال پاسخ به بایگانی" : "انتقال کامنت به بایگانی"}</p>
          <p className="mt-1 text-xs font-bold leading-6 text-rose-600">این مورد به بایگانی منتقل می‌شود. حذف دائمی فقط از بایگانی و با دسترسی مدیر کل انجام می‌شود.</p>
        </div>
        <div className="space-y-3 p-4">
          <div className="rounded-2xl bg-slate-50 p-3 text-sm font-bold leading-7 text-slate-700">{commentSummary(record)}</div>
          <Field label="دلیل حذف"><textarea value={reason} onChange={(event) => onReason(event.target.value)} className="admin-textarea" maxLength={1200} placeholder="مثلاً درخواست کاربر، محتوای نامناسب، تکراری…" /></Field>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4">
          <Button variant="secondary" onClick={onCancel} disabled={saving}>انصراف</Button>
          <Button variant="danger" onClick={onConfirm} disabled={saving || reason.trim().length < 5}><Trash2 className="h-4 w-4" /> {saving ? "در حال انتقال…" : "انتقال به بایگانی"}</Button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) {
  return <label className={cn("block", className)}><span className="mb-1.5 block text-xs font-black text-slate-500">{label}</span>{children}</label>;
}
