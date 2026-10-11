import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Check, Compass, Crown, Gift, Info, Rocket, ShieldCheck, UsersRound } from "lucide-react";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";
import { PLUS_V2_PLANS, type PaidPlusV2PlanKey } from "@/lib/revenue/plus-v2-contract";

export const metadata: Metadata = {
  title: "پیش‌نمایش پلن‌های رواج پلاس",
  description: "نسخه آزمایشی طراحی پلن‌های کشف، رشد و اوج؛ هنوز امکان خرید وجود ندارد.",
  robots: { index: false, follow: false },
};

const tiers: Array<{
  key: PaidPlusV2PlanKey;
  icon: typeof Compass;
  accent: string;
  surface: string;
  ring: string;
  popular?: boolean;
  highlights: string[];
}> = [
  {
    key: "discover",
    icon: Compass,
    accent: "text-sky-700",
    surface: "bg-sky-50",
    ring: "border-sky-100",
    highlights: ["گفت‌وگوی زودهنگام با سازنده", "پیشنهادهای ویژه همکاران", "راهنمای انتخاب محصول؛ ماهی یک نیاز", "اعلان شخصی و بدون تبلیغات"],
  },
  {
    key: "growth",
    icon: Rocket,
    accent: "text-violet-700",
    surface: "bg-violet-50",
    ring: "border-violet-200",
    popular: true,
    highlights: ["سه عضو برای یک فضای کاری", "فرم واکنش و تحلیل پیشرفته", "یک بوست هفت‌روزه در ماه", "معرفی ماهانه و جلسه ۲۰ دقیقه‌ای"],
  },
  {
    key: "peak",
    icon: Crown,
    accent: "text-amber-700",
    surface: "bg-amber-50",
    ring: "border-amber-200",
    highlights: ["تمام مزایای کشف و رشد", "پنج عضو و رسانه بیشتر", "سه بوست و دو معرفی در ماه", "جلسه ۴۵ دقیقه‌ای و گزارش هفتگی"],
  },
];

function fa(value: number) {
  return value.toLocaleString("fa-IR");
}

