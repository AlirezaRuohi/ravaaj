import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  Bell,
  CalendarDays,
  Check,
  ChevronLeft,
  Cookie,
  Database,
  Eye,
  FileText,
  Gauge,
  Headphones,
  Lock,
  Mail,
  Pencil,
  Settings,
  Share2,
  ShieldCheck,
  Star,
  Target,
  Trash2,
  User,
  UserRoundCheck,
  UsersRound,
} from "lucide-react";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const images = {
  hero: "/images/privacy/privacy-hero.webp",
  usage: "/images/privacy/privacy-usage.webp",
  cookies: "/images/privacy/privacy-cookies.webp",
  security: "/images/privacy/privacy-security.webp",
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "حریم خصوصی رواج",
  description:
    "توضیح شفاف درباره داده‌های جمع‌آوری‌شده، شیوه استفاده، اشتراک‌گذاری، امنیت، کوکی‌ها و حقوق کاربران در رواج.",
  inLanguage: "fa-IR",
  isPartOf: {
    "@type": "WebSite",
    name: "رواج",
  },
  dateModified: "2026-06-14",
};

type IconCard = {
  title: string;
  description: string;
  icon: LucideIcon;
  tone: "purple" | "orange" | "green";
  items: string[];
};

const dataCards: IconCard[] = [
  {
    title: "اطلاعات حساب",
    description: "اطلاعاتی که برای شناسایی و مدیریت حساب ارائه می‌کنید.",
    icon: User,
    tone: "purple",
    items: ["نام و نام خانوادگی", "ایمیل و شماره تلفن", "نام کاربری و رمز عبور"],
  },
  {
    title: "اطلاعات استفاده",
    description: "داده‌هایی درباره نحوه استفاده شما از خدمات رواج.",
    icon: Gauge,
    tone: "green",
    items: ["محصولات مشاهده‌شده", "تعاملات و کلیک‌ها", "سوابق سفارش و پرداخت"],
  },
  {
    title: "اطلاعات ارتباطی",
    description: "اطلاعاتی که برای ارتباط با شما دریافت می‌کنیم.",
    icon: Mail,
    tone: "orange",
    items: ["پیام‌ها و درخواست‌ها", "پشتیبانی و بازخورد", "برنامه و اعلان‌ها"],
  },
  {
    title: "اطلاعات فنی",
    description: "اطلاعاتی فنی برای بهبود تجربه شما و ارائه خدمات بهتر.",
    icon: Settings,
    tone: "purple",
    items: ["نوع دستگاه و سیستم‌عامل", "IP و موقعیت تقریبی", "لاگ‌ها و خطاهای فنی"],
  },
];

const usageSteps = [
  {
    title: "بهبود تجربه کاربری",
    text: "شخصی‌سازی خدمات و پیشنهاد محصولات و محتوای مرتبط.",
  },
  {
    title: "ارتباط با شما",
    text: "پاسخ به پیام‌ها، پشتیبانی و ارسال اطلاعیه‌های مهم.",
  },
  {
    title: "امنیت و جلوگیری از سوءاستفاده",
    text: "حفاظت از حساب شما و شناسایی رفتارهای مشکوک یا تقلبی.",
  },
  {
    title: "تحلیل و توسعه محصول",
    text: "تحلیل رفتار کاربران برای بهبود عملکرد و توسعه خدمات.",
  },
];

const rights = [
  { title: "دسترسی", text: "مشاهده اطلاعات خود در رواج", icon: Eye },
  { title: "حذف", text: "درخواست حذف دائمی اطلاعات حساب", icon: Trash2 },
  { title: "ویرایش", text: "به‌روزرسانی اطلاعات شخصی خود", icon: Pencil },
  { title: "مدیریت اعلان‌ها", text: "تنظیم نوع و نحوه دریافت اعلان‌ها و ایمیل‌ها", icon: Bell },
];

