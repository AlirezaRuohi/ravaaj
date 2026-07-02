"use client";

import { useEffect, useRef } from "react";
import { Link2, RefreshCw } from "lucide-react";
import { previewSlug } from "@/lib/slugify";

const SEGMENT_LABEL: Record<string, string> = {
  products: "محصول",
  needs: "نیاز",
  hamrahi: "همراهی",
};

// فیلدِ «نشانیِ صفحه» (اسلاگ) که خودکار از نامِ موجودیت ساخته می‌شود، پیش‌نمایشِ زندهٔ
// لینک را نشان می‌دهد و کاربر می‌تواند خودش تغییرش دهد. تا وقتی کاربر دستی ویرایش
// نکرده، با تغییرِ نام به‌روز می‌شود؛ بعد از ویرایشِ دستی، دیگر بازنویسی نمی‌شود.
export default function SlugField({
  name,
  value,
  onChange,
  segment,
}: {
  name: string;
  value: string;
  onChange: (slug: string) => void;
  segment: "products" | "needs" | "hamrahi";
}) {
  const touchedRef = useRef(false);

  // تا وقتی کاربر دست نزده، اسلاگ را از روی نام بساز
  useEffect(() => {
    if (!touchedRef.current) onChange(previewSlug(name));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  return (
    <div>
      <label className="mb-1.5 flex items-center justify-between text-sm font-bold text-[#18133D]">
        <span className="flex items-center gap-1.5">
          <Link2 size={15} className="text-[#35108E]" />
          نشانی صفحه (لینک)
        </span>
        <button
          type="button"
          onClick={() => { touchedRef.current = false; onChange(previewSlug(name)); }}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black text-[#35108E] transition hover:bg-violet-50"
        >
          <RefreshCw size={12} />
          ساخت از روی نام
        </button>
      </label>

      <input
        type="text"
        dir="ltr"
        value={value}
        onChange={(e) => { touchedRef.current = true; onChange(previewSlug(e.target.value)); }}
        placeholder="مثلاً: my-product یا نام-فارسی"
        maxLength={70}
        className="w-full rounded-xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm text-[#18133D] placeholder:text-slate-400 focus:border-[#35108E] focus:outline-none transition-colors"
      />

      {/* پیش‌نمایش زندهٔ آدرس */}
      <div className="mt-2 flex items-center gap-1 overflow-x-auto rounded-xl border border-violet-100 bg-violet-50/50 px-3 py-2 text-xs" dir="ltr">
        <span className="shrink-0 font-bold text-slate-400">ravaj.app/{segment}/</span>
        <span className="font-black text-[#35108E]">{value || `${SEGMENT_LABEL[segment] ?? "آیتم"}-جدید`}</span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        می‌تونی فارسی یا انگلیسی بذاری؛ اگر خالی بماند، خودکار از روی نام ساخته می‌شود.
      </p>
    </div>
  );
}
