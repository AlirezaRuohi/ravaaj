import type { Metadata } from "next";
import Link from "next/link";
import { HandHeart, ShieldCheck, WalletCards, HeartHandshake } from "lucide-react";

export const metadata: Metadata = {
  title: "پرداخت امن | رواج",
  description: "شروع پرداخت از کیف پول، همراهی‌ها، نیازها یا خریدهای حرفه‌ای رواج؛ پرداخت نیازها فقط با روش تأییدشده انجام می‌شود.",
  robots: { index: false, follow: false, nocache: true },
};

const destinations = [
  {
    href: "/me?view=wallet",
    label: "شارژ کیف پول",
    description: "مبلغ شارژ را وارد کن و در مرحله بعد درگاه فعال را انتخاب کن.",
    icon: WalletCards,
  },
  {
    href: "/hamrahi",
    label: "همراهی‌ها",
    description: "یک همراهی و سطح حمایت را انتخاب کن و سپس روش پرداخت را مشخص کن.",
    icon: HandHeart,
  },
  {
    href: "/needs",
    label: "حمایت از نیازها",
    description: "یک نیاز را انتخاب کن. پرداخت واقعی آن، در صورت فعال بودن این قابلیت، با کارت‌به‌کارت و تأیید رسید انجام می‌شود.",
    icon: HeartHandshake,
  },
  {
    href: "/me/revenue",
    label: "خدمات حرفه‌ای",
    description: "پروموشن، اشتراک Pro و گزارش‌های قابل خرید Workspace را از مرکز درآمد مدیریت کن.",
    icon: ShieldCheck,
  },
];

export default function PaymentPage() {
  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-4 py-8">
      <section className="w-full max-w-3xl rounded-[2rem] border border-violet-100 bg-white p-6 shadow-xl shadow-violet-100/50 sm:p-9">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-3xl bg-violet-50 text-violet-700">
          <WalletCards className="h-8 w-8" />
        </div>
        <h1 className="mt-5 text-center text-2xl font-black text-slate-950 sm:text-3xl">
          پرداخت امن رواج
        </h1>
        <p className="mx-auto mt-3 max-w-xl text-center text-sm font-bold leading-7 text-slate-500">
          پرداخت باید از کیف پول، یک همراهی، یک نیاز یا یکی از خریدهای معتبر رواج شروع شود تا مبلغ و هدف آن مشخص باشد. حمایت مالی از نیازها فقط در صورت فعال بودن قابلیت و از مسیر کارت‌به‌کارت با بررسی واقعی واریز توسط ادمین انجام می‌شود. گزینه‌های پرداخت سایر بخش‌ها براساس تنظیمات هر بخش نمایش داده می‌شوند.
        </p>

        <div className="mx-auto mt-7 grid max-w-2xl gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {destinations.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group rounded-2xl border border-violet-100 bg-violet-50/40 p-4 text-right transition hover:-translate-y-1 hover:border-violet-300 hover:bg-white hover:shadow-lg"
            >
              <item.icon className="h-6 w-6 text-violet-700" />
              <h2 className="mt-3 text-sm font-black text-slate-900">{item.label}</h2>
              <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{item.description}</p>
            </Link>
          ))}
        </div>

        <div className="mt-6 flex items-start gap-2 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-bold leading-6 text-emerald-800">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            فهرست درگاه‌ها از تنظیمات مدیریت خوانده می‌شود. تا زمانی که Adapter یک درگاه واقعی فعال نشده باشد، آن روش قابل استفاده نیست. حمایت مالی از نیازها در این نسخه فقط از طریق کارت‌به‌کارتِ دارای تأیید بانکی قابل انجام است.
          </p>
        </div>
      </section>
    </main>
  );
}
