import Link from "next/link";
import type { HomePromotion, HomeTodayItem } from "@/lib/data/homepage-cms";

export default function HomeCmsHighlightsSection({
  todayItems,
  promotions,
}: {
  todayItems: HomeTodayItem[];
  promotions: HomePromotion[];
}) {
  if (!todayItems.length && !promotions.length) return null;
  return (
    <section dir="rtl" className="bg-transparent px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-[1900px] gap-5 lg:grid-cols-2">
        {todayItems.length ? (
          <div className="rounded-[28px] border border-violet-100 bg-white p-5 shadow-[0_18px_55px_rgba(76,45,145,0.08)]">
            <h2 className="text-xl font-black text-slate-950">
              منتخب‌های امروز
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              ترتیب این فهرست مستقیماً از صفحه «امروز و لانچ» پنل مدیریت می‌آید.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {todayItems.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="rounded-2xl border border-violet-100 bg-violet-50/60 p-4 transition hover:-translate-y-0.5 hover:bg-violet-50"
                >
                  <span className="text-[11px] font-black text-violet-700">
                    {item.label}
                  </span>
                  <span className="mt-2 block text-sm font-black text-slate-800">
                    {item.title}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
        {promotions.length ? (
          <div className="rounded-[28px] border border-amber-100 bg-white p-5 shadow-[0_18px_55px_rgba(120,80,20,0.07)]">
            <h2 className="text-xl font-black text-slate-950">
              پیشنهادهای فعال
            </h2>
            <p className="mt-2 text-sm font-semibold text-slate-500">
              پروموشن‌های فعال پنل بدون انتشار کدهای غیرفعال یا منقضی روی لندینگ
              نمایش داده می‌شوند.
            </p>
            <div className="mt-4 space-y-3">
              {promotions.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 p-4 transition hover:bg-amber-50"
                >
                  <span>
                    <span className="block text-sm font-black text-slate-800">
                      {item.title}
                    </span>
                    <span className="mt-1 block text-xs font-semibold leading-6 text-slate-500">
                      {item.description}
                    </span>
                  </span>
                  <span className="rounded-xl bg-white px-3 py-2 text-xs font-black text-amber-800">
                    {item.code
                      ? `${item.code}${item.valueLabel ? ` · ${item.valueLabel}` : ""}`
                      : item.valueLabel || "مشاهده"}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
