"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Eye,
  FileText,
  Heart,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  ListChecks,
  Loader2,
  Plus,
  Rocket,
  Send,
  Tag,
  Upload,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type NeedCategory =
  | ""
  | "اپلیکیشن موبایل"
  | "وب‌سایت"
  | "ابزار دیجیتال"
  | "محصول فیزیکی"
  | "کسب‌وکار"
  | "خانه و سبک زندگی"
  | "آموزش و محتوا";

type NeedUrgency = "کم" | "متوسط" | "زیاد" | "خیلی زیاد";
type SolutionStatus = "بدون راه‌حل" | "در حال ساخت" | "محصول مرتبط دارد";

type NeedSubmitFormProps = {
  embedded?: boolean;
  backHref?: string;
  successPrimaryHref?: string;
  successPrimaryLabel?: string;
  successSecondaryHref?: string;
  successSecondaryLabel?: string;
};

const DEFAULT_NEED_TIMELINE_TEXT = [
  { title: "ثبت نیاز", date: "شروع مسیر", done: true },
  { title: "اعتبارسنجی با کاربران", date: "در انتظار مشارکت", done: false },
  { title: "جمع‌آوری حمایت و تستر", date: "در حال پیگیری", done: false },
  { title: "دعوت سازنده یا همراهی", date: "پس از رسیدن به شواهد کافی", done: false },
  { title: "ساخت نسخه اولیه محصول", date: "پس از شروع همراهی", done: false },
]
  .map((item) => [item.title, item.date, String(item.done)].join(" | "))
  .join("\n");


interface NeedForm {
  title: string;
  slug: string;
  category: NeedCategory;
  solutionStatus: SolutionStatus;
  summary: string;
  description: string;
  problemContext: string;
  currentSolutions: string;
  targetAudience: string;
  expectedPrice: string;
  urgency: NeedUrgency;
  tags: string[];
  referenceUrl: string;
  relatedProductSlugs: string;
  relatedProducts: string;
  similarNeedSlugs: string;
  similarNeeds: string;
  timelineSteps: string;
  coverImageUrl: string;
  coverImageName: string;
  allowPublic: boolean;
}

const INITIAL: NeedForm = {
  title: "",
  slug: "",
  category: "",
  solutionStatus: "بدون راه‌حل",
  summary: "",
  description: "",
  problemContext: "",
  currentSolutions: "",
  targetAudience: "",
  expectedPrice: "",
  urgency: "متوسط",
  tags: [],
  referenceUrl: "",
  relatedProductSlugs: "",
  relatedProducts: "",
  similarNeedSlugs: "",
  similarNeeds: "",
  timelineSteps: DEFAULT_NEED_TIMELINE_TEXT,
  coverImageUrl: "",
  coverImageName: "",
  allowPublic: true,
};

const CATEGORIES: NeedCategory[] = [
  "اپلیکیشن موبایل",
  "وب‌سایت",
  "ابزار دیجیتال",
  "محصول فیزیکی",
  "کسب‌وکار",
  "خانه و سبک زندگی",
  "آموزش و محتوا",
];

const SOLUTION_STATUSES: SolutionStatus[] = ["بدون راه‌حل", "در حال ساخت", "محصول مرتبط دارد"];

const URGENCY_OPTIONS: { value: NeedUrgency; label: string; hint: string; icon: LucideIcon; active: string }[] = [
  { value: "کم", label: "کم", hint: "خوبه داشته باشیم", icon: Heart, active: "border-slate-300 bg-slate-50 text-slate-700" },
  { value: "متوسط", label: "متوسط", hint: "واقعاً کاربردی است", icon: ClipboardList, active: "border-sky-300 bg-sky-50 text-sky-700" },
  { value: "زیاد", label: "زیاد", hint: "حلش مهم است", icon: Rocket, active: "border-orange-300 bg-orange-50 text-orange-700" },
  { value: "خیلی زیاد", label: "خیلی زیاد", hint: "درد فوری کاربر", icon: Lightbulb, active: "border-rose-300 bg-rose-50 text-rose-700" },
];

