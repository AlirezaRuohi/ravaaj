"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import SlugField from "@/components/forms/SlugField";
import {
  ArrowRight,
  Check,
  ChevronDown,
  ClipboardList,
  Heart,
  Lightbulb,
  Link2,
  Rocket,
  Send,
  Tag,
  Upload,
  X,
  type LucideIcon,
} from "lucide-react";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

// ─── Types ─────────────────────────────────────────────────────────────────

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

// وضعیت فعلی راه‌حل — همان چیزی که در صفحه جزئیات به‌صورت تگ نمایش داده می‌شود
type SolutionStatus = "بدون راه‌حل" | "در حال ساخت" | "محصول مرتبط دارد";
const SOLUTION_STATUSES: SolutionStatus[] = ["بدون راه‌حل", "در حال ساخت", "محصول مرتبط دارد"];

interface NeedForm {
  title: string;
  slug: string;
  category: NeedCategory;
  solutionStatus: SolutionStatus;
  description: string;
  problemContext: string;
  targetAudience: string;
  expectedPrice: string;
  urgency: NeedUrgency;
  tags: string[];
  referenceUrl: string;
  coverImageUrl: string;
  coverImageName: string;
  allowPublic: boolean;
}

const INITIAL: NeedForm = {
  title: "",
  slug: "",
  category: "",
  solutionStatus: "بدون راه‌حل",
  description: "",
  problemContext: "",
  targetAudience: "",
  expectedPrice: "",
  urgency: "متوسط",
  tags: [],
  referenceUrl: "",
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

const URGENCY_OPTIONS: { value: NeedUrgency; label: string; icon: LucideIcon; color: string }[] = [
  { value: "کم", label: "کم", icon: Heart, color: "bg-slate-100 text-slate-600 border-slate-200" },
  {
    value: "متوسط",
    label: "متوسط",
    icon: ClipboardList,
    color: "bg-sky-100 text-sky-700 border-sky-200",
  },
  {
    value: "زیاد",
    label: "زیاد",
    icon: Rocket,
    color: "bg-orange-100 text-orange-700 border-orange-200",
  },
  {
    value: "خیلی زیاد",
    label: "خیلی زیاد",
    icon: Lightbulb,
    color: "bg-rose-100 text-rose-700 border-rose-200",
  },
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
 * فرم ثبت نیاز («کاش یکی می‌ساخت»).
 * - embedded=true داخل داشبورد /me رندر می‌شود (بدون پس‌زمینه‌ی تمام‌صفحه).
 */
export default function NeedSubmitForm({ embedded = false }: { embedded?: boolean }) {
  const [form, setForm] = useState<NeedForm>(INITIAL);
  const [tagInput, setTagInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadError, setUploadError] = useState("");

  function addTag() {
    const t = tagInput.trim();
    if (t && !form.tags.includes(t) && form.tags.length < 6) {
      setForm((f) => ({ ...f, tags: [...f.tags, t] }));
      setTagInput("");
    }
  }

  function isValid() {
    return !!(form.title && form.category && form.description.length >= 20);
  }
  async function uploadCover(file?: File | null) {
    if (!file) return;
    setUploadError("");
    setUploadingCover(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", "image");
      const res = await fetch("/api/upload", { method: "POST", body: fd, credentials: "include" });
      const data = await res.json();
      if (!res.ok) {
        setUploadError(data.message || "آپلود تصویر ناموفق بود.");
        return;
      }
      setForm((f) => ({ ...f, coverImageUrl: data.url ?? "", coverImageName: data.name ?? file.name }));
    } catch {
      setUploadError("آپلود تصویر ناموفق بود.");
    } finally {
      setUploadingCover(false);
    }
  }


  const [error, setError] = useState("");

  useEffect(() => {
    if (!error) return;
    showDashboardToast({ type: "error", title: "عملیات ناموفق بود", description: error });
  }, [error]);

  async function handleSubmit() {
    if (!isValid()) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(form),
      });
      const data = await res.json();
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

  // ── Success state ────────────────────────────────────────────────────────
  if (submitted) {
    return (
      <div className={embedded ? "w-full" : "min-h-screen bg-[#f9f7fe] flex items-center justify-center px-4 py-20"}>
        <div className="max-w-md w-full mx-auto text-center space-y-6" dir="rtl">
          <div className="w-20 h-20 mx-auto rounded-full bg-emerald-100 flex items-center justify-center">
            <Check size={36} className="text-emerald-600" />
          </div>
          <h1 className="text-2xl font-black text-[#18133D]">نیاز با موفقیت ثبت شد!</h1>
          <p className="text-slate-600 text-sm leading-relaxed">
            نیاز شما در رواج منتشر می‌شود تا سازندگان ایرانی آن را ببینند و بسازند. اگر محصولی
            بسازد، به شما اطلاع می‌دهیم.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              href="/needs"
              className="px-6 py-3 rounded-2xl bg-[#35108E] text-white font-bold text-sm hover:bg-[#18133D] transition-colors"
            >
              مشاهده نیازها
            </Link>
            <button
              onClick={() => {
                setSubmitted(false);
                setForm(INITIAL);
              }}
              className="px-6 py-3 rounded-2xl border-2 border-[#35108E] text-[#35108E] font-bold text-sm hover:bg-violet-50 transition-colors"
            >
              ثبت نیاز جدید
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
        {/* Breadcrumb & title */}
        <div className="mb-8">
          <Link
            href="/needs"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-[#35108E] mb-4"
          >
            <ArrowRight size={16} />
            بازگشت به کاش یکی می‌ساخت
          </Link>
          <h1 className="text-2xl sm:text-3xl font-black text-[#18133D]">
            ثبت نیاز جدید
          </h1>
          <p className="text-slate-500 text-sm mt-1.5 leading-relaxed">
            نیازت رو بنویس تا سازندگان ایرانی ببینن و بسازن. هر نیازی می‌تونه یه محصول
            واقعی بشه.
          </p>
        </div>

        <div className="space-y-5">
          {/* عنوان */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">توضیح نیاز</h3>

            <div>
              <FieldLabel required>عنوان نیاز</FieldLabel>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="مثلاً: اپ ایرانی برای ردیابی عادت‌های روزانه"
                maxLength={120}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
              <FieldHint>کوتاه و واضح بنویس — مثلاً «اپ ایرانی برای X» یا «ابزار Y برای Z»</FieldHint>
            </div>

            <SlugField name={form.title} value={form.slug} onChange={(s) => setForm((f) => ({ ...f, slug: s }))} segment="needs" />

            <div>
              <FieldLabel required>دسته‌بندی</FieldLabel>
              <div className="relative">
                <select
                  value={form.category}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value as NeedCategory }))
                  }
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
              <FieldLabel required>وضعیت فعلی راه‌حل</FieldLabel>
              <div className="relative">
                <select
                  value={form.solutionStatus}
                  onChange={(e) => setForm((f) => ({ ...f, solutionStatus: e.target.value as SolutionStatus }))}
                  className="w-full appearance-none rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] focus:border-[#35108E] focus:outline-none transition-colors cursor-pointer"
                >
                  {SOLUTION_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
              <FieldHint>همین وضعیت روی کارت و صفحهٔ نیاز به‌صورت تگ نمایش داده می‌شود.</FieldHint>
            </div>



            <div>
              <FieldLabel>تصویر واقعی نیاز / ایده</FieldLabel>
              <div className="rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 p-3">
                {form.coverImageUrl ? (
                  <div className="mb-3 overflow-hidden rounded-xl bg-white">
                    <img src={form.coverImageUrl} alt="تصویر نیاز" className="h-40 w-full object-cover" />
                  </div>
                ) : null}
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-[#35108E] px-4 py-2.5 text-xs font-black text-white transition hover:bg-[#18133D]">
                    <Upload size={16} />
                    {uploadingCover ? "در حال آپلود…" : form.coverImageUrl ? "تغییر تصویر" : "بارگذاری تصویر"}
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" disabled={uploadingCover} onChange={(e) => { void uploadCover(e.target.files?.[0]); e.currentTarget.value = ""; }} />
                  </label>
                  {form.coverImageUrl ? (
                    <button type="button" onClick={() => setForm((f) => ({ ...f, coverImageUrl: "", coverImageName: "" }))} className="inline-flex items-center gap-2 rounded-xl border border-rose-100 bg-white px-4 py-2.5 text-xs font-black text-rose-600 transition hover:bg-rose-50">
                      <X size={16} /> حذف/خالی
                    </button>
                  ) : null}
                </div>
                {form.coverImageName ? <p className="mt-2 text-xs font-bold text-slate-500">{form.coverImageName}</p> : null}
                {uploadError ? <p className="mt-2 text-xs font-bold text-rose-500">{uploadError}</p> : null}
                <FieldHint>اگر تصویر نگذاری، لندینگ تصویر فیک نشان نمی‌دهد؛ فقط کارت سادهٔ همان نیاز واقعی نمایش داده می‌شود.</FieldHint>
              </div>
            </div>

            <div>
              <FieldLabel required>توضیح نیاز</FieldLabel>
              <div className="relative">
                <textarea
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  placeholder="بنویس چه چیزی نیاز داری، چرا مهمه و الان چه جایگزینی داری (یا نداری)..."
                  rows={5}
                  maxLength={1500}
                  className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors resize-none"
                />
                <span className="absolute left-3 bottom-2 text-xs text-slate-400">
                  {form.description.length}/1500
                </span>
              </div>
            </div>
          </div>

          {/* زمینه مشکل */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">جزئیات بیشتر (اختیاری)</h3>

            <div>
              <FieldLabel>زمینه و بستر مشکل</FieldLabel>
              <textarea
                value={form.problemContext}
                onChange={(e) => setForm((f) => ({ ...f, problemContext: e.target.value }))}
                placeholder="کجا و چه زمانی با این مشکل روبرو شدی؟ مثلاً: در محل کار، در خانه، هر روز..."
                rows={3}
                maxLength={600}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors resize-none"
              />
            </div>

            <div>
              <FieldLabel>برای چه کسانی مفیده؟</FieldLabel>
              <input
                type="text"
                value={form.targetAudience}
                onChange={(e) => setForm((f) => ({ ...f, targetAudience: e.target.value }))}
                placeholder="مثلاً: دانشجویان، کسب‌وکارهای کوچک، پدر و مادرها..."
                maxLength={200}
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
            </div>

            <div>
              <FieldLabel>قیمت موردانتظار (تومان)</FieldLabel>
              <input
                type="text"
                inputMode="numeric"
                value={form.expectedPrice}
                onChange={(e) => setForm((f) => ({ ...f, expectedPrice: e.target.value.replace(/[^\d]/g, "") }))}
                placeholder="مثلاً: ۲۰۰۰۰۰"
                dir="ltr"
                className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-left text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
              />
              <FieldHint>اگر حاضری برای ساختش هزینه بدهی، مبلغ تقریبی را بنویس. در صفحهٔ نیاز به‌عنوان «میانگین قیمت» دیده می‌شود.</FieldHint>
            </div>

            <div>
              <FieldLabel>لینک مرجع یا نمونه مشابه</FieldLabel>
              <div className="relative">
                <Link2
                  size={16}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  type="url"
                  value={form.referenceUrl}
                  onChange={(e) => setForm((f) => ({ ...f, referenceUrl: e.target.value }))}
                  placeholder="https://example.com"
                  className="w-full rounded-xl border-2 border-slate-200 bg-white pr-9 pl-4 py-2.5 text-sm focus:border-[#35108E] focus:outline-none"
                  dir="ltr"
                />
              </div>
              <FieldHint>اگر نمونه مشابه خارجی یا توضیح بیشتری داری لینک بده</FieldHint>
            </div>
          </div>

          {/* فوریت */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">میزان فوریت</h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {URGENCY_OPTIONS.map(({ value, label, icon: Icon, color }) => {
                const active = form.urgency === value;
                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, urgency: value }))}
                    className={[
                      "flex flex-col items-center gap-2 rounded-xl border-2 py-3 px-2 text-xs font-bold transition-all",
                      active ? color + " border-current shadow-sm" : "border-slate-200 text-slate-500",
                    ].join(" ")}
                  >
                    <Icon size={18} />
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* برچسب‌ها */}
          <div className="rounded-2xl border border-slate-100 bg-white p-6 shadow-sm space-y-4">
            <h3 className="text-base font-black text-[#18133D]">برچسب‌ها (اختیاری — تا ۶ برچسب)</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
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
                      onClick={() =>
                        setForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }))
                      }
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* انتشار عمومی */}
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <label className="flex items-start gap-3 cursor-pointer">
              <div className="mt-0.5">
                <input
                  type="checkbox"
                  checked={form.allowPublic}
                  onChange={(e) => setForm((f) => ({ ...f, allowPublic: e.target.checked }))}
                  className="w-4 h-4 accent-[#35108E]"
                />
              </div>
              <div>
                <p className="text-sm font-bold text-[#18133D]">
                  نیاز را به صورت عمومی منتشر کن
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  همه کاربران و سازندگان می‌توانند این نیاز را ببینند، حمایت کنند و بسازند
                </p>
              </div>
            </label>
          </div>

          {/* Submit */}
          {!isValid() && form.title && (
            <p className="text-xs text-rose-500 font-bold text-center">
              لطفاً عنوان، دسته‌بندی و توضیح (حداقل ۲۰ کاراکتر) را وارد کنید
            </p>
          )}
          {error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-600">
              {error}
            </div>
          ) : null}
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
            {loading ? "در حال ارسال..." : "ثبت نیاز"}
          </button>
        </div>
      </div>
    </div>
  );
}
