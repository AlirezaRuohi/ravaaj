"use client";

import Link from "next/link";
import { useMemo, useRef, useState, type FormEvent, type KeyboardEvent, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  CircleDollarSign,
  Eye,
  FileText,
  Image as ImageIcon,
  Lightbulb,
  Link2,
  Loader2,
  Plus,
  Search,
  Send,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";

interface NeedSubmitFormProps {
  embedded?: boolean;
  onSuccess?: () => void;
}

type Urgency = "low" | "medium" | "high";

type NeedForm = {
  title: string;
  slug: string;
  summary: string;
  description: string;
  category: string;
  solutionStatus: string;
  targetAudience: string;
  currentSolution: string;
  urgency: Urgency;
  expectedPrice: string;
  tags: string[];
  referenceUrl: string;
  coverImageUrl: string;
  coverImageName: string;
  allowPublic: boolean;
};

const INITIAL_FORM: NeedForm = {
  title: "",
  slug: "",
  summary: "",
  description: "",
  category: "",
  solutionStatus: "حل‌نشده",
  targetAudience: "",
  currentSolution: "",
  urgency: "medium",
  expectedPrice: "",
  tags: [],
  referenceUrl: "",
  coverImageUrl: "",
  coverImageName: "",
  allowPublic: true,
};

const CATEGORIES = ["کسب‌وکار", "فناوری", "آموزش", "سلامت", "مالی", "سبک زندگی", "خدمات", "سایر"];
const SOLUTION_STATUSES = ["حل‌نشده", "راه‌حل موقت دارد", "محصول مرتبط دارد", "در حال ساخت"];
const SUGGESTED_TAGS = ["نیاز جدید", "نیاز فوری", "نیاز پرتکرار", "آماده ساخت", "حل‌نشده", "بازار واضح", "مناسب سازنده‌ها"];

const STEPS: { label: string; description: string; icon: LucideIcon }[] = [
  { label: "معرفی نیاز", description: "عنوان، خلاصه و تصویر", icon: Lightbulb },
  { label: "شرح مسئله", description: "مخاطب و وضعیت فعلی", icon: Target },
  { label: "مرور و ثبت", description: "برچسب‌ها و پیش‌نمایش", icon: CheckCircle2 },
];

const URGENCY_OPTIONS: { value: Urgency; label: string; description: string; active: string; icon: LucideIcon }[] = [
  { value: "low", label: "عادی", description: "برای آینده مفید است", active: "border-emerald-300 bg-emerald-50 text-emerald-700", icon: Check },
  { value: "medium", label: "مهم", description: "الان مسئله‌ساز است", active: "border-amber-300 bg-amber-50 text-amber-700", icon: AlertCircle },
  { value: "high", label: "فوری", description: "نیاز به راه‌حل سریع دارد", active: "border-rose-300 bg-rose-50 text-rose-700", icon: Sparkles },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="mb-2 block text-xs font-black text-slate-700 sm:text-sm">
      {children}{required ? <span className="mr-1 text-rose-500">*</span> : null}
    </label>
  );
}

function FieldHint({ children }: { children: ReactNode }) {
  return <p className="mt-1.5 text-[11px] font-bold leading-5 text-slate-400">{children}</p>;
}