const securityItems = [
  { title: "رمزنگاری", text: "نگهداری امن داده‌های حساس" },
  { title: "پایش مداوم", text: "بررسی و رصد رویدادهای امنیتی به صورت ۲۴/۷" },
  { title: "دسترسی محدود", text: "فقط افراد مجاز به اطلاعات دسترسی دارند" },
  { title: "رویه‌های منظم", text: "تهیه و اجرای دستورالعمل‌های امنیتی" },
];

const toneClasses = {
  purple: "bg-violet-50 text-violet-700 ring-violet-100",
  orange: "bg-amber-50 text-amber-600 ring-amber-100",
  green: "bg-emerald-50 text-emerald-600 ring-emerald-100",
};

function Badge({ children, icon: Icon }: { children: ReactNode; icon: LucideIcon }) {
  return (
    <span className="group inline-flex cursor-pointer items-center gap-1.5 rounded-2xl border border-violet-100 bg-white/85 px-3 py-2 text-xs font-semibold text-slate-700 shadow-sm shadow-violet-100/60 backdrop-blur transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50/70 hover:shadow-lg hover:shadow-violet-100 sm:gap-2 sm:px-4 sm:text-sm">
      <Icon className="h-4 w-4 text-violet-600 transition duration-300 group-hover:scale-110 group-hover:rotate-6" aria-hidden="true" />
      {children}
    </span>
  );
}

function SectionHeader({
  title,
  icon: Icon,
  align = "right",
}: {
  title: string;
  icon?: LucideIcon;
  align?: "right" | "center";
}) {
  return (
    <div className={`group mb-4 flex items-center gap-2.5 sm:mb-6 sm:gap-3 xl:mb-7 ${align === "center" ? "justify-center" : "justify-start"}`}>
      {Icon ? (
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700 shadow-sm shadow-violet-100 transition duration-300 group-hover:scale-110 group-hover:rotate-3 sm:h-10 sm:w-10">
          <Icon className="h-[18px] w-[18px] sm:h-5 sm:w-5" aria-hidden="true" />
        </span>
      ) : null}
      <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl md:text-3xl">{title}</h2>
    </div>
  );
}

