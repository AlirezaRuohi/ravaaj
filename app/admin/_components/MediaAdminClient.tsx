"use client";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Archive, Download, Eye, FileText, Filter, Image as ImageIcon, Link2, Loader2, PlayCircle, Plus, RefreshCw, Search, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import { Badge, Button, Card, PageHeader, StatusBadge, RiskBadge, cn } from "./AdminPrimitives";
import { AdminUserIdTooltip } from "./AdminUserIdTooltip";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type MediaKind = "image" | "video" | "document";
type MediaRow = {
  id: string;
  title?: string;
  altText?: string;
  caption?: string;
  status?: string;
  reviewStatus?: string;
  riskLevel?: string;
  assetType?: MediaKind | string;
  kind?: MediaKind | string;
  usageContext?: string;
  ownerType?: string;
  ownerId?: string;
  entityType?: string;
  entityId?: string;
  ownerTitle?: string;
  ownerUserId?: string;
  ownerUserName?: string;
  ownerWorkspaceName?: string;
  uploaderUserId?: string;
  uploaderName?: string;
  uploadedById?: string;
  uploadedByType?: string;
  url?: string;
  originalName?: string;
  mimeType?: string;
  size?: number;
  sizeLabel?: string;
  sha256?: string;
  width?: number | null;
  height?: number | null;
  publicVisibility?: string;
  ownershipStatus?: string;
  scanStatus?: string;
  tags?: string[];
  createdAt?: string;
  updatedAt?: string;
};

type UploadDraft = {
  file: File | null;
  kind: MediaKind;
  usage: string;
  entityType: string;
  entityId: string;
  title: string;
  altText: string;
  caption: string;
  publicVisibility: string;
  ownershipStatus: string;
  tags: string;
};

const EMPTY_UPLOAD: UploadDraft = {
  file: null,
  kind: "image",
  usage: "gallery",
  entityType: "none",
  entityId: "",
  title: "",
  altText: "",
  caption: "",
  publicVisibility: "hidden",
  ownershipStatus: "owned",
  tags: "",
};

const PAGE_SIZE = 12;

function TextInput({ value, onChange, placeholder, type = "text" }: { value: string; onChange: (value: string) => void; placeholder?: string; type?: string }) {
  return (
    <input
      dir="rtl"
      type={type}
      value={value}
      placeholder={placeholder}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-300 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
    />
  );
}

function SelectInput({ value, onChange, options }: { value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }> }) {
  return (
    <select
      dir="rtl"
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="h-11 w-full cursor-pointer rounded-2xl border border-slate-200 bg-white px-4 text-sm font-black text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
    >
      {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
    </select>
  );
}

function faNumber(value: number) {
  return value.toLocaleString("fa-IR");
}

function kindOf(row: MediaRow): MediaKind {
  const kind = String(row.assetType ?? row.kind ?? "image");
  return kind === "video" || kind === "document" ? kind : "image";
}

function titleOf(row: MediaRow) {
  return row.title || row.originalName || row.id;
}

function ownerLabel(row: MediaRow) {
  const type = String(row.ownerType ?? row.entityType ?? "none");
  const id = String(row.ownerId ?? row.entityId ?? "");
  const title = String(row.ownerTitle ?? "").trim();
  const labels: Record<string, string> = { product: "محصول", need: "نیاز", idea: "ایده", campaign: "همراهی", user: "کاربر", creator: "سازنده", admin: "ادمین", none: "بدون اتصال" };
  return id ? `${labels[type] ?? type} · ${title || id}` : labels[type] ?? "بدون اتصال";
}

function MediaKindIcon({
  kind,
  className,
}: {
  kind: MediaKind;
  className?: string;
}) {
  if (kind === "video") return <PlayCircle className={className} />;
  if (kind === "document") return <FileText className={className} />;
  return <ImageIcon className={className} />;
}

function usageLabel(value?: string) {
  const map: Record<string, string> = { cover: "کاور", gallery: "گالری", icon: "آیکون", video: "ویدیو", document: "سند", evidence: "مدرک", avatar: "آواتار", public_avatar: "آواتار عمومی", badge: "نشان", other: "سایر" };
  return map[String(value ?? "")] ?? value ?? "—";
}

function UserReference({ userId, name }: { userId: string; name?: string }) {
  return (
    <span className="inline-flex min-w-0 max-w-full items-center gap-1">
      {name ? <span className="truncate">{name}</span> : <span>کاربر</span>}
      <AdminUserIdTooltip userId={userId} knownName={name} className="text-violet-700" />
    </span>
  );
}

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, cache: "no-store" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || data?.message || "درخواست ناموفق بود.");
  return data;
}

