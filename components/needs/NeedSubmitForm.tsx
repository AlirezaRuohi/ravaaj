"use client";

import { useRef, useState, type FormEvent, type ReactNode } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  ImagePlus,
  Lightbulb,
  Loader2,
  Plus,
  Sparkles,
  Tag as TagIcon,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { CONTENT_CATEGORIES, NEED_URGENCY_OPTIONS, type NeedUrgency } from "@/lib/content-taxonomy";

interface NeedSubmitFormProps {
  embedded?: boolean;
  onSuccess?: () => void;
}

const SUGGESTED_TAGS = [
  "نیاز فوری",
  "نیاز پرتکرار",
  "بازار واضح",
  "مناسب سازنده‌ها",
  "بدون راه‌حل",
  "آماده اعتبارسنجی",
];

const inputClass =
  "mt-2 w-full rounded-2xl border border-violet-100 bg-white px-4 py-3.5 text-sm font-bold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100/80";

function FormSection({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: typeof FileText;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-[1.75rem] border border-violet-100 bg-white p-5 shadow-[0_16px_45px_rgba(91,33,182,0.055)] sm:p-6">
      <div className="mb-5 flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          <Icon className="h-5 w-5" />
        </span>
        <div>
          <h3 className="text-base font-black text-[#21183f]">{title}</h3>
          <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

export default function NeedSubmitForm({ embedded = false, onSuccess }: NeedSubmitFormProps) {
  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [problem, setProblem] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [audience, setAudience] = useState("");
  const [currentSolutionsText, setCurrentSolutionsText] = useState("");
  const [solution, setSolution] = useState("");
  const [expectedPrice, setExpectedPrice] = useState("");
  const [coverImageUrl, setCoverImageUrl] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [urgency, setUrgency] = useState<NeedUrgency>("medium");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const addTag = (tag: string) => {
    const clean = tag.trim();
    if (!clean || selectedTags.includes(clean) || selectedTags.length >= 8) return;
    setSelectedTags((items) => [...items, clean]);
    setTagInput("");
  };

  const removeTag = (tag: string) => {
    setSelectedTags((items) => items.filter((item) => item !== tag));
  };

  const resetForm = () => {
    setTitle("");
    setSummary("");
    setProblem("");
    setDescription("");
    setCategory("");
    setAudience("");
    setCurrentSolutionsText("");
    setSolution("");
    setExpectedPrice("");
    setCoverImageUrl("");
    setSelectedTags([]);
    setTagInput("");
    setUrgency("medium");
    setSubmitStatus("idle");
    setErrorMessage("");
  };

  async function uploadCover(file?: File | null) {
    if (!file) return;
    setIsUploading(true);
    setErrorMessage("");
    setSubmitStatus("idle");

    try {
      const data = new FormData();
      data.append("file", file);
      data.append("kind", "image");
      data.append("usage", "cover");
      data.append("title", title.trim() || "کاور نیاز");

      const response = await fetch("/api/upload", {
        method: "POST",
        body: data,
        credentials: "include",
      });
      const payload = (await response.json().catch(() => ({}))) as { url?: string; message?: string };
      if (!response.ok || !payload.url) throw new Error(payload.message || "آپلود کاور ناموفق بود.");
      setCoverImageUrl(payload.url);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "آپلود کاور ناموفق بود.");
      setSubmitStatus("error");
    } finally {
      setIsUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!title.trim() || !problem.trim() || !description.trim()) {
      setErrorMessage("عنوان، صورت مسئله و شرح کامل نیاز الزامی است.");
      setSubmitStatus("error");
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");

    try {
      const currentSolutions = currentSolutionsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => ({ title: "راه‌حل فعلی", description: line }));

      const response = await fetch("/api/needs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          title: title.trim(),
          summary: summary.trim(),
          problem: problem.trim(),
          description: description.trim(),
          category: category.trim(),
          audience: audience.trim(),
          currentSolutions,
          solution: solution.trim(),
          expectedPrice: Number(expectedPrice.replace(/\D/g, "")) || undefined,
          urgency,
          tags: selectedTags,
          coverImageUrl,
          allowPublic: true,
          showTimeline: true,
        }),
      });

      const payload = (await response.json().catch(() => ({}))) as { message?: string };
      if (!response.ok) throw new Error(payload.message || "ثبت نیاز ناموفق بود.");
      setSubmitStatus("success");
      onSuccess?.();
    } catch (error) {
      setSubmitStatus("error");
      setErrorMessage(error instanceof Error ? error.message : "ثبت نیاز ناموفق بود.");
    } finally {
      setIsSubmitting(false);
    }
  }

  const containerClass = embedded
    ? "mx-auto w-full max-w-4xl"
    : "mx-auto w-full max-w-4xl px-4 py-8 sm:px-6";

  if (submitStatus === "success") {
    return (
      <div className={containerClass} dir="rtl">
        <div className="overflow-hidden rounded-[2rem] border border-violet-100 bg-white text-center shadow-[0_24px_80px_rgba(91,33,182,0.10)]">
          <div className="bg-gradient-to-l from-violet-700 via-purple-700 to-fuchsia-600 px-6 py-9 text-white">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <CheckCircle2 className="h-9 w-9" />
            </span>
            <h3 className="mt-5 text-2xl font-black">نیازت با موفقیت ثبت شد</h3>
            <p className="mx-auto mt-2 max-w-xl text-sm font-bold leading-7 text-violet-100">
              نیاز برای بررسی ارسال شد و پس از تأیید در فهرست نیازها قرار می‌گیرد.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 p-6">
            <button
              type="button"
              onClick={() =>
                embedded
                  ? window.dispatchEvent(new CustomEvent("ravaj:view-change", { detail: { view: "needs" } }))
                  : window.location.assign("/needs")
              }
              className="rounded-2xl bg-violet-700 px-6 py-3 text-sm font-black text-white transition hover:bg-violet-800"
            >
              مشاهده نیازها
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="rounded-2xl border border-violet-200 bg-violet-50 px-6 py-3 text-sm font-black text-violet-700 transition hover:bg-violet-100"
            >
              ثبت نیاز دیگر
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClass} dir="rtl">
      <div className="mb-5 overflow-hidden rounded-[2rem] bg-gradient-to-l from-violet-800 via-purple-700 to-fuchsia-600 p-6 text-white shadow-[0_22px_65px_rgba(91,33,182,0.20)] sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <span className="grid h-16 w-16 shrink-0 place-items-center rounded-[1.4rem] bg-white/15 ring-1 ring-white/20 backdrop-blur">
            <Sparkles className="h-7 w-7" />
          </span>
          <div>
            <p className="text-xs font-black text-violet-100">بانک نیازهای رواج</p>
            <h2 className="mt-1 text-2xl font-black sm:text-3xl">ثبت نیاز جدید</h2>
            <p className="mt-2 max-w-2xl text-sm font-bold leading-7 text-violet-100/90">
              مسئله را واضح و واقعی بنویس تا کاربران و سازنده‌ها بتوانند آن را درست ارزیابی کنند.
            </p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <FormSection
          icon={FileText}
          title="معرفی نیاز"
          description="اطلاعاتی که روی کارت نیاز و ابتدای صفحه نمایش داده می‌شود."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="text-sm font-black text-slate-700">عنوان نیاز *</label>
              <input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={110}
                className={inputClass}
                placeholder="مثلاً ابزار ساده مدیریت سفارش‌های اینستاگرام"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-sm font-black text-slate-700">خلاصه کوتاه کارت</label>
              <input
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                maxLength={180}
                className={inputClass}
                placeholder="در یک جمله کوتاه بگو این نیاز چیست"
              />
              <p className="mt-1.5 text-[11px] font-bold text-slate-400">این متن فقط در کارت‌های فهرست نیازها استفاده می‌شود.</p>
            </div>
            <div>
              <label className="text-sm font-black text-slate-700">دسته‌بندی</label>
              <select value={category} onChange={(event) => setCategory(event.target.value)} className={inputClass}>
                <option value="">انتخاب دسته‌بندی</option>
                {CONTENT_CATEGORIES.map((item) => (
                  <option key={item} value={item}>{item}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-sm font-black text-slate-700">مخاطب اصلی</label>
              <input
                value={audience}
                onChange={(event) => setAudience(event.target.value)}
                className={inputClass}
                placeholder="چه کسانی این مشکل را دارند؟"
              />
            </div>
          </div>
        </FormSection>

        <FormSection
          icon={Users}
          title="شرح مسئله"
          description="مشکل را کوتاه تعریف کن و بعد تجربه کامل آن را توضیح بده."
        >
          <div className="space-y-4">
            <div>
              <label className="text-sm font-black text-slate-700">صورت مسئله کوتاه و دقیق *</label>
              <textarea
                value={problem}
                onChange={(event) => setProblem(event.target.value)}
                rows={3}
                maxLength={500}
                className={inputClass}
                placeholder="مشکل دقیق چیست و چه نتیجه نامطلوبی ایجاد می‌کند؟"
              />
            </div>
            <div>
              <label className="text-sm font-black text-slate-700">شرح کامل تجربه و مسئله *</label>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={6}
                maxLength={3000}
                className={inputClass}
                placeholder="سناریو، دفعات تکرار، افراد درگیر و اثر مشکل را توضیح بده."
              />
              <p className="mt-1.5 text-[11px] font-bold text-slate-400">هرچه مثال واقعی‌تر باشد، ارزیابی نیاز برای دیگران ساده‌تر می‌شود.</p>
            </div>
          </div>
        </FormSection>

        <FormSection
          icon={Lightbulb}
          title="راه‌حل‌های موجود و پیشنهادی"
          description="روش‌های فعلی را از ایده‌ای که برای حل مسئله داری جدا ثبت کن."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-sm font-black text-slate-700">راه‌حل‌های فعلی</label>
              <textarea
                value={currentSolutionsText}
                onChange={(event) => setCurrentSolutionsText(event.target.value)}
                rows={4}
                className={inputClass}
                placeholder="هر راه‌حل فعلی را در یک خط بنویس؛ مثلاً اکسل یا فرایند دستی"
              />
            </div>
            <div>
              <label className="text-sm font-black text-slate-700">راه‌حل پیشنهادی</label>
              <textarea
                value={solution}
                onChange={(event) => setSolution(event.target.value)}
                rows={4}
                className={inputClass}
                placeholder="راه‌حل مناسب از نظر تو چه شکلی است؟"
              />
            </div>
          </div>
        </FormSection>

        <FormSection
          icon={WalletCards}
          title="ارزش و فوریت"
          description="این اطلاعات به مرتب‌سازی و ارزیابی بهتر نیاز کمک می‌کند."
        >
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className="text-sm font-black text-slate-700">مبلغ مورد انتظار مالک نیاز</label>
              <input
                inputMode="numeric"
                value={expectedPrice}
                onChange={(event) => setExpectedPrice(event.target.value)}
                className={inputClass}
                placeholder="مثلاً ۱۵۰۰۰۰ تومان"
              />
            </div>
            <div>
              <label className="text-sm font-black text-slate-700">فوریت نیاز</label>
              <div className="mt-2 grid grid-cols-3 gap-2">
                {NEED_URGENCY_OPTIONS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setUrgency(item.value)}
                    className={`rounded-2xl border px-2 py-3.5 text-xs font-black transition ${
                      urgency === item.value
                        ? "border-violet-500 bg-violet-600 text-white shadow-lg shadow-violet-100"
                        : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50 hover:text-violet-700"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </FormSection>

        <FormSection
          icon={ImagePlus}
          title="کاور نیاز"
          description="این تصویر فقط روی کارت‌ها و فهرست نیازها نمایش داده می‌شود و داخل صفحه جزئیات قرار نمی‌گیرد."
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="h-36 w-full overflow-hidden rounded-3xl border border-dashed border-violet-200 bg-gradient-to-br from-violet-50 to-fuchsia-50 sm:w-56">
              {coverImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={coverImageUrl} alt="کاور نیاز" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center text-violet-300">
                  <div className="text-center">
                    <ImagePlus className="mx-auto h-8 w-8" />
                    <span className="mt-2 block text-xs font-black">کاور نیاز</span>
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-1 flex-wrap gap-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => uploadCover(event.target.files?.[0])}
              />
              <button
                type="button"
                disabled={isUploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-50"
              >
                {isUploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
                {isUploading ? "در حال آپلود..." : coverImageUrl ? "تغییر کاور" : "انتخاب کاور"}
              </button>
              {coverImageUrl ? (
                <button
                  type="button"
                  onClick={() => setCoverImageUrl("")}
                  className="h-11 rounded-2xl border border-rose-100 bg-white px-4 text-sm font-black text-rose-600 transition hover:bg-rose-50"
                >
                  حذف کاور
                </button>
              ) : null}
            </div>
          </div>
        </FormSection>

        <FormSection
          icon={TagIcon}
          title="برچسب‌های مرتبط"
          description="برچسب‌ها کمک می‌کنند نیاز در جست‌وجو و دسته‌بندی بهتر پیدا شود."
        >
          {selectedTags.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-2">
              {selectedTags.map((tag) => (
                <span key={tag} className="inline-flex items-center gap-1.5 rounded-2xl border border-violet-100 bg-violet-50 px-3 py-1.5 text-xs font-black text-violet-700">
                  {tag}
                  <button type="button" onClick={() => removeTag(tag)} className="rounded-full p-0.5 transition hover:bg-violet-100" aria-label={`حذف برچسب ${tag}`}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ))}
            </div>
          ) : null}

          <div className="flex gap-2">
            <input
              value={tagInput}
              onChange={(event) => setTagInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === ",") {
                  event.preventDefault();
                  addTag(tagInput);
                }
                if (event.key === "Backspace" && !tagInput && selectedTags.length > 0) {
                  removeTag(selectedTags[selectedTags.length - 1]);
                }
              }}
              className={inputClass.replace("mt-2 ", "")}
              placeholder="برچسب را بنویس و Enter بزن"
            />
            <button
              type="button"
              onClick={() => addTag(tagInput)}
              disabled={!tagInput.trim() || selectedTags.length >= 8}
              className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-2xl bg-violet-700 text-white transition hover:bg-violet-800 disabled:opacity-40"
              aria-label="افزودن برچسب"
            >
              <Plus className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTED_TAGS.filter((tag) => !selectedTags.includes(tag)).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => addTag(tag)}
                className="rounded-2xl border border-violet-100 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 transition hover:bg-violet-50 hover:text-violet-700"
              >
                {tag}
              </button>
            ))}
          </div>
        </FormSection>

        {submitStatus === "error" && errorMessage ? (
          <div className="flex items-start gap-3 rounded-3xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold leading-7 text-rose-700">
            <AlertCircle className="mt-1 h-5 w-5 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        ) : null}

        <div className="rounded-[1.75rem] border border-violet-100 bg-white p-4 shadow-[0_16px_45px_rgba(91,33,182,0.055)] sm:p-5">
          <button
            type="submit"
            disabled={isSubmitting || isUploading || !title.trim() || !problem.trim() || !description.trim()}
            className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-fuchsia-600 text-base font-black text-white shadow-lg shadow-violet-100 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:translate-y-0 disabled:from-slate-300 disabled:to-slate-300 disabled:shadow-none"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                در حال ثبت نیاز...
              </>
            ) : (
              "ثبت و ارسال برای بررسی"
            )}
          </button>
          <p className="mt-3 text-center text-xs font-bold leading-6 text-slate-400">
            پس از ثبت، نیاز برای بررسی اولیه ارسال می‌شود و نتیجه از بخش «نیازهای من» قابل پیگیری است.
          </p>
        </div>
      </form>
    </div>
  );
}