export default function PrivacyPage() {
  return (
    <main lang="fa" dir="rtl" className="overflow-hidden text-right [direction:rtl]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="relative isolate px-4 pb-8 pt-20 sm:px-6 sm:pb-10 sm:pt-20 lg:px-8 lg:pt-24 xl:pt-20">
        <div className="absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(circle_at_20%_15%,rgba(124,58,237,0.14),transparent_34%),radial-gradient(circle_at_76%_12%,rgba(245,158,11,0.12),transparent_28%)]" />
        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:[direction:ltr]">
          <div dir="rtl" className="order-2 lg:order-1">
            <div className="relative mx-auto max-w-[18rem] sm:max-w-md lg:max-w-[25rem] xl:max-w-xl">
              <Image
                src={images.hero}
                alt="تصویرسازی سه‌بعدی سپر، قفل و سند برای صفحه حریم خصوصی رواج"
                width={720}
                height={540}
                priority
                className="h-auto w-full object-contain drop-shadow-[0_20px_45px_rgba(109,40,217,0.18)] sm:drop-shadow-[0_28px_60px_rgba(109,40,217,0.20)]"
              />
            </div>
          </div>

          <div dir="rtl" className="order-1 min-w-0 text-center lg:order-2 lg:text-right">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-violet-100/80 px-3 py-2 text-xs font-bold text-violet-700 ring-1 ring-violet-200 sm:mb-5 sm:px-4 sm:text-sm">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              سیاست حفظ حریم خصوصی
            </div>
            <h1 className="text-3xl font-black leading-tight tracking-tight text-slate-950 sm:text-4xl md:text-5xl lg:text-[3.5rem] xl:text-6xl">
              حریم خصوصی <span className="text-violet-700">رواج</span>
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-sm leading-7 text-slate-600 sm:mt-6 sm:text-base md:text-lg md:leading-8 lg:mx-0">
              ما متعهدیم از اطلاعات کاربران، سازنده‌ها و همراهان رواج با شفافیت و دقت محافظت کنیم. در این صفحه توضیح می‌دهیم چه داده‌هایی جمع‌آوری می‌شود، چگونه استفاده می‌شود و چه انتخاب‌هایی در اختیار شماست.
            </p>

            <div className="mt-6 flex flex-wrap justify-center gap-2.5 sm:mt-8 sm:gap-3 lg:justify-start">
              <Badge icon={CalendarDays}>آخرین به‌روزرسانی: ۲۴ خرداد ۱۴۰۵</Badge>
              <Badge icon={Database}>داده‌های جمع‌آوری‌شده</Badge>
              <Badge icon={Target}>نحوه استفاده از اطلاعات</Badge>
              <Badge icon={UserRoundCheck}>حقوق و انتخاب‌های شما</Badge>
            </div>

            <div className="mt-6 flex flex-col justify-center gap-3 sm:mt-8 sm:flex-row sm:flex-wrap lg:justify-start">
              <Link
                href="#summary"
                className="group inline-flex min-w-[11.5rem] cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:bg-violet-800 hover:shadow-2xl hover:shadow-violet-200 focus:outline-none focus:ring-4 focus:ring-violet-200"
              >
                نسخه خلاصه
                <FileText className="h-5 w-5 transition duration-300 group-hover:rotate-6 group-hover:scale-110" aria-hidden="true" />
              </Link>
              <Link
                href="/contact"
                className="group inline-flex min-w-[11.5rem] cursor-pointer items-center justify-center gap-2 rounded-2xl border border-amber-300 bg-white px-6 py-3.5 text-sm font-extrabold text-amber-600 shadow-sm transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:border-amber-400 hover:bg-amber-50 hover:shadow-lg hover:shadow-amber-100 focus:outline-none focus:ring-4 focus:ring-amber-100"
              >
                تماس با ما
                <Headphones className="h-5 w-5 transition duration-300 group-hover:-rotate-6 group-hover:scale-110" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="summary" className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-[1.5rem] border border-violet-100 bg-white/90 px-4 py-4 shadow-xl shadow-violet-100/50 backdrop-blur sm:rounded-[1.75rem] md:px-6 md:py-5">
          <div className="mb-3 flex items-center justify-start gap-2.5 sm:mb-4 sm:gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-amber-50 text-amber-500 ring-1 ring-amber-100">
              <Star className="h-5 w-5 fill-current" aria-hidden="true" />
            </span>
            <h2 className="text-lg font-black tracking-tight text-slate-950 sm:text-xl md:text-2xl">
              خلاصه کوتاه
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:gap-0">
            {[
              {
                text: "ما اطلاعات شما را جمع‌آوری و به صورت امن نگهداری می‌کنیم.",
                icon: Lock,
              },
              {
                text: "از اطلاعات فقط برای ارائه و بهبود خدمات استفاده می‌کنیم.",
                icon: Target,
              },
              {
                text: "اطلاعات شما را نمی‌فروشیم و تنها در موارد قانونی به اشتراک می‌گذاریم.",
                icon: UsersRound,
              },
              {
                text: "شما همیشه کنترل اطلاعات خود را دارید و می‌توانید انتخاب کنید.",
                icon: UserRoundCheck,
              },
            ].map((item, index) => (
              <article
                key={item.text}
                className={`group flex cursor-pointer items-center gap-3 rounded-2xl bg-violet-50/35 px-3 py-3.5 transition duration-300 hover:bg-violet-50/70 sm:gap-4 sm:px-4 xl:min-h-[92px] xl:rounded-none xl:bg-transparent xl:px-3 xl:py-4 ${
                  index === 0 ? "" : "xl:border-r xl:border-violet-100"
                }`}
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white text-violet-700 shadow-md shadow-violet-100 ring-1 ring-violet-100 transition duration-300 group-hover:scale-110 group-hover:rotate-3 group-hover:shadow-lg group-hover:shadow-violet-100 sm:h-12 sm:w-12 xl:h-14 xl:w-14">
                  <item.icon className="h-6 w-6 transition duration-300 group-hover:scale-110 xl:h-7 xl:w-7" aria-hidden="true" />
                </span>
                <p className="text-xs font-bold leading-6 text-slate-600 sm:text-sm sm:leading-7">
                  {item.text}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto max-w-7xl">
          <SectionHeader title="چه اطلاعاتی جمع‌آوری می‌کنیم؟" align="center" />
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {dataCards.map((card) => (
              <article
                key={card.title}
                dir="rtl"
                className="group cursor-pointer rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-lg shadow-violet-100/50 transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-2xl hover:shadow-violet-100 sm:rounded-[1.75rem] sm:p-5 lg:p-6"
              >
                <div className="mb-4 flex items-start justify-start gap-3 sm:mb-6 sm:gap-4">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl shadow-sm ring-1 transition duration-300 group-hover:scale-110 group-hover:rotate-3 sm:h-14 sm:w-14 ${toneClasses[card.tone]}`}>
                    <card.icon className="h-5 w-5 transition duration-300 group-hover:scale-110 sm:h-7 sm:w-7" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 text-right">
                    <h3 className="text-lg font-black text-slate-950 sm:text-xl">{card.title}</h3>
                    <p className="mt-2 text-xs leading-6 text-slate-500 sm:mt-3 sm:text-sm sm:leading-7">{card.description}</p>
                  </div>
                </div>
                <ul className="space-y-2.5 text-xs font-semibold text-slate-600 sm:space-y-3 sm:text-sm">
                  {card.items.map((item) => (
                    <li key={item} className="flex items-center gap-3">
                      <span className="h-1.5 w-1.5 rounded-full bg-violet-500" />
                      {item}
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-stretch gap-5 lg:grid-cols-[1.08fr_0.92fr] lg:gap-6 lg:[direction:ltr]">
          <article className="flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-violet-100 bg-gradient-to-br from-violet-50/80 via-white to-violet-50/40 p-4 shadow-xl shadow-violet-100/50 sm:rounded-[2rem] sm:p-5 md:p-6 lg:p-6 xl:p-7">
            <h2 className="mb-4 text-center text-xl font-black tracking-tight text-slate-950 sm:text-2xl md:text-right xl:whitespace-nowrap xl:text-[1.9rem]">
              چگونه از اطلاعات استفاده می‌کنیم؟
            </h2>

            <div className="grid flex-1 items-center gap-4 sm:grid-cols-[0.72fr_1.28fr] sm:gap-5 sm:[direction:ltr]">
              <div className="relative order-2 flex items-center justify-center sm:order-1">
                <Image
                  src={images.usage}
                  alt="تصویرسازی چک‌لیست برای نحوه استفاده از اطلاعات در رواج"
                  width={420}
                  height={420}
                  className="h-auto w-full max-w-[210px] object-contain drop-shadow-[0_18px_40px_rgba(109,40,217,0.14)] sm:max-w-[235px] md:max-w-[250px] xl:max-w-[285px]"
                />
              </div>

              <div dir="rtl" className="order-1 flex h-full flex-col sm:order-2">
                <div className="flex h-full flex-col justify-center gap-3 lg:justify-between">
                  {usageSteps.map((step, index) => (
                    <div key={step.title} className="group flex cursor-pointer items-start gap-3 rounded-2xl px-1 py-1.5 transition duration-300 hover:bg-white/70 sm:py-1">
                      <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full bg-violet-700 text-sm font-black text-white shadow-lg shadow-violet-200 transition duration-300 group-hover:scale-110 group-hover:shadow-xl group-hover:shadow-violet-200">
                        {index + 1}
                      </span>
                      <div>
                        <h3 className="text-base font-black text-slate-900 sm:text-[1.05rem]">
                          {step.title}
                        </h3>
                        <p className="mt-1 text-xs leading-6 text-slate-500 sm:text-sm">
                          {step.text}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>

          <article dir="rtl" className="flex h-full flex-col rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-xl shadow-violet-100/50 sm:rounded-[2rem] sm:p-5 lg:p-5 xl:p-6">
            <SectionHeader title="اشتراک‌گذاری اطلاعات" icon={Share2} />
            <p className="text-xs leading-7 text-slate-600 sm:text-sm sm:leading-8">
              ما اطلاعات شخصی شما را نمی‌فروشیم. انتقال اطلاعات فقط در موارد محدود و شفاف انجام می‌شود:
            </p>
            <ul className="mt-5 flex-1 space-y-3 sm:mt-6 sm:space-y-4">
              {[
                "ارائه‌دهندگان خدمات مورد اعتماد مانند پرداخت و میزبانی",
                "مطابق با قانون یا درخواست مراجع قانونی",
                "با رضایت شما و برای اهداف مشخص",
              ].map((item) => (
                <li key={item} className="group flex cursor-pointer items-center gap-3 rounded-2xl bg-violet-50/75 px-3 py-3 text-xs font-bold text-slate-700 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-100/70 sm:px-4 sm:py-4 sm:text-sm">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-violet-700 transition duration-300 group-hover:scale-110 group-hover:rotate-6" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-5 flex items-center gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-3 text-xs font-extrabold text-slate-700 sm:mt-6 sm:px-4 sm:text-sm">
              <ShieldCheck className="h-6 w-6 shrink-0 text-violet-700" aria-hidden="true" />
              تمام شرکای ما موظف به رعایت حریم خصوصی شما هستند.
            </div>
          </article>
        </div>
      </section>

      <section className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-stretch gap-5 lg:grid-cols-[0.94fr_1.06fr] lg:[direction:ltr] xl:grid-cols-[0.9fr_1.1fr]">
          <article className="grid h-full overflow-hidden rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-xl shadow-violet-100/50 sm:rounded-[2rem] sm:p-5 lg:grid-cols-[160px_1fr] lg:items-center lg:gap-5 lg:p-5 lg:[direction:ltr] xl:grid-cols-[0.62fr_1.38fr] xl:gap-4 xl:p-6">
            <div className="order-2 mt-4 flex items-center justify-center lg:order-1 lg:mt-0 lg:h-full lg:justify-center">
              <Image
                src={images.cookies}
                alt="تصویرسازی کوکی برای کوکی‌ها و داده‌های فنی رواج"
                width={360}
                height={360}
                className="h-auto w-full max-w-[110px] object-contain drop-shadow-[0_14px_28px_rgba(109,40,217,0.12)] sm:max-w-[130px] lg:max-w-[138px] xl:max-w-[185px]"
              />
            </div>

            <div dir="rtl" className="order-1 flex h-full min-w-0 flex-col lg:order-2">
              <div className="mb-3 flex items-center justify-start gap-2.5 sm:mb-4 xl:mb-6">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-violet-100 text-violet-700 shadow-sm shadow-violet-100 transition duration-300 hover:scale-110 hover:rotate-3 sm:h-10 sm:w-10">
                  <Cookie className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="whitespace-nowrap text-[1.28rem] font-black tracking-tight text-slate-950 sm:text-2xl lg:text-[1.3rem] xl:text-3xl">
                  کوکی‌ها و داده‌های فنی
                </h2>
              </div>

              <p className="text-xs leading-6 text-slate-600 sm:text-sm sm:leading-7">
                ما از کوکی‌ها و فناوری‌های مشابه برای بهبود تجربه شما استفاده می‌کنیم.
              </p>

              <ul className="mt-3 space-y-2 sm:mt-4">
                {["به خاطر سپردن تنظیمات و ترجیحات شما", "تحلیل عملکرد سایت و رفع مشکلات", "ارائه محتوای هوشمندتر"].map((item) => (
                  <li key={item} className="group flex cursor-pointer items-center gap-2.5 rounded-2xl bg-violet-50/80 px-3 py-2 text-xs font-bold text-slate-600 transition duration-300 hover:-translate-y-0.5 hover:bg-violet-100/80 sm:gap-3 sm:px-4 sm:text-sm">
                    <Check className="h-5 w-5 shrink-0 rounded-full bg-violet-100 p-1 text-violet-700 transition duration-300 group-hover:scale-110" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>

              <Link
                href="/privacy"
                className="group mt-3 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 py-2.5 text-xs font-extrabold text-violet-700 shadow-sm transition duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 sm:mt-4 sm:px-5 sm:py-3 sm:text-sm xl:py-3.5"
              >
                مدیریت تنظیمات کوکی‌ها
                <ChevronLeft className="h-5 w-5 transition duration-300 group-hover:-translate-x-1" aria-hidden="true" />
              </Link>
            </div>
          </article>

          <article dir="rtl" className="flex h-full flex-col rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-xl shadow-violet-100/50 sm:rounded-[2rem] sm:p-5 md:p-6">
            <SectionHeader title="حقوق و انتخاب‌های شما" icon={User} />
            <p className="text-xs leading-6 text-slate-600 sm:text-sm lg:leading-6 xl:leading-7">شما کنترل اطلاعات خود را در دست دارید.</p>
            <div className="mt-4 grid flex-1 content-start gap-3 grid-cols-2 xl:grid-cols-4 sm:mt-5 lg:gap-3 xl:gap-3">
              {rights.map((right) => (
                <div key={right.title} className="group cursor-pointer rounded-2xl border border-violet-100 bg-gradient-to-br from-white to-violet-50/70 px-3 py-3 text-center transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-100 sm:rounded-3xl sm:px-4 sm:py-4 lg:min-h-[122px] xl:min-h-0 xl:py-5">
                  <right.icon className="mx-auto h-6 w-6 text-violet-700 transition duration-300 group-hover:scale-110 group-hover:rotate-3 xl:h-7 xl:w-7" aria-hidden="true" />
                  <h3 className="mt-2.5 text-sm font-black text-slate-900 sm:text-base xl:mt-4">{right.title}</h3>
                  <p className="mt-1 text-[11px] font-semibold leading-5 text-slate-500 sm:text-xs lg:leading-5 xl:mt-2 xl:leading-6">{right.text}</p>
                </div>
              ))}
            </div>
            <Link href="/privacy" className="group mt-3 inline-flex cursor-pointer items-center gap-2 self-start text-xs font-extrabold text-violet-700 transition hover:text-violet-800 sm:text-sm xl:mt-4">
              مشاهده راهنمای کامل حقوق کاربران
              <ChevronLeft className="h-5 w-5 transition duration-300 group-hover:-translate-x-1" aria-hidden="true" />
            </Link>
          </article>
        </div>
      </section>

      <section className="px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto grid max-w-7xl items-stretch gap-5 xl:grid-cols-[1.35fr_0.65fr] xl:[direction:ltr]">
          <article
            dir="rtl"
            className="relative isolate overflow-hidden rounded-[1.5rem] bg-gradient-to-br from-violet-950 via-violet-700 to-purple-700 p-4 text-white shadow-2xl shadow-violet-200 sm:rounded-[1.75rem] sm:p-5 md:p-6 lg:min-h-[250px] xl:min-h-[270px]"
          >
            <div className="absolute -right-24 -top-24 h-64 w-64 rounded-full bg-white/10 blur-3xl" />
            <div className="absolute -bottom-28 left-0 h-72 w-72 rounded-full bg-fuchsia-300/20 blur-3xl" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_34%,rgba(255,255,255,0.18),transparent_30%),radial-gradient(circle_at_20%_92%,rgba(255,255,255,0.10),transparent_34%)]" />

            <div className="relative z-10 grid h-full items-center gap-4 sm:grid-cols-[150px_1fr] sm:[direction:rtl] md:grid-cols-[170px_1fr] lg:grid-cols-[190px_1fr] xl:grid-cols-[210px_1fr]">
              <div className="flex justify-center md:justify-start">
                <Image
                  src={images.security}
                  alt="تصویرسازی سپر و قفل برای امنیت اطلاعات رواج"
                  width={280}
                  height={280}
                  className="h-auto w-28 object-contain drop-shadow-2xl sm:w-32 md:w-40 lg:w-44 xl:w-48"
                />
              </div>

              <div className="min-w-0 text-center sm:text-right">
                <div className="inline-flex max-w-full items-center gap-2 rounded-2xl bg-white/10 px-3 py-2 ring-1 ring-white/20 backdrop-blur sm:px-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/15 text-amber-300 ring-1 ring-white/20">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-black tracking-tight sm:text-xl md:text-2xl">
                    امنیت اطلاعات
                  </h2>
                </div>

                <p className="mx-auto mt-3 max-w-2xl text-xs font-semibold leading-6 text-violet-50 sm:text-sm sm:leading-7 md:mx-0">
                  ما از استانداردهای امنیتی پیشرفته برای محافظت از اطلاعات شما
                  استفاده می‌کنیم.
                </p>

                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {securityItems.map((item) => (
                    <div
                      key={item.title}
                      className="group cursor-pointer rounded-2xl bg-white/10 px-2.5 py-3 text-center ring-1 ring-white/20 backdrop-blur transition duration-300 hover:-translate-y-1 hover:bg-white/15 sm:px-3 lg:min-h-[112px]"
                    >
                      <span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-white/10 text-white ring-1 ring-white/20 transition duration-300 group-hover:scale-110 group-hover:rotate-6">
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <h3 className="mt-2 text-xs font-black leading-5 text-white sm:text-sm sm:leading-6">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-[10px] font-medium leading-4 text-violet-100/75 sm:text-[11px] sm:leading-5">
                        {item.text}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </article>

          <article
            dir="rtl"
            className="relative overflow-hidden rounded-[1.5rem] border border-violet-100 bg-white p-4 shadow-xl shadow-violet-100/50 sm:rounded-[1.75rem] sm:p-5 md:p-6 xl:min-h-[270px]"
          >
            <div className="absolute left-0 top-0 h-24 w-24 rounded-full bg-violet-100/70 blur-3xl" />
            <div className="relative">
              <div className="mb-5 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-100 text-violet-700 shadow-sm shadow-violet-100">
                  <Database className="h-5 w-5" aria-hidden="true" />
                </span>
                <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                  مدت نگهداری اطلاعات
                </h2>
              </div>
              <p className="text-xs font-medium leading-6 text-slate-600 sm:text-sm sm:leading-7">
                ما اطلاعات شما را فقط تا زمانی نگهداری می‌کنیم که برای اهداف
                ذکرشده ضروری باشد یا تا زمانی که قانون الزام کند. پس از آن،
                اطلاعات به‌صورت امن حذف یا ناشناس می‌شود.
              </p>
              <div className="group mt-4 flex cursor-pointer items-center gap-2 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-3 text-xs font-extrabold leading-6 text-violet-800 transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg hover:shadow-violet-100 sm:mt-5 sm:p-3.5 sm:text-sm sm:leading-7">
                <Lock className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>
                  حفظ، حذف یا ناشناس‌سازی بر اساس نوع داده و قوانین مربوطه انجام
                  می‌شود.
                </span>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section className="px-4 pb-12 pt-6 sm:px-6 sm:pb-16 lg:px-8">
        <div className="mx-auto max-w-7xl rounded-[1.5rem] border border-violet-100 bg-white p-5 text-center shadow-xl shadow-violet-100/50 sm:rounded-[2rem] sm:p-6 md:p-8">
          <h2 className="text-xl font-black text-slate-950 sm:text-2xl">سؤال یا درخواست حریم خصوصی دارید؟</h2>
          <p className="mx-auto mt-3 max-w-2xl text-xs leading-7 text-slate-600 sm:mt-4 sm:text-sm sm:leading-8">
            برای دریافت اطلاعات بیشتر، ثبت درخواست حذف یا اصلاح اطلاعات، با تیم پشتیبانی رواج در ارتباط باشید.
          </p>
          <Link
            href="/contact"
            className="group mt-7 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-3.5 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:scale-[1.02] hover:bg-violet-800 hover:shadow-2xl hover:shadow-violet-200"
          >
            ارتباط با پشتیبانی
            <Headphones className="h-5 w-5 transition duration-300 group-hover:-rotate-6 group-hover:scale-110" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </main>
  );
}
