import type { Metadata } from "next";
import Link from "next/link";
import { HandHeart, Lightbulb, PackageSearch, ShieldCheck, WalletCards } from "lucide-react";

export const metadata: Metadata = {
  title: "پرداخت آزمایشی | رواج",
  description: "پرداخت آزمایشی رواج فقط از سفارش معتبر محصول، نیاز یا همراهی آغاز می‌شود.",
  robots: { index: false, follow: false, nocache: true },
};

const destinations = [
  { href: "/hamrahi", label: "همراهی‌ها", description: "انتخاب هدیه و آزمودن چرخه کامل سفارش", icon: HandHeart },
  { href: "/needs", label: "نیازها", description: "ثبت تمایل واقعی کاربر به پرداخت آزمایشی", icon: Lightbulb },
  { href: "/products", label: "محصولات", description: "مشاهده محصولات منتشرشده رواج", icon: PackageSearch },
];

export default function PaymentPage() {
  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-4 py-8">
      <section className="w-full max-w-3xl rounded-[2rem] border border-violet-100 bg-white p-6 shadow-xl shadow-violet-100/50 sm:p-9">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-violet-50 text-violet-700"><WalletCards className="h-8 w-8" /></div>
        <h1 className="mt-5 text-center text-2xl font-black text-slate-950 sm:text-3xl">پرداخت آزمایشی رواج</h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm font-bold leading-7 text-slate-500">برای حفظ صحت داده‌ها، پرداخت بدون سفارش معتبر ساخته نمی‌شود. از یکی از بخش‌های زیر یک مورد واقعی را انتخاب کن؛ سپس فقط درگاه‌هایی که ادمین برای حساب تو فعال کرده نمایش داده می‌شوند.</p>

        <div className="mt-7 grid gap-3 sm:grid-cols-3">
          {destinations.map((item) => <Link key={item.href} href={item.href} className="group rounded-2xl border border-violet-100 bg-violet-50/40 p-4 text-right transition hover:-translate-y-1 hover:border-violet-300 hover:bg-white hover:shadow-lg"><item.icon className="h-6 w-6 text-violet-700" /><h2 className="mt-3 text-sm font-black text-slate-900">{item.label}</h2><p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.description}</p></Link>)}
        </div>

        <div className="mt-6 flex items-start gap-2 rounded-2xl border border-amber-100 bg-amber-50 px-4 py-3 text-xs font-bold leading-6 text-amber-800"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><p>پرداخت آزمایشی هیچ جابه‌جایی بانکی ندارد، اما برای تست کامل روی سفارش، ظرفیت، آمار و اعلان‌های آزمایشی اثر می‌گذارد.</p></div>
      </section>
    </main>
  );
}
