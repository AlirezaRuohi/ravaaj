"use client";
import { FileDropPasteArea } from "@/components/media/FileDropPasteArea";

import MoneyInput from "@/components/forms/MoneyInput";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import {
  Check,
  ChevronDown,
  ClipboardList,
  Image as ImageIcon,
  Link2,
  Loader2,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Upload,
  UserRound,
  X,
} from "lucide-react";
import SlugField from "@/components/forms/SlugField";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { CONTENT_CATEGORIES, NEED_URGENCY_OPTIONS } from "@/lib/content-taxonomy";
import { Badge, Button, Card, PageHeader, cn } from "./AdminPrimitives";

type Owner = {
  id: string;
  label: string;
  name?: string | null;
  username?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
};

type NeedCategory = "" | (typeof CONTENT_CATEGORIES)[number];
type NeedUrgency = (typeof NEED_URGENCY_OPTIONS)[number]["value"];
type ReviewStatusValue = "draft" | "pending_review" | "approved" | "published";
type RiskLevelValue = "low" | "medium" | "high" | "critical";

type AdminNeedForm = {
  ownerId: string;
  ownerName: string;
  title: string;
  slug: string;
  category: NeedCategory;
  urgency: NeedUrgency;
  summary: string;
  description: string;
  problem: string;
  solution: string;
  demoUrl: string;
  currentSolutions: string;
  relatedProducts: string;
  similarNeeds: string;
  timelineSteps: string;
  showTimeline: boolean;
  builderUpdateText: string;
  audience: string;
  expectedPrice: string;
  referenceUrl: string;
  coverImage: string;
  tags: string[];
  status: ReviewStatusValue;
  riskLevel: RiskLevelValue;
  allowPublic: boolean;
  reason: string;
};

const INITIAL_FORM: AdminNeedForm = {
  ownerId: "",
  ownerName: "",
  title: "",
  slug: "",
  category: "",
  urgency: "medium",
  summary: "",
  description: "",
  problem: "",
  solution: "",
  demoUrl: "",
  currentSolutions: "",
  relatedProducts: "",
  similarNeeds: "",
  timelineSteps: "",
  showTimeline: true,
  builderUpdateText: "",
  audience: "",
  expectedPrice: "",
  referenceUrl: "",
  coverImage: "",
  tags: [],
  status: "pending_review",
  riskLevel: "low",
  allowPublic: true,
  reason: "ثبت نیاز توسط ادمین به نام کاربر",
};

const REVIEW_STATUS_OPTIONS: Array<{ value: ReviewStatusValue; label: string; hint: string }> = [
  { value: "draft", label: "پیش‌نویس", hint: "فعلاً عمومی نشود" },
  { value: "pending_review", label: "در انتظار بررسی", hint: "مثل ثبت عمومی" },
  { value: "approved", label: "تأییدشده", hint: "آماده انتشار" },
  { value: "published", label: "منتشرشده", hint: "مستقیم در سایت دیده شود" },
];

const RISK_OPTIONS: Array<{ value: RiskLevelValue; label: string }> = [
  { value: "low", label: "کم" },
  { value: "medium", label: "متوسط" },
  { value: "high", label: "بالا" },
  { value: "critical", label: "بحرانی" },
];

function onlyDigits(value: string) {
  return value.replace(/[^0-9]/g, "");
}

function ownerDisplay(owner?: Owner | null) {
  if (!owner) return "";
  return owner.name || owner.username || owner.label || owner.phone || owner.email || owner.id;
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="mb-2 block text-right text-xs font-black text-slate-800 sm:text-sm">
      {children}
      {required ? <span className="mr-1 text-rose-500">*</span> : null}
    </label>
  );
}

function FieldHint({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-xs font-bold leading-6 text-slate-400">{children}</p>;
}

function TextInput({
  value,
  onChange,
  placeholder,
  maxLength,
  type = "text",
  dir = "rtl",
  icon,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  type?: string;
  dir?: "rtl" | "ltr";
  icon?: ReactNode;
}) {
  return (
    <div className="relative">
      {icon ? <span className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{icon}</span> : null}
      <input
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        maxLength={maxLength}
        className={cn(
          "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100",
          icon ? "pr-10" : "",
          dir === "ltr" ? "text-left" : "text-right",
        )}
        dir={dir}
      />
    </div>
  );
}

function TextArea({
  value,
  onChange,
  placeholder,
  rows = 4,
  maxLength,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
}) {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
        dir="rtl"
      />
      {maxLength ? <span className="absolute bottom-3 left-4 text-[11px] font-bold text-slate-400">{value.length}/{maxLength}</span> : null}
    </div>
  );
}

