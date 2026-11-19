"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import { RequiredFieldsTooltip } from "@/components/forms/RequiredFieldsTooltip";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Lightbulb,
  Link2,
  Send,
  Tag,
  X,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { CONTENT_CATEGORIES, type ContentCategory } from "@/lib/content-taxonomy";
import { validateNeedSubmission } from "@/lib/needs/submission-validation";

// ─── Types ─────────────────────────────────────────────────────────────────

type IdeaCategory = "" | ContentCategory;

type BuildStage = "ایده خام" | "در حال طراحی" | "نمونه اولیه" | "آماده لانچ";

interface IdeaForm {
  title: string;
  slug: string;
  category: IdeaCategory;
  problem: string;
  solution: string;
  targetAudience: string;
  stage: BuildStage;
  demoUrl: string;
  risks: string;
  timeline: string;
  proposedReward: string;
  tags: string[];
}

const INITIAL: IdeaForm = {
  title: "",
  slug: "",
  category: "",
  problem: "",
  solution: "",
  targetAudience: "",
  stage: "ایده خام",
  demoUrl: "",
  risks: "",
  timeline: "",
  proposedReward: "",
  tags: [],
};

const CATEGORIES: ContentCategory[] = [...CONTENT_CATEGORIES];

const STAGES: { value: BuildStage; color: string }[] = [
  { value: "ایده خام", color: "bg-orange-100 text-orange-700 border-orange-200" },
  { value: "در حال طراحی", color: "bg-sky-100 text-sky-700 border-sky-200" },
  { value: "نمونه اولیه", color: "bg-violet-100 text-violet-700 border-violet-200" },
  { value: "آماده لانچ", color: "bg-emerald-100 text-emerald-700 border-emerald-200" },
];

// ─── Shared UI ─────────────────────────────────────────────────────────────

function FieldLabel({ children, required }: { children: ReactNode; required?: boolean }) {
  return (
    <label className="block text-sm font-bold text-[#18133D] mb-1.5">
      {children}
      {required && <span className="text-rose-500 mr-1">*</span>}
    </label>
  );
}

function FieldHint({ children }: { children: ReactNode }) {
  return <p className="text-xs text-slate-400 mt-1">{children}</p>;
}

// ─── Reusable Form ─────────────────────────────────────────────────────────

/**
 * فرم ثبت ایده/پروتوتایپ — لایه‌ی اعتبارسنجی قبل از کمپین پولی (طبق سند MVP رواج).
 */