function MediaPreview({ row }: { row: MediaRow }) {
  const kind = kindOf(row);
  if (kind === "image" && row.url) return <RuntimeImage src={row.url} alt={row.altText || titleOf(row)} className="h-full w-full object-cover" />;
  if (kind === "video" && row.url) return <video src={row.url} className="h-full w-full object-cover" muted preload="metadata" />;
  return <div className="grid h-full w-full place-items-center bg-slate-50"><MediaKindIcon kind={kind} className="h-8 w-8 text-violet-600" /></div>;
}

function MediaCard({ row, onEdit, onDelete }: { row: MediaRow; onEdit: (row: MediaRow) => void; onDelete: (row: MediaRow) => void }) {
  const kind = kindOf(row);
  return (
    <article className="group overflow-hidden rounded-[1.4rem] border border-slate-200 bg-white shadow-[0_16px_45px_rgba(15,23,42,0.06)] transition hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_22px_65px_rgba(91,33,182,0.12)]">
      <div className="relative h-40 overflow-hidden bg-slate-50">
        <MediaPreview row={row} />
        <div className="absolute right-3 top-3 flex gap-2">
          <Badge tone={kind === "image" ? "violet" : kind === "video" ? "blue" : "slate"}><MediaKindIcon kind={kind} className="h-3.5 w-3.5" /> {kind === "image" ? "تصویر" : kind === "video" ? "ویدیو" : "سند"}</Badge>
        </div>
        {row.publicVisibility === "public" ? <span className="absolute left-3 top-3 rounded-full bg-emerald-500 px-2.5 py-1 text-[10px] font-black text-white shadow">عمومی</span> : null}
      </div>
      <div className="space-y-3 p-4">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-black text-slate-950">{titleOf(row)}</h3>
          <p className="mt-1 truncate text-xs font-bold text-slate-500">{row.originalName || row.mimeType || row.id}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={row.status ?? row.reviewStatus} />
          <RiskBadge risk={row.riskLevel} />
          <Badge tone="slate">بخش: {usageLabel(row.usageContext)}</Badge>
        </div>
        <div className="grid gap-2 text-[11px] font-bold text-slate-500">
          <span className="rounded-2xl bg-slate-50 px-3 py-2">حجم: {row.sizeLabel || (row.size ? `${faNumber(Math.ceil(row.size / 1024))} KB` : "—")} · ابعاد: {row.width && row.height ? `${row.width}×${row.height}` : "—"}</span>
          <span className="rounded-2xl bg-slate-50 px-3 py-2">اتصال به: {ownerLabel(row)}</span>
          {row.ownerWorkspaceName ? <span className="rounded-2xl bg-slate-50 px-3 py-2">فضای کاری: {row.ownerWorkspaceName}</span> : null}
          {row.ownerUserId ? <span className="rounded-2xl bg-slate-50 px-3 py-2">مالک محتوا: <UserReference userId={row.ownerUserId} name={row.ownerUserName} /></span> : null}
          <span className="rounded-2xl bg-slate-50 px-3 py-2">
            بارگذاری توسط: {row.uploaderUserId
              ? <UserReference userId={row.uploaderUserId} name={row.uploaderName} />
              : row.uploaderName || (row.uploadedByType === "admin" ? "مدیر پنل" : "نامشخص")}
          </span>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {row.url ? <a href={row.url} target="_blank" className="admin-soft-link cursor-pointer"><Eye className="h-4 w-4" /> مشاهده</a> : null}
          {row.url ? <a href={row.url} download className="admin-soft-link cursor-pointer"><Download className="h-4 w-4" /> دانلود</a> : null}
          <button type="button" onClick={() => onEdit(row)} className="admin-soft-link cursor-pointer"><Link2 className="h-4 w-4" /> اتصال/ویرایش</button>
          <button type="button" onClick={() => onDelete(row)} className="admin-danger-link cursor-pointer"><Trash2 className="h-4 w-4" /> حذف</button>
        </div>
      </div>
    </article>
  );
}