function SelectInput({
  value,
  onChange,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 text-right text-sm font-bold text-slate-800 outline-none transition hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

function SectionCard({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <div className="mb-5 flex items-start gap-3">
        {icon ? <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">{icon}</span> : null}
        <div>
          <h2 className="text-base font-black text-slate-950 sm:text-lg">{title}</h2>
          {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </Card>
  );
}

type AdminTimelineRow = { title: string; date: string; status: "done" | "current" | "planned" };

const DEFAULT_ADMIN_NEED_TIMELINE_ROWS: AdminTimelineRow[] = [
  { title: "ثبت نیاز", date: "", status: "done" },
  { title: "اعتبارسنجی با کاربران", date: "", status: "current" },
  { title: "جمع‌آوری حمایت و تستر", date: "", status: "planned" },
  { title: "دعوت سازنده یا شروع همراهی", date: "", status: "planned" },
  { title: "ساخت نسخه اولیه محصول", date: "", status: "planned" },
];

function parseAdminTimelineRows(value: string): AdminTimelineRow[] {
  const text = value.trim();
  if (!text) return DEFAULT_ADMIN_NEED_TIMELINE_ROWS.map((row) => ({ ...row }));
  let source: unknown = text;
  try { source = JSON.parse(text); } catch {}
  const rows = Array.isArray(source) ? source : String(source).split(/\n+/).filter(Boolean);
  return rows.map((raw): AdminTimelineRow | null => {
    let item: Record<string, unknown> | null = null;
    if (typeof raw === "string") {
      const [title, date, status] = raw.split("|").map((part) => part.trim());
      item = { title, date, status };
    } else if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      item = raw as Record<string, unknown>;
    }
    if (!item) return null;
    const title = String(item.title ?? item.name ?? "").trim();
    if (!title) return null;
    const rawStatus = String(item.status ?? "").trim();
    const status: AdminTimelineRow["status"] = rawStatus === "current" ? "current" : rawStatus === "done" || item.done === true ? "done" : "planned";
    return { title, date: String(item.date ?? "").trim(), status };
  }).filter((row): row is AdminTimelineRow => row !== null);
}

function stringifyAdminTimelineRows(rows: AdminTimelineRow[]) {
  return JSON.stringify(rows.map((row) => ({ title: row.title.trim(), date: row.date.trim(), status: row.status })).filter((row) => row.title), null, 2);
}

function AdminTimelineEditor({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const rows = parseAdminTimelineRows(value);
  const commit = (nextRows: AdminTimelineRow[]) => onChange(stringifyAdminTimelineRows(nextRows));
  const updateRow = (index: number, patch: Partial<AdminTimelineRow>) => commit(rows.map((row, rowIndex) => rowIndex === index ? { ...row, ...patch } : row));
  const moveRow = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const nextRows = [...rows];
    const [item] = nextRows.splice(index, 1);
    nextRows.splice(target, 0, item);
    commit(nextRows);
  };
  return (
    <div className="rounded-[1.35rem] border border-slate-200 bg-white p-3 shadow-sm shadow-slate-100/70">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div><FieldLabel>مسیر یک نیاز تا محصول</FieldLabel><FieldHint>مسیر پیش‌فرض برای همه نیازها یکسان است؛ تاریخ هر مرحله را با تقویم شمسی تعیین کن.</FieldHint></div>
        <button type="button" onClick={() => commit([...rows, { title: "", date: "", status: "planned" }])} className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800"><Plus className="h-4 w-4" /> افزودن مرحله</button>
      </div>
      {rows.length ? <div className="space-y-3">{rows.map((row, index) => (
        <div key={index} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><span className="text-[11px] font-black text-slate-500">مرحله {(index + 1).toLocaleString("fa-IR")}</span><div className="flex flex-wrap gap-1.5"><button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0} className="h-8 rounded-xl border bg-white px-2.5 text-[10px] font-black disabled:opacity-40">بالا</button><button type="button" onClick={() => moveRow(index, 1)} disabled={index === rows.length - 1} className="h-8 rounded-xl border bg-white px-2.5 text-[10px] font-black disabled:opacity-40">پایین</button><button type="button" onClick={() => commit(rows.filter((_, i) => i !== index))} className="inline-flex h-8 items-center gap-1 rounded-xl border border-rose-100 bg-white px-2.5 text-[10px] font-black text-rose-500"><Trash2 className="h-3.5 w-3.5" /> حذف</button></div></div>
          <div className="grid gap-3 md:grid-cols-[1fr_220px_200px]">
            <div><FieldLabel>عنوان مرحله</FieldLabel><TextInput value={row.title} onChange={(title) => updateRow(index, { title })} placeholder="مثلاً طراحی نمونه اولیه" /></div>
            <div><FieldLabel>تاریخ شمسی</FieldLabel><DatePicker value={row.date || undefined} onChange={(date: DateObject | null) => updateRow(index, { date: date ? date.format("YYYY/MM/DD") : "" })} calendar={persian} locale={persian_fa} format="YYYY/MM/DD" calendarPosition="bottom-right" inputClass="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none focus:border-violet-400 focus:ring-4 focus:ring-violet-100" /></div>
            <div><FieldLabel>وضعیت</FieldLabel><SelectInput value={row.status} onChange={(status) => updateRow(index, { status: status as AdminTimelineRow["status"] })}><option value="done">انجام‌شده</option><option value="current">مرحله فعلی</option><option value="planned">برنامه‌ریزی‌شده</option></SelectInput></div>
          </div>
        </div>
      ))}</div> : <button type="button" onClick={() => commit(DEFAULT_ADMIN_NEED_TIMELINE_ROWS)} className="w-full rounded-2xl border border-dashed border-violet-200 py-5 text-xs font-black text-violet-600">بازیابی مسیر پیش‌فرض</button>}
    </div>
  );
}

function TagEditor({ tags, value, onValue, onAdd, onRemove }: { tags: string[]; value: string; onValue: (value: string) => void; onAdd: () => void; onRemove: (tag: string) => void }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3">
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(event) => onValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              onAdd();
            }
          }}
          placeholder="مثلاً فروش، آموزش، هوش مصنوعی…"
          className="h-10 min-w-0 flex-1 rounded-xl bg-slate-50 px-3 text-sm font-bold text-slate-800 outline-none ring-1 ring-slate-100 placeholder:text-slate-400 focus:ring-violet-200"
        />
        <button type="button" onClick={onAdd} className="inline-flex h-10 items-center justify-center rounded-xl bg-slate-900 px-4 text-xs font-black text-white transition hover:bg-slate-800">
          افزودن
        </button>
      </div>
      {tags.length ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <button key={tag} type="button" onClick={() => onRemove(tag)} className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700 ring-1 ring-violet-100 transition hover:bg-rose-50 hover:text-rose-600 hover:ring-rose-100">
              <X className="h-3.5 w-3.5" />
              {tag}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function AdminNeedSubmitForm() {
  const [form, setForm] = useState<AdminNeedForm>(INITIAL_FORM);
  const [owners, setOwners] = useState<Owner[]>([]);
  const [ownerQuery, setOwnerQuery] = useState("");
  const [ownersLoading, setOwnersLoading] = useState(false);
  const [ownersError, setOwnersError] = useState("");
  const [tagInput, setTagInput] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [createdSlug, setCreatedSlug] = useState("");
  const ownerSearchRef = useRef(0);

  const selectedOwner = useMemo(() => owners.find((owner) => owner.id === form.ownerId) ?? null, [form.ownerId, owners]);

  useEffect(() => {
    let ignore = false;
    const seq = ownerSearchRef.current + 1;
    ownerSearchRef.current = seq;
    const timeout = window.setTimeout(async () => {
      setOwnersLoading(true);
      setOwnersError("");
      try {
        const query = ownerQuery.trim();
        const res = await fetch(`/api/admin/content-users${query ? `?q=${encodeURIComponent(query)}` : ""}`, { cache: "no-store", credentials: "include" });
        const data = (await res.json().catch(() => ({}))) as { data?: Owner[]; error?: string; message?: string };
        if (!res.ok) throw new Error(data.error || data.message || "دریافت کاربران ناموفق بود.");
        if (!ignore && ownerSearchRef.current === seq) setOwners(Array.isArray(data.data) ? data.data : []);
      } catch (err) {
        if (!ignore) setOwnersError(err instanceof Error ? err.message : "دریافت کاربران ناموفق بود.");
      } finally {
        if (!ignore) setOwnersLoading(false);
      }
    }, ownerQuery ? 250 : 0);

    return () => {
      ignore = true;
      window.clearTimeout(timeout);
    };
  }, [ownerQuery]);

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "ثبت نیاز ناموفق بود", description: error });
  }, [error]);

  function patch(patchValue: Partial<AdminNeedForm>) {
    setForm((current) => ({ ...current, ...patchValue }));
  }

  function addTag() {
    const tag = tagInput.trim();
    if (!tag || form.tags.includes(tag) || form.tags.length >= 8) return;
    patch({ tags: [...form.tags, tag] });
    setTagInput("");
  }

  async function uploadCover(file?: File | null) {
    if (!file) return;
    setUploadError("");
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      fd.append("usage", "cover");
      const res = await fetch("/api/admin/upload", {
        method: "POST",
        credentials: "include",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as { url?: string; name?: string; message?: string; error?: string };
      if (!res.ok) throw new Error(data.message || data.error || "آپلود تصویر ناموفق بود.");
      patch({ coverImage: data.url ?? "" });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "آپلود تصویر ناموفق بود.");
    } finally {
      setUploadingCover(false);
    }
  }

  function validate(): string {
    if (!form.ownerId) return "برای ثبت نیاز در پنل ادمین باید مالک نیاز را انتخاب کنی.";
    if (!form.title.trim()) return "عنوان نیاز الزامی است.";
    if (!form.category) return "دسته‌بندی نیاز الزامی است.";
    if (form.summary.trim().length < 12) return "متن کوتاه زیر عنوان کارت باید حداقل ۱۲ کاراکتر باشد.";
    if (!form.problem.trim()) return "صورت مسئله الزامی است.";
    if (form.description.trim().length < 20) return "زمینه و تجربه مسئله باید حداقل ۲۰ کاراکتر باشد.";
    return "";
  }

  async function handleSubmit() {
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    setError("");
    setCreatedSlug("");
    try {
      const ownerName = form.ownerName || ownerDisplay(selectedOwner);
      const res = await fetch("/api/admin/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ownerId: form.ownerId,
          ownerName,
          title: form.title.trim(),
          slug: form.slug.trim() || undefined,
          category: form.category,
          summary: form.summary.trim() || undefined,
          subtitle: form.summary.trim() || undefined,
          description: form.description.trim(),
          problem: form.problem.trim() || undefined,
          solution: form.solution.trim() || undefined,
          demoUrl: form.demoUrl.trim() || undefined,
          audience: form.audience.trim() || undefined,
          currentSolutions: form.currentSolutions.trim() || undefined,
          relatedProducts: form.relatedProducts.trim() || undefined,
          similarNeeds: form.similarNeeds.trim() || undefined,
          timelineSteps: form.timelineSteps.trim() || undefined,
          showTimeline: form.showTimeline,
          builderUpdateText: form.builderUpdateText.trim() || undefined,
          expectedPrice: form.expectedPrice.trim() || undefined,
          urgency: form.urgency,
          referenceUrl: form.referenceUrl.trim() || undefined,
          coverImage: form.coverImage.trim() || undefined,
          image: form.coverImage.trim() || undefined,
          tags: form.tags.map((tag) => tag.trim()).filter(Boolean),
          status: form.status,
          riskLevel: form.riskLevel,
          allowPublic: form.allowPublic,
          reason: form.reason.trim() || "ثبت نیاز توسط ادمین به نام کاربر",
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { data?: { slug?: string }; error?: string; message?: string };
      if (!res.ok) throw new Error(data.error || data.message || "ثبت نیاز ناموفق بود.");
      const slug = data.data?.slug ?? "";
      setCreatedSlug(slug);
      showDashboardToast({ type: "success", title: "نیاز ثبت شد", description: ownerName ? `نیاز به نام ${ownerName} ثبت شد.` : "نیاز با موفقیت ثبت شد." });
      setForm(INITIAL_FORM);
      setTagInput("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت نیاز ناموفق بود.");
    } finally {
      setSaving(false);
    }
  }

  const disabled = saving || uploadingCover;

  return (
    <div dir="rtl" className="space-y-5">
      <PageHeader
        title="ثبت نیاز از پنل ادمین"
        description="این فرم مخصوص ادمین است؛ همه بخش‌های ثبت نیاز در یک صفحه دیده می‌شود و نیاز به نام کاربر انتخاب‌شده ثبت می‌شود."
        badge="یک‌مرحله‌ای"
        parent={{ href: "/admin/needs", label: "نیازها" }}
        back={{ href: "/admin/needs", label: "بازگشت به نیازها" }}
      />

      {createdSlug ? (
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-sm font-black text-emerald-700">
          نیاز با موفقیت ثبت شد.
          <div className="mt-2 flex flex-wrap gap-2">
            <Link href={`/admin/needs/${encodeURIComponent(createdSlug)}`} className="rounded-xl bg-emerald-600 px-3 py-2 text-xs text-white transition hover:bg-emerald-700">مشاهده در پنل</Link>
            <Link href={`/needs/${encodeURIComponent(createdSlug)}`} className="rounded-xl bg-white px-3 py-2 text-xs text-emerald-700 ring-1 ring-emerald-100 transition hover:bg-emerald-100">مشاهده عمومی</Link>
          </div>
        </div>
      ) : null}

      {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-600">{error}</div> : null}

      <div className="grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <div className="space-y-5">
          <SectionCard title="مالک و اطلاعات اصلی" description="در پنل ادمین، انتخاب مالک اجباری است تا نیاز در داشبورد همان کاربر قرار بگیرد." icon={<UserRound className="h-5 w-5" />}>
            <div>
              <FieldLabel required>مالک نیاز</FieldLabel>
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <div className="relative mb-3">
                  <Search className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    value={ownerQuery}
                    onChange={(event) => setOwnerQuery(event.target.value)}
                    placeholder="جست‌وجوی کاربر با نام، موبایل، ایمیل یا شهر…"
                    className="h-11 w-full rounded-2xl bg-white px-10 text-sm font-bold text-slate-800 outline-none ring-1 ring-slate-200 placeholder:text-slate-400 focus:ring-violet-200"
                  />
                  {ownersLoading ? <Loader2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-violet-500" /> : null}
                </div>
                {ownersError ? <p className="mb-3 text-xs font-black text-rose-500">{ownersError}</p> : null}
                <div className="max-h-60 space-y-2 overflow-auto pr-1">
                  {owners.map((owner) => {
                    const selected = form.ownerId === owner.id;
                    return (
                      <button
                        key={owner.id}
                        type="button"
                        onClick={() => patch({ ownerId: owner.id, ownerName: ownerDisplay(owner) })}
                        className={cn(
                          "flex w-full items-center justify-between gap-3 rounded-2xl border p-3 text-right transition",
                          selected ? "border-violet-300 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-700 hover:border-violet-200 hover:bg-white",
                        )}
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-black">{ownerDisplay(owner)}</span>
                          <span className="mt-1 block truncate text-[11px] font-bold text-slate-400">{[owner.phone, owner.email, owner.city].filter(Boolean).join(" · ") || owner.id}</span>
                        </span>
                        {selected ? <Check className="h-5 w-5 shrink-0 text-violet-700" /> : null}
                      </button>
                    );
                  })}
                  {!ownersLoading && !owners.length ? <p className="rounded-2xl bg-white px-4 py-5 text-center text-xs font-bold text-slate-400 ring-1 ring-slate-100">کاربری پیدا نشد.</p> : null}
                </div>
              </div>
            </div>

            <div>
              <FieldLabel required>عنوان نیاز</FieldLabel>
              <TextInput value={form.title} onChange={(title) => patch({ title })} placeholder="مثلاً: اپ مدیریت سفارش برای فروشگاه اینستاگرامی" maxLength={120} />
            </div>
            <SlugField name={form.title} value={form.slug} onChange={(slug) => patch({ slug })} segment="needs" />
            <div>
              <FieldLabel required>دسته‌بندی</FieldLabel>
              <SelectInput value={form.category} onChange={(category) => patch({ category: category as NeedCategory })}>
                <option value="">انتخاب دسته</option>
                {CONTENT_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
              </SelectInput>
            </div>
            <div>
              <FieldLabel required>خلاصه کوتاه — فقط برای کارت</FieldLabel>
              <TextInput value={form.summary} onChange={(summary) => patch({ summary })} placeholder="مثلاً: ساخت قرارداد ساده، پیگیری پرداخت‌ها و یادآوری تعهدات پروژه‌ها." maxLength={96} />
              <FieldHint>{`${form.summary.trim().length.toLocaleString("fa-IR")} / ۹۶ کاراکتر؛ این متن در کارت‌های نیاز نمایش داده می‌شود.`}</FieldHint>
            </div>
            <div>
              <FieldLabel required>زمینه و تجربه مسئله</FieldLabel>
              <TextArea value={form.description} onChange={(description) => patch({ description })} placeholder="بگو مسئله در چه شرایطی رخ می‌دهد، چند وقت یک‌بار تکرار می‌شود، چه کسانی درگیرش هستند و چه اثری می‌گذارد." rows={7} maxLength={1800} />
              <FieldHint>زمینه، تکرار و اثر مسئله را توضیح بده؛ این متن مکمل صورت مسئله است و نباید صرفاً همان جمله را تکرار کند.</FieldHint>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div><FieldLabel required>صورت مسئله کوتاه و دقیق</FieldLabel><TextArea value={form.problem} onChange={(problem) => patch({ problem })} placeholder="دقیقاً چه مسئله‌ای باید حل شود؟" rows={4} maxLength={700} /></div>
              <div><FieldLabel>انتظار از یک راه‌حل خوب</FieldLabel><TextArea value={form.solution} onChange={(solution) => patch({ solution })} placeholder="اختیاری؛ بگو یک راه‌حل خوب چه نتیجه یا ویژگی‌ای باید داشته باشد، بدون اینکه لازم باشد محصول را طراحی کنی." rows={4} maxLength={700} /><FieldHint>این فیلد درباره نیازمندی و نتیجه مورد انتظار است، نه طرح محصول یا ایده نهایی.</FieldHint></div>
            </div>
            <div><FieldLabel>لینک دمو / نمونه</FieldLabel><TextInput value={form.demoUrl} onChange={(demoUrl) => patch({ demoUrl })} placeholder="https://demo.example.com" type="url" dir="ltr" icon={<Link2 className="h-4 w-4" />} /></div>
          </SectionCard>

          <SectionCard title="جزئیات تکمیلی" description="همان اطلاعات مرحله دوم فرم عمومی، اما یک‌جا برای ادمین." icon={<ClipboardList className="h-5 w-5" />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>مخاطب / صاحب مسئله</FieldLabel>
                <TextInput value={form.audience} onChange={(audience) => patch({ audience })} placeholder="مثلاً فروشگاه‌های کوچک، دانشجوها…" maxLength={200} />
              </div>
              <div>
                <FieldLabel>قیمت موردانتظار</FieldLabel>
                <MoneyInput value={form.expectedPrice} onValueChange={(expectedPrice) => patch({ expectedPrice })} placeholder="مثلاً 200,000" className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
              </div>
            </div>
            <div>
              <FieldLabel>راه‌حل‌های فعلی کاربران</FieldLabel>
              <TextArea value={form.currentSolutions} onChange={(currentSolutions) => patch({ currentSolutions })} placeholder={"هر خط: عنوان راه‌حل | توضیح کوتاه | برچسب اختیاری\nمثلاً: اکسل | پیگیری دستی پرداخت‌ها و تعهدات | دستی"} rows={4} maxLength={900} />
              <FieldHint>این بخش در «راه‌حل‌های فعلی کاربران» صفحه جزئیات نیاز نمایش داده می‌شود.</FieldHint>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>محصولات مرتبط</FieldLabel>
                <TextArea value={form.relatedProducts} onChange={(relatedProducts) => patch({ relatedProducts })} placeholder={"هر خط فقط slug محصول منتشرشده\nمثلاً: taskino"} rows={3} />
                <FieldHint>slug هنگام ذخیره اعتبارسنجی می‌شود و فقط محصول عمومی پذیرفته خواهد شد.</FieldHint>
              </div>
              <div>
                <FieldLabel>نیازهای مشابه</FieldLabel>
                <TextArea value={form.similarNeeds} onChange={(similarNeeds) => patch({ similarNeeds })} placeholder={"هر خط فقط slug نیاز منتشرشده\nمثلاً: online-factor"} rows={3} />
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-violet-100 bg-violet-50/40 p-4"><input type="checkbox" checked={form.showTimeline} onChange={(event) => patch({ showTimeline: event.target.checked })} className="mt-1 h-4 w-4 accent-violet-700" /><span><span className="block text-sm font-black text-slate-900">نمایش مسیر در صفحه عمومی</span><span className="mt-1 block text-xs font-bold text-slate-500">خاموش‌کردن این گزینه مسیر را پنهان می‌کند، بدون اینکه اطلاعات مرحله‌ها پاک شود.</span></span></label>
            <AdminTimelineEditor value={form.timelineSteps} onChange={(timelineSteps) => patch({ timelineSteps })} />
            <div>
              <FieldLabel>آخرین آپدیت سازنده</FieldLabel>
              <TextArea value={form.builderUpdateText} onChange={(builderUpdateText) => patch({ builderUpdateText })} placeholder="اگر خالی باشد، آپدیتی در صفحه جزئیات نمایش داده نمی‌شود." rows={3} />
              <FieldHint>تاریخ این بخش به‌صورت خودکار و فقط هنگام تغییر متن ثبت می‌شود.</FieldHint>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>فوریت</FieldLabel>
                <SelectInput value={form.urgency} onChange={(urgency) => patch({ urgency: urgency as NeedUrgency })}>
                  {NEED_URGENCY_OPTIONS.map((urgency) => <option key={urgency.value} value={urgency.value}>{urgency.label}</option>)}
                </SelectInput>
              </div>
              <div>
                <FieldLabel>لینک مرجع یا نمونه مشابه</FieldLabel>
                <TextInput value={form.referenceUrl} onChange={(referenceUrl) => patch({ referenceUrl })} placeholder="https://example.com" type="url" dir="ltr" icon={<Link2 className="h-4 w-4" />} />
              </div>
            </div>
            <div>
              <FieldLabel>برچسب‌ها</FieldLabel>
              <TagEditor tags={form.tags} value={tagInput} onValue={setTagInput} onAdd={addTag} onRemove={(tag) => patch({ tags: form.tags.filter((item) => item !== tag) })} />
            </div>
          </SectionCard>
        </div>

        <div className="space-y-5">
          <SectionCard title="تصویر کار" description="تصویر اصلی نیاز؛ همان تصویری که در کارت و صفحه جزئیات نمایش داده می‌شود." icon={<ImageIcon className="h-5 w-5" />}>
            <FileDropPasteArea ariaLabel="تصویر نیاز" disabled={uploadingCover} onFiles={(files) => { void uploadCover(files[0]); }} className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-3">
              {form.coverImage ? (
                <div className="mb-3 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                  <RuntimeImage src={form.coverImage} alt="تصویر کار" className="h-48 w-full object-cover" />
                </div>
              ) : (
                <div className="mb-3 grid h-36 place-items-center rounded-2xl bg-white text-center text-xs font-bold leading-6 text-slate-400 ring-1 ring-slate-100">
                  تصویر کار اینجا نمایش داده می‌شود.
                </div>
              )}
              <div className="mb-3">
                <FieldLabel>لینک تصویر</FieldLabel>
                <TextInput value={form.coverImage} onChange={(coverImage) => patch({ coverImage })} placeholder="/uploads/... یا https://..." dir="ltr" />
              </div>
              <div className="flex flex-wrap gap-2">
                <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black text-white transition", uploadingCover ? "bg-slate-400" : "bg-violet-700 hover:bg-violet-800")}>
                  {uploadingCover ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                  {uploadingCover ? "در حال آپلود…" : form.coverImage ? "تغییر تصویر" : "بارگذاری تصویر"}
                  <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploadingCover} onChange={(event) => { void uploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                </label>
                {form.coverImage ? (
                  <button type="button" onClick={() => patch({ coverImage: "" })} className="inline-flex items-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 py-2.5 text-xs font-black text-rose-600 transition hover:bg-rose-50">
                    <Trash2 className="h-4 w-4" /> حذف تصویر
                  </button>
                ) : null}
              </div>
              {uploadError ? <p className="mt-2 text-xs font-bold text-rose-500">{uploadError}</p> : null}
            </FileDropPasteArea>
          </SectionCard>

          <SectionCard title="تنظیمات ادمین و انتشار" description="وضعیت انتشار، سطح ریسک و دسترسی عمومی را تعیین کن." icon={<ShieldCheck className="h-5 w-5" />}>
            <div className="grid gap-3 sm:grid-cols-2">
              {REVIEW_STATUS_OPTIONS.map((option) => {
                const selected = form.status === option.value;
                return (
                  <button key={option.value} type="button" onClick={() => patch({ status: option.value })} className={cn("rounded-2xl border p-3 text-right transition", selected ? "border-violet-300 bg-violet-50 text-violet-800" : "border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50/40")}>
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-black">{option.label}</span>
                      {selected ? <Check className="h-4 w-4" /> : null}
                    </span>
                    <span className="mt-1 block text-[11px] font-bold opacity-70">{option.hint}</span>
                  </button>
                );
              })}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <FieldLabel>سطح ریسک</FieldLabel>
                <SelectInput value={form.riskLevel} onChange={(riskLevel) => patch({ riskLevel: riskLevel as RiskLevelValue })}>
                  {RISK_OPTIONS.map((risk) => <option key={risk.value} value={risk.value}>{risk.label}</option>)}
                </SelectInput>
              </div>
              <div>
                <FieldLabel>یادداشت Audit</FieldLabel>
                <TextInput value={form.reason} onChange={(reason) => patch({ reason })} placeholder="دلیل ثبت توسط ادمین" />
              </div>
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-200 hover:bg-violet-50/40">
              <input type="checkbox" checked={form.allowPublic} onChange={(event) => patch({ allowPublic: event.target.checked })} className="mt-1 h-4 w-4 accent-violet-700" />
              <span>
                <span className="block text-sm font-black text-slate-900">بعد از تأیید/انتشار، نیاز عمومی دیده شود</span>
                <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">در صورت خاموش بودن، حتی با لینک مستقیم نیز برای کاربران عمومی قابل مشاهده نیست.</span>
              </span>
            </label>
          </SectionCard>

        </div>
      </div>

      <Card className="sticky bottom-4 z-10 border-violet-100 bg-white/95 p-3 shadow-[0_18px_60px_rgba(15,23,42,0.12)] backdrop-blur">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs font-black text-slate-500">
            <Badge tone={form.ownerId ? "emerald" : "rose"}>{form.ownerId ? "مالک انتخاب شده" : "مالک انتخاب نشده"}</Badge>
            <Badge tone={form.title.trim() ? "emerald" : "amber"}>{form.title.trim() ? "عنوان کامل" : "عنوان لازم است"}</Badge>
            <Badge tone={form.summary.trim().length >= 12 ? "emerald" : "amber"}>{form.summary.trim().length >= 12 ? "متن کارت کامل" : "متن کارت لازم است"}</Badge>
            <Badge tone={form.description.trim().length >= 20 ? "emerald" : "amber"}>{form.description.trim().length >= 20 ? "توضیح کامل" : "توضیح کوتاه"}</Badge>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button type="button" variant="secondary" disabled={disabled} onClick={() => { setForm(INITIAL_FORM); setTagInput(""); setCreatedSlug(""); setError(""); }}>
              پاک کردن فرم
            </Button>
            <Button type="button" disabled={disabled} onClick={handleSubmit}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {saving ? "در حال ثبت…" : "ثبت نیاز به نام کاربر"}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  );
}