export default function IdeaSubmitForm({ embedded = false }: { embedded?: boolean }) {
  const [form, setForm] = useState<IdeaForm>(INITIAL);
  const [tagInput, setTagInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  function addTag() {
    const t = tagInput.trim();
    if (t && t.length <= 48 && !form.tags.includes(t) && form.tags.length < 6) {
      setForm((f) => ({ ...f, tags: [...f.tags, t] }));
      setTagInput("");
    }
  }

  function isValid() {
    return !!(form.title && form.category && form.problem.length >= 20 && form.solution.length >= 20);
  }

  function getMissingRequiredFields() {
    return [
      !form.title ? "عنوان ایده" : "",
      !form.category ? "دسته‌بندی ایده" : "",
      form.problem.length < 20 ? "مسئله‌ای که حل می‌کند (حداقل ۲۰ نویسه)" : "",
      form.solution.length < 20 ? "راه‌حل پیشنهادی (حداقل ۲۰ نویسه)" : "",
    ].filter(Boolean);
  }

  const missingFields = getMissingRequiredFields();

  async function handleSubmit() {
    if (!isValid()) return;
    const validationIssues = validateNeedSubmission({
      title: form.title,
      slug: form.slug,
      category: form.category,
      summary: form.problem.trim().replace(/\s+/g, " ").slice(0, 140),
      description: form.problem,
      problem: form.problem,
      solution: form.solution,
      targetAudience: form.targetAudience,
      ideaMaturity: form.stage,
      contentKind: "idea",
      demoUrl: form.demoUrl,
      referenceUrl: form.demoUrl,
      tags: form.tags,
    }, { requireBase: true, contentKind: "idea" });
    if (validationIssues.length) {
      setError(validationIssues[0].message);
      return;
    }
    setLoading(true);
    setError("");
    try {
      // ایده‌ها همان نیازها هستند → در جدول needs ذخیره می‌شوند.
      const res = await fetch("/api/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: form.title,
          slug: form.slug,
          category: form.category,
          summary: form.problem.trim().replace(/\s+/g, " ").slice(0, 140),
          description: form.problem,
          problem: form.problem,
          solution: form.solution,
          targetAudience: form.targetAudience,
          ideaMaturity: form.stage,
          contentKind: "idea",
          demoUrl: form.demoUrl,
          referenceUrl: form.demoUrl,
          tags: form.tags,
        }),
      });
      const data = await res.json().catch(() => ({})) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok || data.ok === false) {
        setError(data.message || data.error || "ثبت ناموفق بود.");
        return;
      }
      showDashboardToast({ type: "success", title: "ایده ثبت شد و برای بررسی ارسال شد", description: "انتشار نهایی پس از بررسی انجام می‌شود." });
      setSubmitted(true);
    } catch {
      setError("ثبت ناموفق بود. اتصال اینترنت را بررسی کن.");
    } finally {
      setLoading(false);
    }
  }

  // ── Success state ────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className={embedded ? "w-full" : "min-h-screen bg-[#f9f7fe] flex items-center justify-center px-4 py-20"}>
        <div className="max-w-md w-full mx-auto text-center space-y-6" dir="rtl">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
            <Check size={36} className="text-emerald-600" />
          </div>
          <h1 className="text-2xl font-black text-[#18133D]">ایده با موفقیت ثبت شد!</h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            ایده‌ات پس از بررسی منتشر می‌شود تا بازار به آن واکنش دهد و همراه پیدا کند. در صورت
            استقبال کافی، می‌توانی درخواست کمپین همراهی بدهی.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/me?view=campaigns"
              className="px-6 py-3 rounded-2xl bg-[#35108E] text-white font-bold text-sm hover:bg-[#18133D] transition-colors"
            >
              ایده‌ها و همراهی‌های من
            </Link>
            <button
              onClick={() => {
                setSubmitted(false);
                setForm(INITIAL);
              }}
              className="px-6 py-3 rounded-2xl border-2 border-[#35108E] text-[#35108E] font-bold text-sm hover:bg-violet-50 transition-colors"
            >
              ثبت ایده جدید
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Form ─────────────────────────────────────────────────────────────────
  return (
    <div className={embedded ? "w-full" : "min-h-screen bg-[#f9f7fe] py-10 px-4"}>
      <div className="max-w-2xl mx-auto" dir="rtl">
        {/* Header */}
        <div className="mb-8">
          <Link
            href="/me?view=campaigns"
            className="ravaj-back-link mb-4"
          >
            <ArrowRight size={16} />
            بازگشت به ایده‌های من
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-[#18133D]">ثبت ایده / پروتوتایپ</h1>
          <p className="text-slate-500 text-sm mt-1.5 leading-relaxed">
            ایده‌ات رو قبل از ساخت کامل، با بازار بسنج. ثبت ایده رایگان است و هنوز پرداختی در کار
            نیست — پرداخت فقط در کمپین تأییدشده فعال می‌شود.
          </p>
        </div>

        {/* بنر تمایز ایده از کمپین */}
        <div className="mb-5 flex items-start gap-3 rounded-2xl border-2 border-violet-200 bg-violet-50 p-4">
          <Lightbulb size={18} className="text-[#35108E] shrink-0 mt-0.5" />
          <p className="text-xs text-violet-800 leading-relaxed">
            ایده یعنی <b>اعتبارسنجی قبل از پول</b>. کاربران می‌توانند همراه شوند، تست را قبول کنند
            یا تمایل به پیش‌خرید نشان دهند؛ اما پرداخت واقعی فقط در صفحه کمپین منتخب انجام می‌شود.
          </p>
        </div>

        <div className="space-y-5">
          {/* اصل ایده */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">معرفی ایده</h3>

            <div>
              <FieldLabel required>عنوان ایده</FieldLabel>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="مثلاً: دستیار هوشمند برنامه‌ریزی برای فریلنسرها"
                maxLength={120}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
            </div>

            <SlugField name={form.title} value={form.slug} onChange={(s) => setForm((f) => ({ ...f, slug: s }))} segment="needs" />

            <div>
              <FieldLabel required>دسته‌بندی</FieldLabel>
              <div className="relative">
                <select
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as IdeaCategory }))}
                  className="w-full appearance-none rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] focus:border-[#35108E] focus:outline-none transition-colors cursor-pointer"
                >
                  <option value="" disabled>
                    انتخاب کنید...
                  </option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  size={16}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
              </div>
            </div>

            <div>
              <FieldLabel required>مسئله‌ای که حل می‌کند</FieldLabel>
              <textarea
                value={form.problem}
                onChange={(e) => setForm((f) => ({ ...f, problem: e.target.value }))}
                placeholder="چه مشکلی وجود دارد و چرا مهم است؟"
                rows={3}
                maxLength={1000}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors resize-none"
              />
            </div>

            <div>
              <FieldLabel required>راه‌حل پیشنهادی</FieldLabel>
              <textarea
                value={form.solution}
                onChange={(e) => setForm((f) => ({ ...f, solution: e.target.value }))}
                placeholder="محصول قرار است چه کند و چطور این مشکل را حل می‌کند؟"
                rows={4}
                maxLength={1500}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors resize-none"
              />
            </div>

            <div>
              <FieldLabel>مخاطب هدف</FieldLabel>
              <input
                type="text"
                value={form.targetAudience}
                onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))}
                placeholder="مثلاً: فریلنسرها، دانشجویان، کسب‌وکارهای کوچک..."
                maxLength={200}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* مرحله ساخت */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">مرحله ساخت</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {STAGES.map(({ value, color }) => {
                const active = form.stage === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, stage: value }))}
                    className={[
                      "rounded-xl border-2 py-3 px-2 text-xs font-bold transition-all",
                      active ? color + " border-current shadow-sm" : "border-slate-200 text-slate-500",
                    ].join(" ")}
                  >
                    {value}
                  </button>
                );
              })}
            </div>

            <div>
              <FieldLabel>لینک دمو / ماکاپ / ویدیو</FieldLabel>
              <div className="relative">
                <Link2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="url"
                  value={form.demoUrl}
                  maxLength={500}
                  onChange={(e) => setForm((f) => ({ ...f, demoUrl: e.target.value }))}
                  placeholder="https://figma.com/... یا https://aparat.com/..."
                  className="w-full rounded-xl border-2 border-slate-200 bg-white pr-9 pl-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
                  dir="ltr"
                />
              </div>
              <FieldHint>شواهد بصری (ماکاپ، نمونه، ویدیو) اعتماد بازار را بیشتر می‌کند</FieldHint>
            </div>

            <div>
              <FieldLabel>زمان‌بندی تقریبی تحویل</FieldLabel>
              <input
                type="text"
                value={form.timeline}
                onChange={(e) => setForm((f) => ({ ...f, timeline: e.target.value }))}
                placeholder="مثلاً: ۳ ماه تا نسخه قابل تست"
                maxLength={120}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
            </div>
          </div>

          {/* ریسک و پاداش */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">ریسک‌ها و پاداش پیشنهادی</h3>

            <div>
              <FieldLabel>ریسک‌ها و محدودیت‌ها</FieldLabel>
              <textarea
                value={form.risks}
                onChange={(e) => setForm((f) => ({ ...f, risks: e.target.value }))}
                placeholder="ریسک‌های زمان، فنی، تولید، کیفیت یا تأمین را شفاف بنویس..."
                rows={3}
                maxLength={800}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors resize-none"
              />
            </div>

            <div>
              <FieldLabel>پاداش همراهی پیشنهادی (اختیاری)</FieldLabel>
              <input
                type="text"
                value={form.proposedReward}
                onChange={(e) => setForm((f) => ({ ...f, proposedReward: e.target.value }))}
                placeholder="مثلاً: تخفیف ۵۰٪، ۳ ماه استفاده رایگان، دسترسی زودهنگام"
                maxLength={200}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
              <FieldHint>پاداش باید مصرفی باشد (تخفیف، اعتبار، دسترسی) — نه سود یا سهم</FieldHint>
            </div>
          </div>

          {/* برچسب‌ها */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">برچسب‌ها (اختیاری — تا ۶ برچسب)</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                maxLength={48}
                onChange={(e) => setTagInput(e.target.value.slice(0, 48))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="برچسب بزن و Enter بزن..."
                className="flex-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm focus:border-[#35108E] focus:outline-none"
              />
              <button
                type="button"
                onClick={addTag}
                className="px-4 py-2 rounded-xl bg-[#35108E] text-white text-sm font-bold hover:bg-[#18133D] transition-colors"
              >
                <Tag size={16} />
              </button>
            </div>
            {form.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {form.tags.map((tag) => (
                  <span
                    key={tag}
                    className="flex items-center gap-1 px-3 py-1 rounded-full bg-violet-100 text-violet-700 text-xs font-bold"
                  >
                    {tag}
                    <button
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }))}
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* Submit */}
          {!isValid() && form.title && (
            <p className="text-xs text-rose-500 font-bold text-center">
              لطفاً عنوان، دسته‌بندی، مسئله و راه‌حل (هرکدام حداقل ۲۰ کاراکتر) را کامل کنید
            </p>
          )}
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">
              {error}
            </div>
          ) : null}
          <RequiredFieldsTooltip missingFields={missingFields} disabled={!isValid() || loading} className="w-full">
          <button
            type="button"
            onClick={handleSubmit}
            disabled={!isValid() || loading}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-2xl bg-[#35108E] text-white font-black text-base hover:bg-[#18133D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <span className="inline-block w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              <Send size={18} />
            )}
            {loading ? "در حال ارسال..." : "ثبت ایده"}
          </button>
          </RequiredFieldsTooltip>
        </div>
      </div>
    </div>
  );
}