const STEPS = [
  { label: "اطلاعات پایه", description: "عنوان، متن کارت و توضیح کامل", icon: ClipboardList },
  { label: "جزئیات و رسانه", description: "مخاطب، فوریت، تصویر و تگ‌ها", icon: ImageIcon },
  { label: "بررسی و انتشار", description: "مرور نهایی قبل از ارسال", icon: CheckCircle2 },
] as const;

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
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
  options,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder: string;
}) {
  return (
    <div className="relative">
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 text-right text-sm font-bold text-slate-800 outline-none transition hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
      >
        <option value="">{placeholder}</option>
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
    </div>
  );
}

function SectionCard({ title, description, icon, children }: { title: string; description?: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[1.6rem] border border-slate-200 bg-white p-4 shadow-[0_16px_48px_rgba(15,23,42,0.05)] sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        {icon ? <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 ring-1 ring-violet-100">{icon}</span> : null}
        <div>
          <h2 className="text-base font-black text-slate-950 sm:text-lg">{title}</h2>
          {description ? <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p> : null}
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function StepBar({ step, onStepClick, canNavigateTo }: { step: number; onStepClick: (step: number) => void; canNavigateTo: (step: number) => boolean }) {
  return (
    <nav aria-label="مراحل ثبت نیاز" dir="rtl">
      <ol className="grid gap-3 sm:grid-cols-3">
        {STEPS.map((item, index) => {
          const active = index === step;
          const available = canNavigateTo(index);
          const done = index < step;
          const Icon = item.icon;
          return (
            <li key={item.label}>
              <button
                type="button"
                onClick={() => available && onStepClick(index)}
                disabled={!available}
                className={cn(
                  "group flex h-full w-full items-center gap-3 rounded-3xl border p-3 text-right transition duration-300",
                  active ? "border-violet-200 bg-violet-50 shadow-[0_16px_36px_rgba(124,58,237,0.10)]" : "border-slate-200 bg-white/80 hover:border-violet-100 hover:bg-white",
                  !available ? "cursor-not-allowed opacity-45" : "",
                )}
              >
                <span className={cn("grid h-12 w-12 shrink-0 place-items-center rounded-2xl border transition", active ? "border-violet-500 bg-violet-600 text-white" : done ? "border-violet-200 bg-violet-50 text-violet-700" : "border-slate-200 bg-white text-slate-400 group-hover:text-violet-600")}>
                  {done && !active ? <Check className="h-5 w-5" strokeWidth={3} /> : <Icon className="h-5 w-5" />}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-sm font-black", active ? "text-violet-700" : "text-slate-700")}>{item.label}</span>
                  <span className="mt-1 block text-[11px] font-bold leading-5 text-slate-400">{item.description}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function TagEditor({ tags, value, onValue, onAdd, onRemove }: { tags: string[]; value: string; onValue: (value: string) => void; onAdd: () => void; onRemove: (tag: string) => void }) {
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <TextInput
          value={value}
          onChange={onValue}
          placeholder="برچسب بنویس و Enter بزن…"
          icon={<Tag className="h-4 w-4" />}
        />
        <button type="button" onClick={onAdd} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-700 text-white transition hover:bg-violet-800">
          <Tag className="h-4 w-4" />
        </button>
      </div>
      {tags.length ? (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700 ring-1 ring-violet-100">
              {tag}
              <button type="button" onClick={() => onRemove(tag)} className="text-violet-400 transition hover:text-rose-500">
                <X className="h-3.5 w-3.5" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <FieldHint>حداکثر ۶ برچسب؛ برای جستجو و اتصال به محصول‌های مرتبط استفاده می‌شود.</FieldHint>
    </div>
  );
}


type NeedStructuredRow = Record<string, string | boolean | undefined>;
type NeedStructuredField = {
  key: string;
  label: string;
  placeholder?: string;
  type?: "input" | "textarea" | "select";
  options?: { value: string; label: string }[];
};

function parseNeedStructuredRows(value: string, fields: NeedStructuredField[]) {
  return value
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split("|").map((part) => part.trim());
      const row: NeedStructuredRow = {};
      fields.forEach((field, index) => {
        const raw = parts[index] ?? "";
        row[field.key] = field.type === "select" ? ["true", "1", "done", "yes", "انجام شده", "انجام‌شده", "تکمیل شده", "تکمیل‌شده"].includes(raw.toLowerCase()) : raw;
      });
      return row;
    });
}

function stringifyNeedStructuredRows(rows: NeedStructuredRow[], fields: NeedStructuredField[]) {
  return rows
    .map((row) => {
      const parts = fields.map((field) => {
        const value = row[field.key];
        if (typeof value === "boolean") return value ? "true" : "false";
        return String(value ?? "").trim();
      });
      while (parts.length > 0 && !parts[parts.length - 1]) parts.pop();
      return parts.join(" | ");
    })
    .filter(Boolean)
    .join("\n");
}

function NeedStructuredRowsEditor({
  title,
  hint,
  value,
  onChange,
  fields,
  emptyRow,
  addLabel,
}: {
  title: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  fields: NeedStructuredField[];
  emptyRow: NeedStructuredRow;
  addLabel: string;
}) {
  const [rows, setRows] = useState<NeedStructuredRow[]>(() => parseNeedStructuredRows(value, fields));

  useEffect(() => {
    setRows(parseNeedStructuredRows(value, fields));
    // fields are static for each editor instance; sync only from saved form value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  function commit(nextRows: NeedStructuredRow[]) {
    setRows(nextRows);
    onChange(stringifyNeedStructuredRows(nextRows, fields));
  }

  function updateRow(index: number, patch: NeedStructuredRow) {
    commit(rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    commit(rows.filter((_, rowIndex) => rowIndex !== index));
  }

  function moveRow(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= rows.length) return;
    const nextRows = [...rows];
    const [item] = nextRows.splice(index, 1);
    nextRows.splice(target, 0, item);
    commit(nextRows);
  }

  return (
    <div className="rounded-[1.35rem] border border-slate-200 bg-white p-3 shadow-sm shadow-slate-100/70">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <FieldLabel>{title}</FieldLabel>
          {hint ? <FieldHint>{hint}</FieldHint> : null}
        </div>
        <button type="button" onClick={() => setRows((current) => [...current, { ...emptyRow }])} className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-2xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800">
          <Plus className="h-4 w-4" /> {addLabel}
        </button>
      </div>
      {rows.length === 0 ? (
        <button type="button" onClick={() => setRows([{ ...emptyRow }])} className="w-full rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-5 text-center text-xs font-black text-slate-400 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700">
          هنوز موردی اضافه نشده؛ برای شروع کلیک کن.
        </button>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => (
            <div key={index} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black text-slate-500">مورد {(index + 1).toLocaleString("fa-IR")}</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button type="button" onClick={() => moveRow(index, -1)} disabled={index === 0} className="inline-flex h-8 items-center justify-center rounded-xl border border-slate-100 bg-white px-2.5 text-[10px] font-black text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">بالا</button>
                  <button type="button" onClick={() => moveRow(index, 1)} disabled={index === rows.length - 1} className="inline-flex h-8 items-center justify-center rounded-xl border border-slate-100 bg-white px-2.5 text-[10px] font-black text-slate-500 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40">پایین</button>
                  <button type="button" onClick={() => removeRow(index)} className="inline-flex h-8 items-center justify-center gap-1 rounded-xl border border-rose-100 bg-white px-2.5 text-[10px] font-black text-rose-500 transition hover:bg-rose-50">
                    <Trash2 className="h-3.5 w-3.5" /> حذف
                  </button>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {fields.map((field) => {
                  const fieldValue = typeof row[field.key] === "boolean" ? (row[field.key] ? "true" : "false") : String(row[field.key] ?? "");
                  if (field.type === "textarea") {
                    return <div key={field.key} className="md:col-span-2"><TextArea value={fieldValue} onChange={(next) => updateRow(index, { [field.key]: next })} placeholder={field.placeholder} rows={2} /></div>;
                  }
                  if (field.type === "select") {
                    return (
                      <div key={field.key}>
                        <FieldLabel>{field.label}</FieldLabel>
                        <select value={fieldValue || "false"} onChange={(event) => updateRow(index, { [field.key]: event.target.value === "true" })} className="h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100">
                          {(field.options ?? []).map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                        </select>
                      </div>
                    );
                  }
                  return (
                    <div key={field.key}>
                      <FieldLabel>{field.label}</FieldLabel>
                      <TextInput value={fieldValue} onChange={(next) => updateRow(index, { [field.key]: next })} placeholder={field.placeholder} dir={field.key === "slug" || field.key === "support" ? "ltr" : "rtl"} />
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ReviewItem({ label, value }: { label: string; value?: ReactNode }) {
  return (
    <div className="rounded-2xl bg-slate-50 px-4 py-3 ring-1 ring-slate-100">
      <p className="text-[11px] font-black text-slate-400">{label}</p>
      <p className="mt-1 text-sm font-black leading-7 text-slate-800">{value || "—"}</p>
    </div>
  );
}

export default function NeedSubmitForm({
  embedded = false,
  backHref = "/needs",
  successPrimaryHref = "/needs",
  successPrimaryLabel = "مشاهده نیازها",
  successSecondaryHref,
  successSecondaryLabel = "ثبت نیاز جدید",
}: NeedSubmitFormProps) {
  const [form, setForm] = useState<NeedForm>(INITIAL);
  const [tagInput, setTagInput] = useState("");
  const [step, setStep] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [error, setError] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function patch(patchValue: Partial<NeedForm>) {
    setForm((current) => ({ ...current, ...patchValue }));
  }

  function addTag() {
    const tag = tagInput.trim();
    if (!tag || form.tags.includes(tag) || form.tags.length >= 6) return;
    patch({ tags: [...form.tags, tag] });
    setTagInput("");
  }

  function canCompleteStep(target: number = step): boolean {
    if (target === 0) return Boolean(form.title.trim() && form.category && form.summary.trim().length >= 12 && form.description.trim().length >= 20);
    if (target === 1) return !uploadingCover;
    return canCompleteStep(0) && form.allowPublic !== undefined;
  }

  function canNavigateTo(target: number): boolean {
    if (target <= step) return true;
    if (target === 1) return canCompleteStep(0);
    if (target === 2) return canCompleteStep(0) && canCompleteStep(1);
    return false;
  }

  function changeStep(next: number) {
    if (next < 0 || next >= STEPS.length || !canNavigateTo(next)) return;
    setStep(next);
    window.setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function isValid(): boolean {
    return canCompleteStep(0) && canCompleteStep(1);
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
      const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
      const data = await res.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
      if (!res.ok) {
        setUploadError(data.message || "آپلود تصویر ناموفق بود.");
        return;
      }
      patch({ coverImageUrl: data.url ?? "", coverImageName: data.name ?? file.name });
    } catch {
      setUploadError("آپلود تصویر ناموفق بود.");
    } finally {
      setUploadingCover(false);
    }
  }

  async function handleSubmit() {
    if (!isValid()) {
      setError("عنوان، دسته‌بندی، متن کوتاه کارت و توضیح کامل نیاز را کامل کن.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          ...form,
          title: form.title.trim(),
          slug: form.slug.trim() || undefined,
          summary: form.summary.trim() || undefined,
          subtitle: form.summary.trim() || undefined,
          description: form.description.trim(),
          problemContext: form.problemContext.trim() || undefined,
          currentSolutions: form.currentSolutions.trim() || undefined,
          targetAudience: form.targetAudience.trim() || undefined,
          expectedPrice: form.expectedPrice.trim() || undefined,
          referenceUrl: form.referenceUrl.trim() || undefined,
          relatedProductSlugs: form.relatedProductSlugs.trim() || undefined,
          relatedProducts: form.relatedProducts.trim() || undefined,
          similarNeedSlugs: form.similarNeedSlugs.trim() || undefined,
          similarNeeds: form.similarNeeds.trim() || undefined,
          timelineSteps: form.timelineSteps.trim() || undefined,
          tags: form.tags.map((tag) => tag.trim()).filter(Boolean),
        }),
      });
      const data = await res.json().catch(() => ({})) as { message?: string };
      if (!res.ok) {
        setError(data.message || "ثبت نیاز ناموفق بود.");
        return;
      }
      showDashboardToast({ type: "success", title: "نیاز ثبت شد", description: "نیازت برای بررسی و انتشار ثبت شد." });
      setSubmitted(true);
    } catch {
      setError("ثبت نیاز ناموفق بود. اتصال اینترنت را بررسی کن.");
    } finally {
      setLoading(false);
    }
  }

  if (submitted) {
    return (
      <div className={embedded ? "w-full pt-10 sm:pt-16" : "min-h-screen bg-slate-50 px-4 py-20 sm:py-24"}>
        <div className="mx-auto max-w-md rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-[0_24px_80px_rgba(15,23,42,0.08)]" dir="rtl">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600">
            <Check className="h-10 w-10" />
          </span>
          <h1 className="mt-5 text-2xl font-black text-slate-950">نیاز با موفقیت ثبت شد</h1>
          <p className="mt-3 text-sm font-bold leading-7 text-slate-500">نیاز برای بررسی ارسال شد و بعد از تأیید، در بخش نیازها دیده می‌شود.</p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            <Link href={successPrimaryHref} className="inline-flex h-12 items-center justify-center rounded-2xl bg-violet-700 text-sm font-black text-white transition hover:bg-violet-800">
              {successPrimaryLabel}
            </Link>
            {successSecondaryHref ? (
              <Link href={successSecondaryHref} className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50">
                {successSecondaryLabel}
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSubmitted(false);
                  setStep(0);
                  setForm(INITIAL);
                }}
                className="inline-flex h-12 items-center justify-center rounded-2xl border border-violet-200 bg-white text-sm font-black text-violet-700 transition hover:bg-violet-50"
              >
                {successSecondaryLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "w-full pt-4 sm:pt-5" : "min-h-screen bg-slate-50 px-4 pb-10 pt-14 sm:pt-16"}>
      <div ref={topRef} className="mx-auto mt-3 w-full max-w-6xl scroll-mt-24 sm:mt-4" dir="rtl">
        <div className="mb-8 rounded-[2rem] border border-slate-200 bg-white/90 px-4 py-6 text-center shadow-[0_24px_80px_rgba(15,23,42,0.06)] backdrop-blur sm:px-8 sm:py-8">
          <Link href={backHref} className="mb-4 inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-500 transition hover:border-violet-200 hover:text-violet-700">
            <ArrowRight className="h-4 w-4" />
            بازگشت
          </Link>
          <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">ثبت نیاز جدید</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-7 text-slate-500">نیاز را مثل یک brief محصولی کامل کن تا هم سازنده بفهمد چه باید بسازد، هم ادمین راحت‌تر بررسی کند.</p>
          <div className="mt-7">
            <StepBar step={step} onStepClick={changeStep} canNavigateTo={canNavigateTo} />
          </div>
        </div>

        <div className="rounded-[2rem] border border-slate-200 bg-white/80 p-3 shadow-[0_24px_80px_rgba(15,23,42,0.06)] sm:p-5">
          {step === 0 ? (
            <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
              <SectionCard title="توضیح نیاز" description="اطلاعات اصلی که روی کارت و صفحه نیاز نمایش داده می‌شود." icon={<ClipboardList className="h-5 w-5" />}>
                <div>
                  <FieldLabel required>عنوان نیاز</FieldLabel>
                  <TextInput value={form.title} onChange={(title) => patch({ title })} placeholder="مثلاً: اپ مدیریت سفارش برای فروشگاه اینستاگرامی" maxLength={120} />
                </div>
                <SlugField name={form.title} value={form.slug} onChange={(slug) => patch({ slug })} segment="needs" />
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel required>دسته‌بندی</FieldLabel>
                    <SelectInput value={form.category} onChange={(category) => patch({ category: category as NeedCategory })} options={CATEGORIES} placeholder="انتخاب دسته" />
                  </div>
                  <div>
                    <FieldLabel required>وضعیت فعلی راه‌حل</FieldLabel>
                    <SelectInput value={form.solutionStatus} onChange={(solutionStatus) => patch({ solutionStatus: solutionStatus as SolutionStatus })} options={SOLUTION_STATUSES} placeholder="انتخاب وضعیت" />
                    <FieldHint>همین وضعیت به‌عنوان تگ روی کارت و صفحه نیاز نمایش داده می‌شود.</FieldHint>
                  </div>
                </div>
                <div>
                  <FieldLabel required>متن کوتاه زیر عنوان کارت</FieldLabel>
                  <TextInput value={form.summary} onChange={(summary) => patch({ summary })} placeholder="مثلاً: ساخت قرارداد ساده، پیگیری پرداخت‌ها و یادآوری تعهدات پروژه‌ها." maxLength={96} />
                  <FieldHint>{`${form.summary.trim().length.toLocaleString("fa-IR")} / ۹۶ کاراکتر؛ این متن دقیقاً زیر عنوان کارت نیاز نمایش داده می‌شود.`}</FieldHint>
                </div>
                <div>
                  <FieldLabel required>توضیح کامل نیاز</FieldLabel>
                  <TextArea value={form.description} onChange={(description) => patch({ description })} placeholder="چه چیزی لازم داری؟ الان چه مشکلی داری؟ چه خروجی‌ای از محصول انتظار داری؟" rows={6} maxLength={1500} />
                  <FieldHint>حداقل ۲۰ کاراکتر؛ این متن فقط در صفحه جزئیات نیاز نمایش داده می‌شود.</FieldHint>
                </div>
              </SectionCard>

              <SectionCard title="راهنمای تکمیل" description="فرم جدید شبیه ثبت محصول مرحله‌ای شده تا اطلاعات ناقص کمتر ثبت شود." icon={<FileText className="h-5 w-5" />}>
                <div className="space-y-3">
                  {["عنوان باید خروجی موردنیاز را واضح بگوید.", "در توضیح، مشکل فعلی و راه‌حل ایده‌آل را جدا کن.", "اگر نمونه مشابه داری، در مرحله بعد لینک بده."].map((item) => (
                    <div key={item} className="flex items-start gap-2 rounded-2xl bg-slate-50 p-3 text-xs font-bold leading-6 text-slate-500 ring-1 ring-slate-100">
                      <Check className="mt-1 h-4 w-4 shrink-0 text-emerald-500" />
                      {item}
                    </div>
                  ))}
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
              <SectionCard title="رسانه و فوریت" description="تصویر، فوریت و برچسب‌ها کمک می‌کنند نیاز بهتر کشف شود." icon={<ImageIcon className="h-5 w-5" />}>
                <div>
                  <FieldLabel>تصویر واقعی نیاز / ایده</FieldLabel>
                  <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50 p-3">
                    {form.coverImageUrl ? (
                      <div className="mb-3 overflow-hidden rounded-2xl bg-white ring-1 ring-slate-100">
                        <img src={form.coverImageUrl} alt="تصویر نیاز" className="h-48 w-full object-cover" />
                      </div>
                    ) : (
                      <div className="mb-3 grid h-36 place-items-center rounded-2xl bg-white text-center text-xs font-bold leading-6 text-slate-400 ring-1 ring-slate-100">
                        تصویر اختیاری است؛ بدون تصویر هم کارت ساده نمایش داده می‌شود.
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black text-white transition", uploadingCover ? "bg-slate-400" : "bg-violet-700 hover:bg-violet-800")}>
                        {uploadingCover ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                        {uploadingCover ? "در حال آپلود…" : form.coverImageUrl ? "تغییر تصویر" : "بارگذاری تصویر"}
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploadingCover} onChange={(event) => { void uploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} />
                      </label>
                      {form.coverImageUrl ? (
                        <button type="button" onClick={() => patch({ coverImageUrl: "", coverImageName: "" })} className="inline-flex items-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 py-2.5 text-xs font-black text-rose-600 transition hover:bg-rose-50">
                          <X className="h-4 w-4" /> حذف تصویر
                        </button>
                      ) : null}
                    </div>
                    {form.coverImageName ? <p className="mt-2 text-xs font-bold text-slate-500">{form.coverImageName}</p> : null}
                    {uploadError ? <p className="mt-2 text-xs font-bold text-rose-500">{uploadError}</p> : null}
                  </div>
                </div>

                <div>
                  <FieldLabel>میزان فوریت</FieldLabel>
                  <div className="grid grid-cols-2 gap-2">
                    {URGENCY_OPTIONS.map(({ value, label, hint, icon: Icon, active }) => {
                      const selected = form.urgency === value;
                      return (
                        <button key={value} type="button" onClick={() => patch({ urgency: value })} className={cn("rounded-2xl border p-3 text-right transition", selected ? active : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:bg-violet-50/50")}>
                          <Icon className="mb-2 h-5 w-5" />
                          <p className="text-sm font-black">{label}</p>
                          <p className="mt-1 text-[11px] font-bold opacity-75">{hint}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </SectionCard>

              <SectionCard title="جزئیات بیشتر" description="این بخش اختیاری است، ولی کیفیت نیاز را خیلی بهتر می‌کند." icon={<ListChecks className="h-5 w-5" />}>
                <div>
                  <FieldLabel>زمینه و بستر مشکل</FieldLabel>
                  <TextArea value={form.problemContext} onChange={(problemContext) => patch({ problemContext })} placeholder="کجا و چه زمانی با این مشکل روبه‌رو می‌شوی؟" rows={3} maxLength={600} />
                </div>

                <div>
                  <FieldLabel>راه‌حل‌های فعلی کاربران</FieldLabel>
                  <TextArea value={form.currentSolutions} onChange={(currentSolutions) => patch({ currentSolutions })} placeholder={"هر خط: عنوان راه‌حل | توضیح کوتاه | برچسب اختیاری\nمثلاً: اکسل | پیگیری دستی پرداخت‌ها و تعهدات | دستی"} rows={3} maxLength={700} />
                  <FieldHint>این موارد در بخش «راه‌حل‌های فعلی کاربران» صفحه جزئیات نمایش داده می‌شوند.</FieldHint>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel>برای چه کسانی مفیده؟</FieldLabel>
                    <TextInput value={form.targetAudience} onChange={(targetAudience) => patch({ targetAudience })} placeholder="مثلاً: فروشگاه‌های کوچک، دانشجوها…" maxLength={200} />
                  </div>
                  <div>
                    <FieldLabel>قیمت موردانتظار</FieldLabel>
                    <TextInput value={form.expectedPrice} onChange={(expectedPrice) => patch({ expectedPrice: expectedPrice.replace(/[^0-9]/g, "") })} placeholder="مثلاً ۲۰۰۰۰۰" dir="ltr" />
                  </div>
                </div>
                <div>
                  <FieldLabel>لینک مرجع یا نمونه مشابه</FieldLabel>
                  <TextInput value={form.referenceUrl} onChange={(referenceUrl) => patch({ referenceUrl })} placeholder="https://example.com" type="url" dir="ltr" icon={<Link2 className="h-4 w-4" />} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <FieldLabel>محصولات مرتبط</FieldLabel>
                    <TextArea value={form.relatedProducts} onChange={(relatedProducts) => patch({ relatedProducts })} placeholder={"هر خط: slug | عنوان اختیاری | توضیح کوتاه\nمثلاً: taskino | تسکینو | مدیریت کارهای تیمی"} rows={3} />
                    <FieldHint>اگر فقط slug داری، همان را در خط جدا وارد کن.</FieldHint>
                  </div>
                  <div>
                    <FieldLabel>نیازهای مشابه</FieldLabel>
                    <TextArea value={form.similarNeeds} onChange={(similarNeeds) => patch({ similarNeeds })} placeholder={"هر خط: slug | عنوان اختیاری | تعداد حمایت اختیاری\nمثلاً: online-factor | فاکتور آنلاین | 24"} rows={3} />
                    <FieldHint>این موارد در بخش «نیازهای مشابه» صفحه جزئیات نمایش داده می‌شوند.</FieldHint>
                  </div>
                </div>
                <NeedStructuredRowsEditor
                  title="مسیر یک نیاز تا محصول"
                  hint="مسیر با مرحله‌های پیش‌فرض رواج شروع می‌شود؛ می‌توانی مرحله‌ها را کم، زیاد، ویرایش یا جابه‌جا کنی."
                  value={form.timelineSteps}
                  onChange={(timelineSteps) => patch({ timelineSteps })}
                  fields={[
                    { key: "title", label: "عنوان مرحله", placeholder: "مثلاً طراحی نمونه اولیه" },
                    { key: "date", label: "زمان یا وضعیت", placeholder: "مثلاً هفته آینده / انجام شده" },
                    { key: "done", label: "وضعیت مرحله", type: "select", options: [{ value: "false", label: "در انتظار" }, { value: "true", label: "انجام شده" }] },
                  ]}
                  emptyRow={{ title: "", date: "", done: false }}
                  addLabel="افزودن مرحله مسیر"
                />
                <div>
                  <FieldLabel>برچسب‌ها</FieldLabel>
                  <TagEditor tags={form.tags} value={tagInput} onValue={setTagInput} onAdd={addTag} onRemove={(tag) => patch({ tags: form.tags.filter((item) => item !== tag) })} />
                </div>
              </SectionCard>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
              <SectionCard title="خلاصه نیاز" description="قبل از ارسال، اطلاعات اصلی را یک بار چک کن." icon={<Eye className="h-5 w-5" />}>
                <div className="grid gap-3 sm:grid-cols-2">
                  <ReviewItem label="عنوان" value={form.title} />
                  <ReviewItem label="دسته" value={form.category} />
                  <ReviewItem label="وضعیت راه‌حل" value={form.solutionStatus} />
                  <ReviewItem label="فوریت" value={form.urgency} />
                  <ReviewItem label="متن کارت" value={form.summary} />
                  <ReviewItem label="مخاطب" value={form.targetAudience} />
                  <ReviewItem label="قیمت موردانتظار" value={form.expectedPrice ? `${Number(form.expectedPrice).toLocaleString("fa-IR")} تومان` : "—"} />
                  <ReviewItem label="محصولات مرتبط" value={form.relatedProducts || form.relatedProductSlugs || "—"} />
                  <ReviewItem label="نیازهای مشابه" value={form.similarNeeds || form.similarNeedSlugs || "—"} />
                </div>
                <ReviewItem label="توضیح کامل" value={form.description} />
              </SectionCard>

              <SectionCard title="تنظیمات انتشار" description="بعد از ارسال، نیاز برای بررسی ادمین ثبت می‌شود." icon={<CheckCircle2 className="h-5 w-5" />}>
                <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-violet-200 hover:bg-violet-50/40">
                  <input type="checkbox" checked={form.allowPublic} onChange={(event) => patch({ allowPublic: event.target.checked })} className="mt-1 h-4 w-4 accent-violet-700" />
                  <span>
                    <span className="block text-sm font-black text-slate-900">نیاز به صورت عمومی منتشر شود</span>
                    <span className="mt-1 block text-xs font-bold leading-6 text-slate-500">بعد از تأیید، کاربران و سازندگان می‌توانند آن را ببینند، حمایت کنند و درباره‌اش گفت‌وگو کنند.</span>
                  </span>
                </label>
                {!isValid() ? <p className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-black leading-6 text-rose-600 ring-1 ring-rose-100">عنوان، دسته‌بندی و توضیح حداقل ۲۰ کاراکتری لازم است.</p> : null}
              </SectionCard>
            </div>
          ) : null}

          {error ? <div className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black text-rose-600">{error}</div> : null}

          <div className="mt-6 flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0 || loading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 transition hover:border-violet-200 hover:text-violet-700 disabled:cursor-not-allowed disabled:opacity-40">
              <ArrowRight className="h-4 w-4" /> قبلی
            </button>
            {step < STEPS.length - 1 ? (
              <button type="button" onClick={() => changeStep(step + 1)} disabled={!canCompleteStep(step) || loading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
                ادامه <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <button type="button" onClick={handleSubmit} disabled={!isValid() || loading || uploadingCover} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 text-sm font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:bg-violet-800 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {loading ? "در حال ارسال…" : "ارسال برای بررسی"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