export default function RawagPlusPreviewPage() {
  return (
    <>
      <RavajHeader />
      <main dir="rtl" lang="fa" className="min-h-dvh bg-[linear-gradient(180deg,#faf9ff_0%,#ffffff_36%,#faf9ff_100%)] text-right text-slate-950">
        <section className="mx-auto w-full max-w-7xl px-4 pb-10 pt-28 sm:px-6 sm:pt-32 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-bold text-violet-800">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> پیش‌نمایش طراحی؛ خرید غیرفعال
            </div>
            <h1 className="mt-6 text-3xl font-black leading-relaxed tracking-tight text-slate-950 sm:text-4xl">
              رواج پلاس، متناسب با کاری که می‌خواهی انجام بدهی
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base leading-8 text-slate-600">
              برای پیدا کردن محصول، معرفی بهتر آن یا مدیریت یک تیم، انتخاب مناسب خودت را بشناس. این صفحه فقط برای بررسی طراحی و امکانات است؛ قیمت‌ها و خرید پس از تکمیل فنی فعال می‌شوند.
            </p>
          </div>

          <div className="mt-11 grid gap-5 lg:grid-cols-3 lg:items-stretch" aria-label="مقایسه پلن‌های پولی رواج پلاس">
            {tiers.map((tier) => {
              const plan = PLUS_V2_PLANS[tier.key];
              const Icon = tier.icon;
              return (
                <article key={tier.key} aria-labelledby={`tier-${tier.key}`} className={`flex min-w-0 flex-col rounded-[28px] border bg-white p-5 shadow-[0_12px_40px_rgba(62,36,114,0.055)] sm:p-7 ${tier.ring} ${tier.popular ? "ring-2 ring-violet-200" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <span className={`inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${tier.surface} ${tier.accent}`}>
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    {tier.popular ? <span className="rounded-full bg-violet-700 px-3 py-1.5 text-xs font-bold text-white">برای سازندگان</span> : null}
                  </div>
                  <h2 id={`tier-${tier.key}`} className="mt-5 text-2xl font-black text-slate-950">{plan.name}</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">{plan.audience}</p>
                  <p className="mt-3 min-h-16 text-sm leading-7 text-slate-600">{plan.description}</p>
                  <div className="my-6 h-px bg-slate-100" aria-hidden="true" />
                  <ul className="flex-1 space-y-4">
                    {tier.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-3 text-sm font-medium leading-7 text-slate-700">
                        <Check className={`mt-1 h-4 w-4 shrink-0 ${tier.accent}`} aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                  <a href="#compare" className="mt-8 inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-bold text-violet-800 no-underline transition-colors hover:border-violet-300 hover:bg-violet-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600 motion-reduce:transition-none">
                    مشاهده جزئیات سهمیه‌ها <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </a>
                </article>
              );
            })}
          </div>

          <div className="mt-7 flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600">
            <Info className="mt-1 h-5 w-5 shrink-0 text-violet-700" aria-hidden="true" />
            <p>کشف و رشد مستقل‌اند. خرید رشد به‌تنهایی مزایای مخصوص کشف را فعال نمی‌کند؛ اوج هر دو مجموعه را با ظرفیت بیشتر دارد.</p>
          </div>
        </section>

        <section id="compare" aria-labelledby="compare-title" className="scroll-mt-28 border-y border-violet-100 bg-white px-4 py-12 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="flex items-center gap-3">
              <UsersRound className="h-6 w-6 text-violet-700" aria-hidden="true" />
              <h2 id="compare-title" className="text-2xl font-black">ظرفیت هر پلن چقدر است؟</h2>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-600">هر پلن یک فضای کاری دارد. تعداد اعضا شامل مالک است و فضای رسانه میان اعضای همان فضا مشترک می‌ماند.</p>
            <div className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {(["free", "discover", "growth", "peak"] as const).map((key) => {
                const plan = PLUS_V2_PLANS[key];
                return (
                  <article key={key} className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
                    <h3 className="text-lg font-black text-slate-900">{plan.name}</h3>
                    <dl className="mt-5 space-y-4 text-sm">
                      <div className="flex items-center justify-between gap-3"><dt className="text-slate-600">اعضا</dt><dd className="font-black tabular-nums">{fa(plan.memberLimit)} نفر</dd></div>
                      <div className="flex items-center justify-between gap-3"><dt className="text-slate-600">رسانه هر محتوا</dt><dd className="font-black tabular-nums">{fa(plan.mediaMiBPerContent)} مگابایت</dd></div>
                      <div className="flex items-center justify-between gap-3"><dt className="text-slate-600">کل فضای فایل</dt><dd className="font-black tabular-nums">{plan.workspaceStorageMiB >= 1024 ? `${fa(plan.workspaceStorageMiB / 1024)} گیگابایت` : `${fa(plan.workspaceStorageMiB)} مگابایت`}</dd></div>
                      <div className="flex items-center justify-between gap-3"><dt className="text-slate-600">بوست هفت‌روزه ماهانه</dt><dd className="font-black tabular-nums">{fa(plan.workspace.sevenDayBoostsPerMonth)}</dd></div>
                    </dl>
                  </article>
                );
              })}
            </div>
            <div className="mt-8 flex flex-wrap items-center gap-4 rounded-2xl border border-violet-100 bg-violet-50/60 p-5">
              <Gift className="h-6 w-6 shrink-0 text-violet-700" aria-hidden="true" />
              <p className="min-w-0 flex-1 text-sm leading-7 text-slate-700">اطلاعات این پیش‌نمایش پیشنهادی‌اند. امکانات فعلی حساب‌ها و اشتراک‌های قبلی رواج با این صفحه تغییر نمی‌کنند.</p>
              <Link href="/" className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl bg-violet-700 px-5 py-2 text-sm font-bold text-white no-underline hover:bg-violet-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-500">
                بازگشت به رواج
              </Link>
            </div>
          </div>
        </section>
      </main>
      <RavajFooter />
    </>
  );
}
