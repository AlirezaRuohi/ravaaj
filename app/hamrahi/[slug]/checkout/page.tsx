"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { ArrowLeft, CheckCircle2, CreditCard, Gift, ShieldCheck, WalletCards } from "lucide-react";
import { formatToman, getHamrahiBySlug } from "@/lib/ravaj-hamrahi";

const packageAmounts: Record<string, { title: string; amount: number }> = {
  bronze: { title: "همراهی سبک", amount: 190000 },
  silver: { title: "همراهی پیشنهادی", amount: 490000 },
  gold: { title: "همراهی ویژه", amount: 890000 },
  vip: { title: "همراهی اولین‌ها", amount: 1490000 },
};

function getInitialPackage() {
  if (typeof window === "undefined") return "silver";
  const value = new URLSearchParams(window.location.search).get("package") ?? "silver";
  return packageAmounts[value] ? value : "silver";
}

export default function HamrahiCheckoutPage() {
  const params = useParams<{ slug: string }>();
  const item = getHamrahiBySlug(params?.slug);
  const [packageId, setPackageId] = useState(getInitialPackage);
  const [paid, setPaid] = useState(false);
  const selectedPackage = packageAmounts[packageId] ?? packageAmounts.silver;
  const receiptNumber = useMemo(() => {
    if (!item) return "";
    return `RVJ-${item.slug.slice(0, 4).toUpperCase()}-${Date.now().toString().slice(-6)}`;
  }, [item?.slug]);

  if (!item) {
    return (
      <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-4 pt-28 text-slate-900 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
        <div className="mx-auto max-w-2xl rounded-[2rem] border border-violet-100 bg-white p-6 text-right shadow-[0_20px_70px_rgba(76,29,149,0.075)]">
          <span className="inline-flex rounded-full bg-slate-100 px-4 py-2 text-xs font-black text-slate-500">دعوت پیدا نشد</span>
          <h1 className="mt-4 text-2xl font-black text-slate-950">امکان پرداخت برای این دعوت وجود ندارد</h1>
          <p className="mt-3 text-sm font-bold leading-8 text-slate-500">لینک همراهی نامعتبر است یا این دعوت هنوز منتشر نشده است.</p>
          <Link href="/hamrahi" className="mt-5 inline-flex rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white">بازگشت به همراهی‌ها</Link>
        </div>
      </main>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-[#fbf9ff] px-3 pb-8 pt-[72px] text-slate-900 sm:px-4 md:px-6 md:pt-[88px] lg:px-8 xl:px-10 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
      <div className="mx-auto grid w-full max-w-6xl gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section className="rounded-[2rem] border border-violet-100 bg-white p-5 text-right shadow-[0_20px_70px_rgba(76,29,149,0.075)] md:p-7">
          <Link href={`/hamrahi/${item.slug}`} className="mb-5 inline-flex items-center gap-2 rounded-full bg-violet-50 px-4 py-2 text-xs font-black text-violet-700">
            <ArrowLeft className="h-4 w-4" />
            بازگشت به صفحه همراهی
          </Link>

          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-2 text-xs font-black text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            پرداخت داخل رواج
          </span>
          <h1 className="mt-4 text-2xl font-black leading-10 text-slate-950 md:text-3xl">همراهی با {item.title}</h1>
          <p className="mt-3 text-sm font-bold leading-8 text-slate-500">{item.description}</p>

          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {Object.entries(packageAmounts).map(([id, option]) => (
              <button
                key={id}
                type="button"
                onClick={() => setPackageId(id)}
                className={`rounded-[1.35rem] border p-4 text-right transition ${packageId === id ? "border-violet-300 bg-violet-50 text-violet-800" : "border-violet-100 bg-white text-slate-700 hover:bg-violet-50"}`}
              >
                <span className="block text-sm font-black">{option.title}</span>
                <span className="mt-2 block text-xl font-black">{formatToman(option.amount)}</span>
                <span className="mt-2 block text-xs font-bold leading-6 text-slate-500">هدیه همراهی: {item.gift}</span>
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-[1.5rem] border border-orange-100 bg-orange-50/70 p-4 text-xs font-bold leading-7 text-orange-800">
            همراهی با محصول در رواج سرمایه‌گذاری نیست و سود، سهم، مالکیت یا مشارکت در درآمد ایجاد نمی‌کند. شما در برابر پرداخت، یک امتیاز مشخص مثل تخفیف، اعتبار خرید، استفاده هدیه یا دسترسی زودتر دریافت می‌کنید.
          </div>
        </section>

        <aside className="h-fit rounded-[2rem] border border-violet-100 bg-white p-5 text-right shadow-[0_20px_70px_rgba(76,29,149,0.075)]">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black text-slate-400">خلاصه پرداخت</p>
              <h2 className="mt-1 text-lg font-black text-slate-950">{selectedPackage.title}</h2>
            </div>
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 text-violet-700">
              <WalletCards className="h-6 w-6" />
            </span>
          </div>

          <div className="space-y-3 rounded-[1.35rem] bg-violet-50/70 p-4 text-sm font-bold text-slate-600">
            <div className="flex items-center justify-between gap-3"><span>مبلغ</span><span className="font-black text-slate-950">{formatToman(selectedPackage.amount)}</span></div>
            <div className="flex items-center justify-between gap-3"><span>هدیه</span><span className="font-black text-slate-950">{item.gift}</span></div>
            <div className="flex items-center justify-between gap-3"><span>وضعیت</span><span className="font-black text-emerald-700">قابل پرداخت</span></div>
          </div>

          <button
            type="button"
            onClick={() => setPaid(true)}
            className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 py-3 text-sm font-black text-white shadow-[0_16px_34px_rgba(109,40,217,0.18)] transition hover:bg-violet-800"
          >
            <CreditCard className="h-5 w-5" />
            پرداخت و ثبت رسید
          </button>

          {paid ? (
            <div className="mt-5 rounded-[1.5rem] border border-emerald-100 bg-emerald-50 p-4 text-right">
              <div className="flex items-center gap-2 text-sm font-black text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                پرداخت تستی ثبت شد
              </div>
              <p className="mt-2 text-xs font-bold leading-6 text-emerald-800">شماره رسید: {receiptNumber}</p>
              <Link href="/me?view=supports" className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-xs font-black text-emerald-700">
                <Gift className="h-4 w-4" />
                مشاهده در حمایت‌های من
              </Link>
            </div>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