function FormSection({ title, description, icon, children }: { title: string; description: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[1.75rem] border border-slate-200/80 bg-white p-4 shadow-[0_18px_55px_rgba(15,23,42,0.05)] sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sky-50 text-sky-700 ring-1 ring-sky-100">{icon}</span>
        <div>
          <h2 className="text-base font-black text-slate-950 sm:text-lg">{title}</h2>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p>
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function TextInput({ value, onChange, placeholder, maxLength, dir = "rtl", type = "text" }: { value: string; onChange: (value: string) => void; placeholder?: string; maxLength?: number; dir?: "rtl" | "ltr"; type?: string }) {
  return (
    <input
      type={type}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      placeholder={placeholder}
      maxLength={maxLength}
      dir={dir}
      className={cn("h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-sky-200 focus:border-sky-400 focus:ring-4 focus:ring-sky-100", dir === "ltr" ? "text-left" : "text-right")}
    />
  );
}

function TextArea({ value, onChange, placeholder, rows = 5, maxLength }: { value: string; onChange: (value: string) => void; placeholder?: string; rows?: number; maxLength?: number }) {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-bold leading-7 text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-sky-200 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
      />
      {maxLength ? <span className="absolute bottom-3 left-4 rounded-full bg-white/90 px-2 py-0.5 text-[10px] font-black text-slate-400">{value.length.toLocaleString("fa-IR")} / {maxLength.toLocaleString("fa-IR")}</span> : null}
    </div>
  );
}

function StepNavigation({ step, onChange, canOpen }: { step: number; onChange: (step: number) => void; canOpen: (step: number) => boolean }) {
  return (
    <ol className="grid gap-2 md:grid-cols-3" aria-label="مراحل ثبت نیاز">
      {STEPS.map((item, index) => {
        const active = step === index;
        const done = step > index;
        const enabled = canOpen(index);
        const Icon = item.icon;
        return (
          <li key={item.label}>
            <button
              type="button"
              disabled={!enabled}
              onClick={() => enabled && onChange(index)}
              className={cn(
                "flex h-full w-full items-center gap-3 rounded-2xl border p-3 text-right transition",
                active ? "border-sky-200 bg-sky-50 shadow-[0_12px_28px_rgba(14,165,233,0.10)]" : "border-slate-200 bg-white/80 hover:border-sky-100 hover:bg-white",
                !enabled && "cursor-not-allowed opacity-45",
              )}
            >
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl border", active ? "border-sky-600 bg-sky-600 text-white" : done ? "border-emerald-200 bg-emerald-50 text-emerald-600" : "border-slate-200 bg-white text-slate-400")}>
                {done ? <Check className="h-4 w-4" strokeWidth={3} /> : <Icon className="h-4 w-4" />}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-xs font-black sm:text-sm", active ? "text-sky-800" : "text-slate-700")}>{item.label}</span>
                <span className="mt-0.5 block text-[10px] font-bold text-slate-400">{item.description}</span>
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function NeedPreview({ form, compact = false }: { form: NeedForm; compact?: boolean }) {
  const urgency = URGENCY_OPTIONS.find((item) => item.value === form.urgency)?.label ?? "مهم";
  return (
    <div className={cn("overflow-hidden rounded-[1.75rem] border border-sky-100 bg-white shadow-[0_20px_60px_rgba(14,165,233,0.10)]", compact && "rounded-3xl")}>
      <div className={cn("relative overflow-hidden bg-gradient-to-br from-sky-100 via-cyan-50 to-white", compact ? "h-28" : "h-40")}>
        {form.coverImageUrl ? <img src={form.coverImageUrl} alt="پیش‌نمایش نیاز" className="h-full w-full object-cover" /> : (
          <div className="grid h-full place-items-center bg-[radial-gradient(#bae6fd_0.8px,transparent_1px)] bg-[length:5px_5px] text-sky-300"><Lightbulb className={compact ? "h-8 w-8" : "h-11 w-11"} /></div>
        )}
        <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-slate-950/45 to-transparent" />
        <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-black text-sky-700 shadow-sm">{form.solutionStatus}</span>
        <span className="absolute bottom-3 left-3 rounded-full bg-slate-950/55 px-2.5 py-1 text-[10px] font-black text-white backdrop-blur">فوریت: {urgency}</span>
      </div>
      <div className={compact ? "p-4" : "p-5"}>
        <div className="flex flex-wrap items-center gap-2 text-[10px] font-black text-slate-400">
          <span>{form.category || "دسته‌بندی"}</span><span>•</span><span>{form.targetAudience || "مخاطب هدف"}</span>
        </div>
        <h3 className="mt-2 text-base font-black leading-7 text-slate-950">{form.title.trim() || "عنوان نیاز اینجا دیده می‌شود"}</h3>
        <p className="mt-2 line-clamp-3 text-xs font-bold leading-6 text-slate-500">{form.summary.trim() || form.description.trim() || "یک خلاصه روشن بنویس تا کاربران و سازنده‌ها سریع متوجه مسئله شوند."}</p>
        {form.tags.length ? <div className="mt-3 flex flex-wrap gap-1.5">{form.tags.slice(0, 3).map((tag) => <span key={tag} className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-violet-700 ring-1 ring-violet-100">{tag}</span>)}</div> : null}
        <div className="mt-4 grid grid-cols-2 gap-2">
          <span className="rounded-2xl bg-sky-50 py-2 text-center text-[11px] font-black text-sky-700">حمایت کاربران</span>
          <span className="rounded-2xl bg-emerald-50 py-2 text-center text-[11px] font-black text-emerald-700">آمادگی تست</span>
        </div>
      </div>
    </div>
  );
}

export default function NeedSubmitForm({ embedded = false, onSuccess }: NeedSubmitFormProps) {
  const [form, setForm] = useState<NeedForm>(INITIAL_FORM);
  const [step, setStep] = useState(0);
  const [tagInput, setTagInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submittedSlug, setSubmittedSlug] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const topRef = useRef<HTMLDivElement>(null);

  const completeness = useMemo(() => {
    const checks = [form.title.trim(), form.summary.trim(), form.description.trim().length >= 30, form.category.trim(), form.targetAudience.trim(), form.currentSolution.trim(), form.tags.length];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [form]);

  function patch(value: Partial<NeedForm>) {
    setForm((current) => ({ ...current, ...value }));
    if (errorMessage) setErrorMessage("");
  }

  function canComplete(target: number): boolean {
    if (target === 0) return Boolean(form.title.trim() && form.summary.trim() && form.category.trim());
    if (target === 1) return Boolean(form.description.trim().length >= 30 && form.targetAudience.trim() && form.currentSolution.trim());
    return canComplete(0) && canComplete(1);
  }

  function canOpen(target: number) {
    if (target <= step) return true;
    if (target === 1) return canComplete(0);
    return canComplete(0) && canComplete(1);
  }

  function changeStep(next: number) {
    if (next < 0 || next >= STEPS.length || !canOpen(next)) return;
    setStep(next);
    window.setTimeout(() => topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 30);
  }

  function addTag(value: string) {
    const tag = value.trim().replace(/^#/, "");
    if (!tag || form.tags.includes(tag) || form.tags.length >= 6) return;
    patch({ tags: [...form.tags, tag] });
    setTagInput("");
  }

  function handleTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag(tagInput);
    }
  }

  async function uploadCover(file?: File | null) {
    if (!file) return;
    setIsUploading(true);
    setErrorMessage("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("kind", "image");
      body.append("usage", "cover");
      const response = await fetch("/api/upload", { method: "POST", body, credentials: "include" });
      const data = await response.json().catch(() => ({})) as { url?: string; name?: string; message?: string };
      if (!response.ok || !data.url) throw new Error(data.message || "آپلود تصویر ناموفق بود.");
      patch({ coverImageUrl: data.url, coverImageName: data.name || file.name });
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "آپلود تصویر ناموفق بود.");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!canComplete(2)) {
      setErrorMessage("اطلاعات ضروری نیاز را کامل کن.");
      return;
    }
    setIsSubmitting(true);
    setErrorMessage("");
    try {
      const response = await fetch("/api/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: form.title.trim(),
          slug: form.slug.trim() || undefined,
          summary: form.summary.trim(),
          description: form.description.trim(),
          category: form.category.trim(),
          solutionStatus: form.solutionStatus,
          targetAudience: form.targetAudience.trim(),
          currentSolution: form.currentSolution.trim(),
          urgency: form.urgency,
          expectedPrice: Number(form.expectedPrice) || undefined,
          tags: form.tags,
          referenceUrl: form.referenceUrl.trim() || undefined,
          coverImageUrl: form.coverImageUrl.trim() || undefined,
          coverImageName: form.coverImageName.trim() || undefined,
          allowPublic: form.allowPublic,
        }),
      });
      const data = await response.json().catch(() => ({})) as { slug?: string; message?: string };
      if (!response.ok) throw new Error(data.message || "ثبت نیاز ناموفق بود.");
      setSubmittedSlug(data.slug || "");
      showDashboardToast({ type: "success", title: "نیاز ثبت شد", description: "نیاز برای بررسی اولیه ارسال شد." });
      onSuccess?.();
    } catch (error) {
      const message = error instanceof Error ? error.message : "ثبت نیاز ناموفق بود. دوباره تلاش کن.";
      setErrorMessage(message);
      showDashboardToast({ type: "error", title: "ثبت نیاز انجام نشد", description: message });
    } finally {
      setIsSubmitting(false);
    }
  }

  function resetForm() {
    setForm(INITIAL_FORM);
    setSubmittedSlug("");
    setStep(0);
    setTagInput("");
    setErrorMessage("");
  }

  if (submittedSlug) {
    return (
      <div className={embedded ? "w-full py-8 sm:py-14" : "min-h-screen bg-slate-50 px-4 py-20"} dir="rtl">
        <div className="mx-auto max-w-xl overflow-hidden rounded-[2.25rem] border border-emerald-200 bg-white text-center shadow-[0_28px_90px_rgba(16,185,129,0.12)]">
          <div className="bg-gradient-to-b from-emerald-50 to-white px-6 pb-6 pt-10 sm:px-10">
            <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-emerald-100 text-emerald-600 ring-8 ring-emerald-50"><Check className="h-10 w-10" strokeWidth={3} /></span>
            <h2 className="mt-6 text-2xl font-black text-slate-950">نیاز برای بررسی ارسال شد</h2>
            <p className="mx-auto mt-3 max-w-md text-sm font-bold leading-7 text-slate-500">اطلاعات ثبت شده و پس از تأیید تیم رواج در بانک نیازها نمایش داده می‌شود. وضعیت بررسی را از داشبورد دنبال کن.</p>
          </div>
          <div className="grid gap-3 border-t border-slate-100 p-5 sm:grid-cols-2 sm:p-7">
            <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ravaj:view-change", { detail: { view: "needs" } }))} className="inline-flex h-12 items-center justify-center rounded-2xl bg-sky-600 px-5 text-sm font-black text-white transition hover:bg-sky-700">مدیریت نیازهای من</button>
            <button type="button" onClick={resetForm} className="inline-flex h-12 items-center justify-center rounded-2xl border border-sky-200 bg-white px-5 text-sm font-black text-sky-700 transition hover:bg-sky-50">ثبت نیاز دیگر</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={embedded ? "w-full pt-4 sm:pt-5" : "min-h-screen bg-slate-50 px-4 pb-12 pt-16"} dir="rtl">
      <div ref={topRef} className="mx-auto w-full max-w-7xl scroll-mt-24">
        <header className="relative mb-6 overflow-hidden rounded-[2.25rem] border border-sky-100 bg-gradient-to-br from-sky-950 via-sky-900 to-cyan-800 px-5 py-7 text-white shadow-[0_26px_80px_rgba(3,105,161,0.18)] sm:px-8 sm:py-9">
          <div className="absolute -left-16 -top-20 h-52 w-52 rounded-full bg-cyan-300/15 blur-3xl" />
          <div className="absolute -bottom-24 right-1/3 h-48 w-48 rounded-full bg-violet-300/15 blur-3xl" />
          <div className="relative grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-[11px] font-black text-sky-100 backdrop-blur"><Sparkles className="h-3.5 w-3.5" /> تبدیل یک مسئله واقعی به فرصت ساخت</span>
              <h1 className="mt-4 text-2xl font-black tracking-tight sm:text-3xl">ثبت یک نیاز واقعی</h1>
              <p className="mt-3 max-w-2xl text-sm font-bold leading-7 text-sky-100/80">مسئله را طوری تعریف کن که کاربران مشابه آن را تأیید کنند و سازنده‌ها برای حلش تصویر روشنی داشته باشند.</p>
            </div>
            <div className="min-w-52 rounded-2xl border border-white/15 bg-white/10 p-3 backdrop-blur">
              <div className="flex items-center justify-between text-[11px] font-black"><span>کامل بودن اطلاعات</span><span>{completeness.toLocaleString("fa-IR")}٪</span></div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full rounded-full bg-gradient-to-l from-cyan-300 to-emerald-300 transition-all duration-500" style={{ width: `${completeness}%` }} /></div>
            </div>
          </div>
          <div className="relative mt-7"><StepNavigation step={step} onChange={changeStep} canOpen={canOpen} /></div>
        </header>

        <form onSubmit={handleSubmit}>
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
            <main>
              {step === 0 ? (
                <div className="grid gap-5 lg:grid-cols-2">
                  <FormSection title="هویت نیاز" description="اطلاعاتی که روی کارت و بالای صفحه جزئیات دیده می‌شود." icon={<Lightbulb className="h-5 w-5" />}>
                    <div><FieldLabel required>عنوان نیاز</FieldLabel><TextInput value={form.title} onChange={(title) => patch({ title })} placeholder="مثلاً ابزار ساده برای مدیریت سفارش‌های واتساپی" maxLength={120} /><FieldHint>به‌جای «من یک اپ می‌خواهم»، خود مسئله یا نتیجه مطلوب را بنویس.</FieldHint></div>
                    <SlugField name={form.title} value={form.slug} onChange={(slug) => patch({ slug })} segment="needs" />
                    <div><FieldLabel required>خلاصه کوتاه کارت</FieldLabel><TextArea value={form.summary} onChange={(summary) => patch({ summary })} placeholder="در یک یا دو جمله بگو این نیاز برای چه کسی و چه کاری است." rows={3} maxLength={180} /></div>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div><FieldLabel required>دسته‌بندی</FieldLabel><div className="relative"><select value={form.category} onChange={(event) => patch({ category: event.target.value })} className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-100"><option value="">انتخاب دسته</option>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select><ArrowLeft className="pointer-events-none absolute left-4 top-4 h-4 w-4 -rotate-90 text-slate-400" /></div></div>
                      <div><FieldLabel>وضعیت راه‌حل</FieldLabel><div className="relative"><select value={form.solutionStatus} onChange={(event) => patch({ solutionStatus: event.target.value })} className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none focus:border-sky-400 focus:ring-4 focus:ring-sky-100">{SOLUTION_STATUSES.map((item) => <option key={item}>{item}</option>)}</select><ArrowLeft className="pointer-events-none absolute left-4 top-4 h-4 w-4 -rotate-90 text-slate-400" /></div></div>
                    </div>
                  </FormSection>

                  <FormSection title="تصویر نیاز" description="یک تصویر مرتبط باعث می‌شود کارت نیاز قابل تشخیص‌تر باشد." icon={<ImageIcon className="h-5 w-5" />}>
                    <div className="overflow-hidden rounded-3xl border border-dashed border-sky-200 bg-sky-50/60 p-3">
                      {form.coverImageUrl ? <img src={form.coverImageUrl} alt="کاور نیاز" className="h-52 w-full rounded-2xl object-cover" /> : <div className="grid h-44 place-items-center rounded-2xl bg-white text-center text-xs font-bold leading-6 text-slate-400 ring-1 ring-sky-100"><span><ImageIcon className="mx-auto mb-2 h-9 w-9 text-sky-300" />نسبت پیشنهادی ۱۶:۹<br />PNG، JPG یا WEBP</span></div>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <label className={cn("inline-flex cursor-pointer items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black text-white transition", isUploading ? "bg-slate-400" : "bg-sky-600 hover:bg-sky-700")}>{isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{isUploading ? "در حال بارگذاری…" : form.coverImageUrl ? "تغییر تصویر" : "بارگذاری تصویر"}<input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={isUploading} onChange={(event) => { void uploadCover(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
                        {form.coverImageUrl ? <button type="button" onClick={() => patch({ coverImageUrl: "", coverImageName: "" })} className="inline-flex items-center gap-2 rounded-2xl border border-rose-100 bg-white px-4 py-2.5 text-xs font-black text-rose-600 hover:bg-rose-50"><Trash2 className="h-4 w-4" /> حذف</button> : null}
                      </div>
                    </div>
                    <div><FieldLabel>یا لینک مستقیم تصویر</FieldLabel><TextInput value={form.coverImageUrl} onChange={(coverImageUrl) => patch({ coverImageUrl })} placeholder="https://…" type="url" dir="ltr" /></div>
                  </FormSection>
                </div>
              ) : null}

              {step === 1 ? (
                <div className="grid gap-5 lg:grid-cols-[1.1fr_0.9fr]">
                  <FormSection title="داستان مسئله" description="این متن در صفحه جزئیات، مرجع اصلی کاربران و سازنده‌هاست." icon={<FileText className="h-5 w-5" />}>
                    <div><FieldLabel required>شرح کامل نیاز</FieldLabel><TextArea value={form.description} onChange={(description) => patch({ description })} placeholder="مسئله دقیقاً چه زمانی رخ می‌دهد، چه پیامدی دارد و یک راه‌حل خوب چه تغییری ایجاد می‌کند؟" rows={8} maxLength={1800} /><FieldHint>حداقل ۳۰ کاراکتر؛ مثال واقعی و زمینه استفاده ارزشمندتر از توضیح کلی است.</FieldHint></div>
                    <div><FieldLabel required>کاربران الان چه می‌کنند؟</FieldLabel><TextArea value={form.currentSolution} onChange={(currentSolution) => patch({ currentSolution })} placeholder="مثلاً با اکسل، پیام‌رسان یا چند ابزار پراکنده کار را پیش می‌برند." rows={4} maxLength={600} /></div>
                  </FormSection>

                  <FormSection title="شواهد نیاز" description="کمک می‌کند اهمیت و اندازه مسئله بهتر فهمیده شود." icon={<Users className="h-5 w-5" />}>
                    <div><FieldLabel required>مخاطب هدف</FieldLabel><TextInput value={form.targetAudience} onChange={(targetAudience) => patch({ targetAudience })} placeholder="مثلاً فروشگاه‌های خانگی اینستاگرام" maxLength={140} /></div>
                    <div><FieldLabel>میزان فوریت</FieldLabel><div className="grid gap-2">{URGENCY_OPTIONS.map((item) => { const Icon = item.icon; const active = form.urgency === item.value; return <button key={item.value} type="button" onClick={() => patch({ urgency: item.value })} className={cn("flex items-center gap-3 rounded-2xl border p-3 text-right transition", active ? item.active : "border-slate-200 bg-white text-slate-600 hover:border-sky-200 hover:bg-sky-50/40")}><span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", active ? "bg-white/70" : "bg-slate-50 text-slate-400")}><Icon className="h-4 w-4" /></span><span><span className="block text-xs font-black">{item.label}</span><span className="mt-0.5 block text-[10px] font-bold opacity-70">{item.description}</span></span></button>; })}</div></div>
                    <div><FieldLabel>قیمت قابل قبول برای راه‌حل</FieldLabel><div className="relative"><input inputMode="numeric" value={form.expectedPrice} onChange={(event) => patch({ expectedPrice: event.target.value.replace(/\D/g, "") })} placeholder="مثلاً ۳۰۰۰۰۰" className="h-12 w-full rounded-2xl border border-slate-200 bg-white py-3 pl-20 pr-4 text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100" /><span className="absolute left-4 top-4 text-xs font-black text-slate-400">تومان</span></div><FieldHint>اختیاری است و در آمار صفحه جزئیات نمایش داده می‌شود.</FieldHint></div>
                  </FormSection>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="grid gap-5 lg:grid-cols-[0.9fr_1.1fr]">
                  <FormSection title="پیدا شدن بهتر" description="برچسب‌ها و مرجع به اعتبار و جست‌وجوی نیاز کمک می‌کنند." icon={<Search className="h-5 w-5" />}>
                    <div><FieldLabel>برچسب‌ها (حداکثر ۶ مورد)</FieldLabel>{form.tags.length ? <div className="mb-3 flex flex-wrap gap-2">{form.tags.map((tag) => <span key={tag} className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700 ring-1 ring-violet-100">#{tag}<button type="button" onClick={() => patch({ tags: form.tags.filter((item) => item !== tag) })} className="rounded-full p-0.5 hover:bg-violet-100"><X className="h-3.5 w-3.5" /></button></span>)}</div> : null}<div className="flex gap-2"><input value={tagInput} onChange={(event) => setTagInput(event.target.value)} onKeyDown={handleTagKeyDown} placeholder="برچسب و Enter" className="h-12 min-w-0 flex-1 rounded-2xl border border-slate-200 bg-white px-4 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100" /><button type="button" onClick={() => addTag(tagInput)} disabled={!tagInput.trim() || form.tags.length >= 6} className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-600 text-white transition hover:bg-violet-700 disabled:bg-slate-300"><Plus className="h-5 w-5" /></button></div></div>
                    <div className="flex flex-wrap gap-2">{SUGGESTED_TAGS.filter((tag) => !form.tags.includes(tag)).map((tag) => <button key={tag} type="button" onClick={() => addTag(tag)} disabled={form.tags.length >= 6} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-[11px] font-black text-slate-500 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 disabled:opacity-40">+ {tag}</button>)}</div>
                    <div><FieldLabel>لینک مرجع یا نمونه مشابه</FieldLabel><div className="relative"><Link2 className="absolute right-4 top-4 h-4 w-4 text-slate-400" /><input type="url" dir="ltr" value={form.referenceUrl} onChange={(event) => patch({ referenceUrl: event.target.value })} placeholder="https://…" className="h-12 w-full rounded-2xl border border-slate-200 bg-white pl-4 pr-11 text-left text-sm font-bold text-slate-800 outline-none placeholder:text-slate-400 focus:border-sky-400 focus:ring-4 focus:ring-sky-100" /></div></div>
                    <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-sky-100 bg-sky-50/70 p-4"><input type="checkbox" checked={form.allowPublic} onChange={(event) => patch({ allowPublic: event.target.checked })} className="mt-1 h-4 w-4 accent-sky-600" /><span><span className="block text-sm font-black text-sky-900">نمایش عمومی پس از تأیید</span><span className="mt-1 block text-xs font-bold leading-6 text-sky-700/70">نیاز بعد از بررسی تیم رواج برای کاربران و سازنده‌ها قابل مشاهده باشد.</span></span></label>
                  </FormSection>

                  <FormSection title="مرور نهایی" description="همان چیزی را ببین که بعداً روی کارت نیاز دیده می‌شود." icon={<Eye className="h-5 w-5" />}>
                    <NeedPreview form={form} compact />
                    <div className="grid gap-2 sm:grid-cols-3"><div className="rounded-2xl bg-slate-50 p-3"><p className="text-[10px] font-black text-slate-400">فوریت</p><p className="mt-1 text-xs font-black text-slate-800">{URGENCY_OPTIONS.find((item) => item.value === form.urgency)?.label}</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-[10px] font-black text-slate-400">وضعیت</p><p className="mt-1 text-xs font-black text-slate-800">{form.solutionStatus}</p></div><div className="rounded-2xl bg-slate-50 p-3"><p className="text-[10px] font-black text-slate-400">قیمت انتظار</p><p className="mt-1 text-xs font-black text-slate-800">{form.expectedPrice ? `${Number(form.expectedPrice).toLocaleString("fa-IR")} تومان` : "ثبت نشده"}</p></div></div>
                  </FormSection>
                </div>
              ) : null}

              {errorMessage ? <div className="mt-5 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-black leading-6 text-rose-700"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{errorMessage}</div> : null}

              <div className="mt-5 flex flex-col-reverse gap-3 rounded-3xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <button type="button" onClick={() => changeStep(step - 1)} disabled={step === 0 || isSubmitting} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 transition hover:border-sky-200 hover:text-sky-700 disabled:cursor-not-allowed disabled:opacity-40"><ArrowRight className="h-4 w-4" /> مرحله قبل</button>
                {step < STEPS.length - 1 ? <button type="button" onClick={() => changeStep(step + 1)} disabled={!canComplete(step) || isUploading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-sky-600 px-6 text-sm font-black text-white shadow-lg shadow-sky-100 transition hover:-translate-y-0.5 hover:bg-sky-700 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none">ادامه <ArrowLeft className="h-4 w-4" /></button> : <button type="submit" disabled={!canComplete(2) || isSubmitting || isUploading} className="inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-sky-600 to-cyan-600 px-7 text-sm font-black text-white shadow-lg shadow-sky-100 transition hover:-translate-y-0.5 disabled:translate-y-0 disabled:cursor-not-allowed disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none">{isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{isSubmitting ? "در حال ثبت…" : "ارسال برای بررسی"}</button>}
              </div>
            </main>

            <aside className="hidden xl:sticky xl:top-24 xl:block">
              <div className="mb-3 flex items-center justify-between px-1"><span className="text-xs font-black text-slate-500">پیش‌نمایش زنده کارت</span><span className="inline-flex items-center gap-1 text-[10px] font-black text-sky-600"><Eye className="h-3.5 w-3.5" /> همگام با فرم</span></div>
              <NeedPreview form={form} />
              <div className="mt-3 rounded-3xl border border-slate-200 bg-white p-4"><p className="flex items-center gap-2 text-xs font-black text-slate-800"><CircleDollarSign className="h-4 w-4 text-emerald-500" /> بعد از انتشار چه می‌شود؟</p><ul className="mt-3 space-y-2 text-[11px] font-bold leading-5 text-slate-500"><li>• کاربران نیاز را حمایت و برای تست اعلام آمادگی می‌کنند.</li><li>• سازنده‌ها راه‌حل یا محصول مرتبط پیشنهاد می‌دهند.</li><li>• تو می‌توانی مسیر تبدیل نیاز به محصول را مدیریت کنی.</li></ul></div>
              {!embedded ? <Link href="/needs" className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-xs font-black text-slate-500 hover:border-sky-200 hover:text-sky-700"><ArrowRight className="h-4 w-4" /> بازگشت به نیازها</Link> : null}
            </aside>
          </div>
        </form>
      </div>
    </div>
  );
}