function EditPanel({ row, onClose, onSaved }: { row: MediaRow; onClose: () => void; onSaved: (row: MediaRow) => void }) {
  const [draft, setDraft] = useState(() => ({
    title: row.title ?? "",
    altText: row.altText ?? "",
    caption: row.caption ?? "",
    status: row.status ?? row.reviewStatus ?? "pending_review",
    riskLevel: row.riskLevel ?? "low",
    publicVisibility: row.publicVisibility ?? "hidden",
    ownershipStatus: row.ownershipStatus ?? "owned",
    entityType: row.ownerType ?? row.entityType ?? "none",
    entityId: row.ownerId ?? row.entityId ?? "",
    usage: row.usageContext ?? "gallery",
    tags: Array.isArray(row.tags) ? row.tags.join("، ") : "",
    internalNote: "",
  }));
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof draft, value: string) => setDraft((d) => ({ ...d, [key]: value }));
  async function save() {
    setSaving(true);
    try {
      const data = await apiJson<{ data: MediaRow }>(`/api/admin/media/${encodeURIComponent(row.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, attach: true }),
      });
      onSaved(data.data);
      onClose();
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/35 p-2 backdrop-blur-sm sm:p-4" onMouseDown={onClose}>
        <section className="mx-auto flex h-[calc(100dvh-2rem)] max-h-[56rem] min-h-0 w-full max-w-4xl flex-col overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[0_14px_40px_rgba(15,23,42,0.045)]" onMouseDown={(e) => e.stopPropagation()}>
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-4">
            <div><h2 className="text-lg font-black text-slate-950">ویرایش و اتصال رسانه</h2><p className="text-xs font-bold text-slate-500">رسانه را به محصول، نیاز، ایده یا همراهی وصل کن.</p></div>
            <button type="button" onClick={onClose} className="grid h-10 w-10 cursor-pointer place-items-center rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200"><X className="h-5 w-5" /></button>
          </div>
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain p-4 lg:grid-cols-[280px_1fr]">
            <div className="overflow-hidden rounded-[1.3rem] border border-slate-100 bg-slate-50">
              <div className="h-56"><MediaPreview row={row} /></div>
              <div className="space-y-2 p-3 text-xs font-bold text-slate-500">
                <p className="break-all">{row.url}</p>
                <p>SHA: {row.sha256?.slice(0, 18) || "—"}</p>
                <p>Scan: {row.scanStatus || "—"}</p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1 sm:col-span-2"><span className="text-xs font-black text-slate-600">عنوان</span><TextInput value={draft.title} onChange={(v) => set("title", v)} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">Alt تصویر</span><TextInput value={draft.altText} onChange={(v) => set("altText", v)} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">تگ‌ها</span><TextInput value={draft.tags} onChange={(v) => set("tags", v)} placeholder="با ویرگول جدا کن" /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">وضعیت</span><SelectInput value={draft.status} onChange={(v) => set("status", v)} options={[{ value: "pending_review", label: "در انتظار بررسی" }, { value: "approved", label: "تأییدشده" }, { value: "hidden", label: "مخفی" }, { value: "removed", label: "حذف‌شده" }]} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">ریسک</span><SelectInput value={draft.riskLevel} onChange={(v) => set("riskLevel", v)} options={[{ value: "low", label: "کم" }, { value: "medium", label: "متوسط" }, { value: "high", label: "بالا" }, { value: "critical", label: "بحرانی" }]} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">نمایش عمومی</span><SelectInput value={draft.publicVisibility} onChange={(v) => set("publicVisibility", v)} options={[{ value: "hidden", label: "مخفی" }, { value: "public", label: "عمومی" }, { value: "internal_only", label: "فقط داخلی" }]} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">مالکیت</span><SelectInput value={draft.ownershipStatus} onChange={(v) => set("ownershipStatus", v)} options={[{ value: "owned", label: "مالکیت تأییدشده" }, { value: "licensed", label: "دارای مجوز" }, { value: "needs_proof", label: "نیازمند مدرک" }]} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">نوع موجودیت</span><SelectInput value={draft.entityType} onChange={(v) => set("entityType", v)} options={[{ value: "none", label: "بدون اتصال" }, { value: "product", label: "محصول" }, { value: "need", label: "نیاز" }, { value: "idea", label: "ایده" }, { value: "campaign", label: "همراهی" }, { value: "user", label: "کاربر" }, { value: "creator", label: "سازنده" }]} /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">شناسه/اسلاگ موجودیت</span><TextInput value={draft.entityId} onChange={(v) => set("entityId", v)} placeholder="id یا slug" /></label>
              <label className="space-y-1"><span className="text-xs font-black text-slate-600">کاربرد</span><SelectInput value={draft.usage} onChange={(v) => set("usage", v)} options={[{ value: "cover", label: "کاور" }, { value: "gallery", label: "گالری" }, { value: "icon", label: "آیکون" }, { value: "video", label: "ویدیو" }, { value: "evidence", label: "مدرک" }, { value: "avatar", label: "آواتار" }, { value: "other", label: "سایر" }]} /></label>
              <label className="space-y-1 sm:col-span-2"><span className="text-xs font-black text-slate-600">کپشن</span><textarea value={draft.caption} onChange={(e) => set("caption", e.target.value)} className="min-h-24 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" /></label>
              <label className="space-y-1 sm:col-span-2"><span className="text-xs font-black text-slate-600">یادداشت داخلی</span><TextInput value={draft.internalNote} onChange={(v) => set("internalNote", v)} /></label>
            </div>
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 bg-white p-4">
            <Button variant="secondary" onClick={onClose}>انصراف</Button>
            <Button onClick={save} disabled={saving}>{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />} ذخیره و اتصال</Button>
          </div>
        </section>
    </div>
  );
}

function UploadPanel({ open, onClose, onUploaded }: { open: boolean; onClose: () => void; onUploaded: (row: MediaRow) => void }) {
  const [draft, setDraft] = useState<UploadDraft>(EMPTY_UPLOAD);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  if (!open) return null;
  const set = (key: keyof UploadDraft, value: string | File | null) => setDraft((d) => ({ ...d, [key]: value }));
  async function upload() {
    if (!draft.file) return;
    setBusy(true);
    try {
      const form = new FormData();
      form.set("file", draft.file);
      Object.entries(draft).forEach(([key, value]) => {
        if (key !== "file" && value) form.set(key, String(value));
      });
      const data = await apiJson<{ data: MediaRow }>("/api/admin/upload", { method: "POST", body: form });
      onUploaded(data.data);
      setDraft(EMPTY_UPLOAD);
      onClose();
    } finally { setBusy(false); }
  }
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center overflow-y-auto bg-slate-950/35 p-2 backdrop-blur-sm sm:p-4" onMouseDown={onClose}>
        <section className="mx-auto flex h-[calc(100dvh-2rem)] max-h-[56rem] min-h-0 w-full max-w-3xl flex-col overflow-hidden rounded-[1.35rem] border border-slate-200/80 bg-white shadow-[0_14px_40px_rgba(15,23,42,0.045)]" onMouseDown={(e) => e.stopPropagation()}>
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 p-4">
            <div><h2 className="text-lg font-black text-slate-950">آپلود رسانه امن</h2><p className="text-xs font-bold text-slate-500">فایل validate می‌شود، hash می‌گیرد، در کتابخانه ثبت می‌شود و در صورت نیاز به موجودیت وصل می‌شود.</p></div>
            <button type="button" onClick={onClose} className="grid h-10 w-10 cursor-pointer place-items-center rounded-2xl bg-slate-100 text-slate-600 hover:bg-slate-200"><X className="h-5 w-5" /></button>
          </div>
          <div className="grid min-h-0 flex-1 gap-4 overflow-y-auto overscroll-contain p-4 sm:grid-cols-2">
            <FileDropPasteArea ariaLabel="فایل رسانه" disabled={busy} onFiles={(files) => set("file", files[0])} className="rounded-[1.5rem] sm:col-span-2">
            <button type="button" onClick={() => inputRef.current?.click()} className={cn("grid w-full cursor-pointer place-items-center rounded-[1.5rem] border-2 border-dashed p-8 text-center transition", draft.file ? "border-emerald-200 bg-emerald-50" : "border-violet-200 bg-violet-50/60 hover:bg-violet-50")}>
              <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm" className="hidden" onChange={(e) => set("file", e.target.files?.[0] ?? null)} />
              <Upload className="mb-3 h-8 w-8 text-violet-700" />
              <p className="text-sm font-black text-slate-800">{draft.file ? draft.file.name : "برای انتخاب فایل کلیک کن"}</p>
              <p className="mt-1 text-xs font-bold text-slate-500">تصویر JPG/PNG/WEBP تا ۶MB؛ ویدیو فقط با پردازش FFmpeg</p>
            </button>
            </FileDropPasteArea>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">نوع فایل</span><SelectInput value={draft.kind} onChange={(v) => set("kind", v)} options={[{ value: "image", label: "تصویر" }, { value: "video", label: "ویدیو" }]} /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">کاربرد</span><SelectInput value={draft.usage} onChange={(v) => set("usage", v)} options={[{ value: "cover", label: "کاور" }, { value: "gallery", label: "گالری" }, { value: "icon", label: "آیکون" }, { value: "video", label: "ویدیو" }, { value: "evidence", label: "مدرک" }, { value: "other", label: "سایر" }]} /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">نوع موجودیت</span><SelectInput value={draft.entityType} onChange={(v) => set("entityType", v)} options={[{ value: "none", label: "بدون اتصال" }, { value: "product", label: "محصول" }, { value: "need", label: "نیاز" }, { value: "idea", label: "ایده" }, { value: "campaign", label: "همراهی" }]} /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">شناسه/اسلاگ موجودیت</span><TextInput value={draft.entityId} onChange={(v) => set("entityId", v)} placeholder="id یا slug" /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">عنوان</span><TextInput value={draft.title} onChange={(v) => set("title", v)} /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">Alt</span><TextInput value={draft.altText} onChange={(v) => set("altText", v)} /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">نمایش عمومی</span><SelectInput value={draft.publicVisibility} onChange={(v) => set("publicVisibility", v)} options={[{ value: "hidden", label: "مخفی تا تأیید" }, { value: "public", label: "عمومی" }, { value: "internal_only", label: "فقط داخلی" }]} /></label>
            <label className="space-y-1"><span className="text-xs font-black text-slate-600">مالکیت</span><SelectInput value={draft.ownershipStatus} onChange={(v) => set("ownershipStatus", v)} options={[{ value: "owned", label: "مالکیت تأییدشده" }, { value: "licensed", label: "دارای مجوز" }, { value: "needs_proof", label: "نیازمند مدرک" }]} /></label>
            <label className="space-y-1 sm:col-span-2"><span className="text-xs font-black text-slate-600">کپشن</span><TextInput value={draft.caption} onChange={(v) => set("caption", v)} /></label>
          </div>
          <div className="flex shrink-0 justify-end gap-2 border-t border-slate-100 bg-white p-4"><Button variant="secondary" onClick={onClose}>انصراف</Button><Button onClick={upload} disabled={!draft.file || busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} آپلود</Button></div>
        </section>
    </div>
  );
}

export function MediaAdminClient() {
  const [rows, setRows] = useState<MediaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [status, setStatus] = useState("all");
  const [owner, setOwner] = useState("all");
  const [page, setPage] = useState(1);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editing, setEditing] = useState<MediaRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiJson<{ data: MediaRow[] }>("/api/admin/media?pageSize=250");
      setRows(data.data ?? []);
    } finally { setLoading(false); }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);


  const updateQuery = (value: string) => { setQuery(value); setPage(1); };
  const updateKind = (value: string) => { setKind(value); setPage(1); };
  const updateStatus = (value: string) => { setStatus(value); setPage(1); };
  const updateOwner = (value: string) => { setOwner(value); setPage(1); };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (kind !== "all" && kindOf(row) !== kind) return false;
      if (status !== "all" && String(row.status ?? row.reviewStatus) !== status) return false;
      if (owner !== "all" && String(row.ownerType ?? row.entityType ?? "none") !== owner) return false;
      if (!q) return true;
      return JSON.stringify(row).toLowerCase().includes(q);
    });
  }, [rows, query, kind, status, owner]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const pageRows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const stats = useMemo(() => ({
    all: rows.length,
    images: rows.filter((r) => kindOf(r) === "image").length,
    videos: rows.filter((r) => kindOf(r) === "video").length,
    docs: rows.filter((r) => kindOf(r) === "document").length,
    review: rows.filter((r) => ["pending_review", "uploaded"].includes(String(r.status ?? r.reviewStatus))).length,
  }), [rows]);

  async function remove(row: MediaRow) {
    const reason = window.prompt(`دلیل حذف رسانه «${titleOf(row)}» را بنویس:`);
    if (!reason) return;
    try {
      const result = await apiJson<{ message?: string; data?: { pendingApproval?: boolean } }>(`/api/admin/media/${encodeURIComponent(row.id)}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, mode: "soft" }) });
      if (result.data?.pendingApproval) window.alert(result.message ?? "درخواست حذف برای تأیید دوم ثبت شد.");
      else setRows((current) => current.filter((x) => x.id !== row.id));
    } catch (error) {
      const message = error instanceof Error ? error.message : "حذف رسانه ناموفق بود.";
      if (!message.includes("استفاده")) { window.alert(message); return; }
      const force = window.confirm(`${message}\n\nاگر ادامه بدهی، این تصویر از تمام محصولات و محتواهای متصل جدا می‌شود و آن‌ها از تصویر جایگزین یا حالت بدون تصویر استفاده می‌کنند. ادامه می‌دهی؟`);
      if (!force) return;
      const result = await apiJson<{ message?: string; data?: { pendingApproval?: boolean } }>(`/api/admin/media/${encodeURIComponent(row.id)}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reason, mode: "soft", forceDetach: true }) });
      if (result.data?.pendingApproval) window.alert(result.message ?? "درخواست جداسازی و حذف برای تأیید دوم ثبت شد.");
      else setRows((current) => current.filter((x) => x.id !== row.id));
    }
  }

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader title="رسانه‌ها" description="کتابخانه واقعی فایل‌ها؛ آپلود امن، بررسی مالکیت، اتصال به محصول/نیاز/ایده/همراهی و حذف کنترل‌شده." badge="Media Library" action={<Button onClick={() => setUploadOpen(true)}><Plus className="h-4 w-4" /> آپلود رسانه</Button>} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Card className="p-4"><p className="text-xs font-black text-slate-400">کل رسانه‌ها</p><p className="mt-2 text-2xl font-black text-slate-950">{faNumber(stats.all)}</p></Card>
        <Card className="p-4"><p className="text-xs font-black text-slate-400">تصویر</p><p className="mt-2 text-2xl font-black text-violet-700">{faNumber(stats.images)}</p></Card>
        <Card className="p-4"><p className="text-xs font-black text-slate-400">ویدیو</p><p className="mt-2 text-2xl font-black text-blue-700">{faNumber(stats.videos)}</p></Card>
        <Card className="p-4"><p className="text-xs font-black text-slate-400">سند</p><p className="mt-2 text-2xl font-black text-slate-700">{faNumber(stats.docs)}</p></Card>
        <Card className="p-4"><p className="text-xs font-black text-slate-400">در انتظار بررسی</p><p className="mt-2 text-2xl font-black text-amber-600">{faNumber(stats.review)}</p></Card>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 lg:grid-cols-[1.5fr_repeat(3,minmax(150px,180px))_auto] lg:items-end">
          <label className="space-y-1"><span className="flex items-center gap-1 text-xs font-black text-slate-600"><Search className="h-4 w-4" /> جست‌وجو</span><TextInput value={query} onChange={updateQuery} placeholder="عنوان، نام فایل، شناسه، مالک..." /></label>
          <label className="space-y-1"><span className="text-xs font-black text-slate-600">نوع</span><SelectInput value={kind} onChange={updateKind} options={[{ value: "all", label: "همه" }, { value: "image", label: "تصویر" }, { value: "video", label: "ویدیو" }, { value: "document", label: "سند" }]} /></label>
          <label className="space-y-1"><span className="text-xs font-black text-slate-600">وضعیت</span><SelectInput value={status} onChange={updateStatus} options={[{ value: "all", label: "همه" }, { value: "pending_review", label: "در انتظار" }, { value: "approved", label: "تأییدشده" }, { value: "hidden", label: "مخفی" }, { value: "removed", label: "حذف‌شده" }]} /></label>
          <label className="space-y-1"><span className="text-xs font-black text-slate-600">اتصال</span><SelectInput value={owner} onChange={updateOwner} options={[{ value: "all", label: "همه" }, { value: "product", label: "محصول" }, { value: "need", label: "نیاز" }, { value: "idea", label: "ایده" }, { value: "campaign", label: "همراهی" }, { value: "none", label: "بدون اتصال" }]} /></label>
          <Button variant="secondary" onClick={load}><RefreshCw className="h-4 w-4" /> تازه‌سازی</Button>
        </div>
      </Card>

      {loading ? <Card className="grid min-h-72 place-items-center p-8"><Loader2 className="h-8 w-8 animate-spin text-violet-700" /></Card> : pageRows.length ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {pageRows.map((row) => <MediaCard key={row.id} row={row} onEdit={setEditing} onDelete={remove} />)}
        </div>
      ) : (
        <Card className="grid min-h-72 place-items-center p-8 text-center"><div><Archive className="mx-auto mb-3 h-10 w-10 text-slate-300" /><p className="text-sm font-black text-slate-700">رسانه‌ای با این فیلتر پیدا نشد.</p><p className="mt-1 text-xs font-bold text-slate-400">از دکمه آپلود رسانه شروع کن.</p></div></Card>
      )}

      <div className="flex flex-col gap-3 rounded-[1.4rem] border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs font-black text-slate-500"><Filter className="inline h-4 w-4" /> نمایش {faNumber(filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0)} تا {faNumber(Math.min(page * PAGE_SIZE, filtered.length))} از {faNumber(filtered.length)}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>قبلی</Button>
          {Array.from({ length: totalPages }).slice(0, 6).map((_, i) => <button key={i} type="button" onClick={() => setPage(i + 1)} className={cn("h-8 w-8 cursor-pointer rounded-xl text-xs font-black", page === i + 1 ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200")}>{faNumber(i + 1)}</button>)}
          <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>بعدی</Button>
        </div>
      </div>

      <UploadPanel open={uploadOpen} onClose={() => setUploadOpen(false)} onUploaded={(row) => setRows((current) => [row, ...current.filter((x) => x.id !== row.id)])} />
      {editing ? <EditPanel row={editing} onClose={() => setEditing(null)} onSaved={(row) => setRows((current) => current.map((x) => x.id === row.id ? row : x))} /> : null}
    </div>
  );
}
