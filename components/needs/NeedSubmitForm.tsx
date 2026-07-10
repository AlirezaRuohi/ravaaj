"use client";

import { useState } from "react";
import { 
  Plus, X, CheckCircle2, Loader2, AlertCircle, Tag as TagIcon 
} from "lucide-react";

interface NeedSubmitFormProps {
  embedded?: boolean;
  onSuccess?: () => void;
}

const SUGGESTED_TAGS = [
  "نیاز جدید",
  "نیاز فوری", 
  "نیاز پرتکرار",
  "آماده ساخت",
  "حل‌نشده",
  "بازار واضح",
  "مناسب سازنده‌ها"
];

const TONE_COLORS: Record<string, string> = {
  "نیاز جدید": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "نیاز فوری": "bg-orange-100 text-orange-700 border-orange-200",
  "نیاز پرتکرار": "bg-violet-100 text-violet-700 border-violet-200",
  "آماده ساخت": "bg-emerald-100 text-emerald-700 border-emerald-200",
  "حل‌نشده": "bg-slate-100 text-slate-700 border-slate-200",
  "بازار واضح": "bg-amber-100 text-amber-700 border-amber-200",
  "مناسب سازنده‌ها": "bg-violet-100 text-violet-700 border-violet-200",
};

export default function NeedSubmitForm({ embedded = false, onSuccess }: NeedSubmitFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [urgency, setUrgency] = useState<"low" | "medium" | "high">("medium");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitStatus, setSubmitStatus] = useState<"idle" | "success" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState("");

  const addTag = (tag: string) => {
    const cleanTag = tag.trim();
    if (!cleanTag) return;
    if (selectedTags.includes(cleanTag)) return;
    if (selectedTags.length >= 6) return; // limit
    setSelectedTags([...selectedTags, cleanTag]);
    setTagInput("");
  };

  const removeTag = (tagToRemove: string) => {
    setSelectedTags(selectedTags.filter(tag => tag !== tagToRemove));
  };

  const handleTagInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTag(tagInput);
    }
    if (e.key === "Backspace" && !tagInput && selectedTags.length > 0) {
      removeTag(selectedTags[selectedTags.length - 1]);
    }
  };

  const handleSuggestedTagClick = (tag: string) => {
    addTag(tag);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim() || !description.trim()) {
      setErrorMessage("عنوان و توضیحات نیاز الزامی است.");
      setSubmitStatus("error");
      return;
    }

    setIsSubmitting(true);
    setSubmitStatus("idle");
    setErrorMessage("");

    try {
      // شبیه‌سازی API call (در پروژه واقعی به /api/needs وصل می‌شود)
      await new Promise(resolve => setTimeout(resolve, 1200));

      // موفقیت
      setSubmitStatus("success");
      
      // ریست فرم بعد از ۲.۵ ثانیه
      setTimeout(() => {
        setTitle("");
        setDescription("");
        setSelectedTags([]);
        setTagInput("");
        setUrgency("medium");
        setSubmitStatus("idle");
        setIsSubmitting(false);
        
        if (onSuccess) onSuccess();
        
        // اگر embedded است، کاربر را به لیست نیازها بفرست
        if (embedded) {
          window.dispatchEvent(new CustomEvent("ravaj:view-change", { detail: { view: "needs" } }));
        }
      }, 2500);

    } catch (err) {
      setSubmitStatus("error");
      setErrorMessage("خطایی رخ داد. لطفاً دوباره تلاش کنید.");
      setIsSubmitting(false);
    }
  };

  const containerClass = embedded 
    ? "w-full max-w-2xl mx-auto" 
    : "w-full max-w-3xl mx-auto p-6";

  if (submitStatus === "success") {
    return (
      <div className={containerClass}>
        <div className="rounded-3xl border border-emerald-200 bg-emerald-50/80 p-8 text-center shadow-sm">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
            <CheckCircle2 className="h-9 w-9 text-emerald-600" />
          </div>
          <h3 className="text-2xl font-black text-emerald-800">نیاز شما با موفقیت ثبت شد!</h3>
          <p className="mt-2 text-emerald-700">
            نیاز شما برای بررسی اولیه ارسال شد. به زودی در لیست نیازها نمایش داده می‌شود.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => {
                setSubmitStatus("idle");
                if (embedded) {
                  window.dispatchEvent(new CustomEvent("ravaj:view-change", { detail: { view: "needs" } }));
                }
              }}
              className="inline-flex items-center gap-2 rounded-2xl bg-emerald-600 px-6 py-3 text-sm font-black text-white transition hover:bg-emerald-700"
            >
              مشاهده نیازهای من
            </button>
            <button
              onClick={() => setSubmitStatus("idle")}
              className="inline-flex items-center gap-2 rounded-2xl border border-emerald-300 bg-white px-6 py-3 text-sm font-black text-emerald-700 transition hover:bg-emerald-50"
            >
              ثبت نیاز جدید
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={containerClass}>
      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
            <TagIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-2xl font-black text-slate-900">ثبت نیاز جدید</h2>
            <p className="text-sm text-slate-600">نیاز بازار را توصیف کنید تا سازنده‌ها و همراهان آن را پیدا کنند</p>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 rounded-3xl border border-slate-200 bg-white p-7 shadow-sm">
        {/* عنوان نیاز */}
        <div>
          <label className="mb-2 block text-sm font-bold text-slate-700">عنوان نیاز *</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="مثال: نیاز به ابزار مدیریت تسک‌های تیمی"
            className="w-full rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-base placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-200"
            required
          />
        </div>

        {/* توضیحات */}
        <div>
          <label className="mb-2 block text-sm font-bold text-slate-700">توضیحات کامل نیاز *</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            placeholder="مسئله‌ای که کاربران با آن مواجه هستند را دقیق توصیف کنید. چه کسی این نیاز را دارد؟ چرا مهم است؟"
            className="w-full resize-y rounded-2xl border border-slate-300 bg-white px-4 py-3.5 text-base placeholder:text-slate-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-200"
            required
          />
          <p className="mt-1.5 text-xs text-slate-500">حداقل ۳۰ کاراکتر بنویسید</p>
        </div>

        {/* تگ‌ها - فیکس شده با چیپ‌های زیبا */}
        <div>
          <label className="mb-2 block text-sm font-bold text-slate-700">تگ‌های مرتبط (حداکثر ۶ تگ)</label>
          
          {/* چیپ‌های انتخاب‌شده */}
          {selectedTags.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {selectedTags.map((tag) => (
                <div
                  key={tag}
                  className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-1 text-sm font-bold ${TONE_COLORS[tag] || "bg-slate-100 text-slate-700 border-slate-200"}`}
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => removeTag(tag)}
                    className="ml-0.5 rounded-full p-0.5 hover:bg-black/10"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* اینپوت تگ + پیشنهادها */}
          <div className="flex flex-col gap-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleTagInputKeyDown}
                placeholder="تگ دلخواه بنویسید و Enter بزنید"
                className="flex-1 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm placeholder:text-slate-400 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => addTag(tagInput)}
                disabled={!tagInput.trim()}
                className="inline-flex items-center justify-center rounded-2xl bg-sky-600 px-5 text-sm font-black text-white disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>

            {/* تگ‌های پیشنهادی از سند سیستم تگ‌ها */}
            <div>
              <p className="mb-1.5 text-xs font-bold text-slate-500">تگ‌های پیشنهادی:</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_TAGS.filter(t => !selectedTags.includes(t)).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleSuggestedTagClick(tag)}
                    className={`rounded-2xl border px-3 py-1 text-xs font-bold transition hover:scale-[1.02] ${TONE_COLORS[tag] || "bg-white text-slate-600 border-slate-300 hover:bg-slate-50"}`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500">تگ‌ها به پیدا کردن سریع‌تر نیاز توسط سازنده‌ها کمک می‌کنند.</p>
        </div>

        {/* اولویت / فوریت */}
        <div>
          <label className="mb-2 block text-sm font-bold text-slate-700">اولویت نیاز</label>
          <div className="grid grid-cols-3 gap-3">
            {[
              { value: "low", label: "کم", color: "emerald" },
              { value: "medium", label: "متوسط", color: "amber" },
              { value: "high", label: "بالا (فوری)", color: "rose" },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setUrgency(opt.value as any)}
                className={`rounded-2xl border py-3 text-sm font-black transition ${
                  urgency === opt.value 
                    ? `border-${opt.color}-500 bg-${opt.color}-50 text-${opt.color}-700` 
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* خطا */}
        {submitStatus === "error" && errorMessage && (
          <div className="flex items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            <AlertCircle className="h-4 w-4 flex-shrink-0" />
            {errorMessage}
          </div>
        )}

        {/* دکمه ثبت */}
        <button
          type="submit"
          disabled={isSubmitting || !title.trim() || !description.trim()}
          className="mt-2 flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-sky-600 text-base font-black text-white transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              در حال ثبت نیاز...
            </>
          ) : (
            "ثبت نیاز"
          )}
        </button>

        <p className="text-center text-xs text-slate-500">
          نیاز شما پس از ثبت برای بررسی اولیه ارسال می‌شود و سپس در بخش نیازها نمایش داده خواهد شد.
        </p>
      </form>
    </div>
  );
}
