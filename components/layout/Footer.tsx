"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import ServiceStatusBadge from "@/components/status/ServiceStatusBadge";
import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  Code2,
  Globe2,
  Layers3,
  Mail,
  Plus,
  Rocket,
  Send,
  Sparkles,
  UsersRound,
} from "lucide-react";

// تصویر بک‌گراند CTA فوتر را در این مسیر قرار بده:
const FOOTER_CTA_BACKGROUND_IMAGE = "/images/footer/ravaj-footer-cta-bg.webp";

// تصویر CTA همراهی را در این مسیر قرار بده:
const HAMRAHI_CTA_IMAGE = "/images/hamrahi/cta-section.webp";

const ENAMAD_CODE = "t11BmVrVymn2W3LgyyBRJI7hstx2yMxB";
const ENAMAD_SEAL_URL =
  `https://trustseal.enamad.ir/?id=8519939&Code=${ENAMAD_CODE}`;
const ENAMAD_LOGO_URL =
  `https://trustseal.enamad.ir/logo.aspx?id=8519939&Code=${ENAMAD_CODE}`;

type RavajFooterProps = {
  /** نمایش یا عدم نمایش CTA پیش‌فرض معرفی محصول */
  showCta?: boolean;
  /** نمایش دعوت به ثبت همراهی در فوتر صفحه همراهی‌ها */
  showHamrahiCta?: boolean;
  /** نمایش CTA بخش «کاش یکی می‌ساخت» برای نیازهای کاربران */
  showNeedsCta?: boolean;
};

type FooterLink = {
  label: string;
  href: string;
};

type FooterColumn = {
  title: string;
  links: FooterLink[];
};

const footerColumns: FooterColumn[] = [
  {
    title: "کشف",
    links: [
      { label: "محصولات تازه", href: "/products" },
      { label: "همراهی‌ها", href: "/hamrahi" },
      { label: "دسته‌بندی‌ها", href: "/categories" },
      { label: "رتبه‌بندی‌ها", href: "/ranking" },
    ],
  },
  {
    title: "سازنده‌ها",
    links: [
      { label: "لانچ و رشد محصول", href: "/launch" },
      { label: "ثبت محصول", href: "/me?view=product-submit" },
      { label: "ثبت همراهی", href: "/me?view=hamrahi-submit" },
      { label: "ثبت نیاز", href: "/me?view=need-submit" },
      { label: "داشبورد", href: "/me" },
    ],
  },
  {
    title: "راهنما و پشتیبانی",
    links: [
      { label: "مرکز راهنما", href: "/guide" },
      { label: "پرسش‌های متداول", href: "/faq" },
      { label: "تماس با ما", href: "/contact" },
    ],
  },
  {
    title: "رواج",
    links: [
      { label: "درباره ما", href: "/about" },
      { label: "مجله رواج", href: "/blog" },
      { label: "حریم خصوصی", href: "/privacy" },
      { label: "شرایط استفاده", href: "/terms" },
    ],
  },
];

const categoryPills = [
  { label: "هوش مصنوعی", href: "/search?category=ai", icon: Sparkles },
  { label: "SaaS", href: "/search?category=websites&q=SaaS", icon: Layers3 },
  { label: "توسعه‌دهندگان", href: "/search?q=توسعه‌دهندگان", icon: Code2 },
];

const socials = [
  { label: "وب‌سایت", href: "/", icon: Globe2 },
  { label: "تماس", href: "/contact", icon: Mail },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajFooter({
  showCta = true,
  showHamrahiCta = false,
  showNeedsCta = false,
}: RavajFooterProps) {
  return (
    <footer
      dir="rtl"
      className="relative w-full overflow-hidden bg-[#fbfbff] px-4 pb-6 pt-10 sm:px-5 md:px-6 lg:px-8"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-violet-200 to-transparent" />
      <div className="pointer-events-none absolute -right-32 top-10 h-72 w-72 rounded-full bg-violet-200/25 blur-3xl" />

      <div className="relative mx-auto w-full max-w-[1500px]">
        {showCta ? <FooterCta /> : null}
        {showHamrahiCta ? <FooterHamrahiCta hasTopGap={showCta} /> : null}
        {showNeedsCta ? (
          <FooterNeedsCta hasTopGap={showCta || showHamrahiCta} />
        ) : null}

        <div className="mt-5 rounded-[30px] border border-violet-100 bg-white/90 p-4 shadow-[0_18px_60px_rgba(43,31,93,0.06)] sm:p-5 lg:p-6 xl:p-7">
          <div className="grid gap-8 xl:grid-cols-[0.9fr_1.1fr] xl:items-start">
            <BrandBlock />
            <LinksBlock />
          </div>

          <FooterBottom />
        </div>
      </div>
    </footer>
  );
}

function FooterCta() {
  return (
    <section
      className="relative overflow-hidden rounded-[30px] border border-violet-200 bg-violet-700 bg-cover bg-center p-5 text-white shadow-[0_24px_70px_rgba(109,40,217,0.22)] sm:p-6 lg:p-7"
      style={{
        backgroundImage: `linear-gradient(90deg, rgba(51, 24, 126, 0.88) 0%, rgba(94, 46, 202, 0.78) 52%, rgba(35, 18, 86, 0.76) 100%), url("${FOOTER_CTA_BACKGROUND_IMAGE}")`,
      }}
    >
      <div className="relative z-10 grid gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
        <div className="text-center lg:text-right">
          <div className="mb-3 inline-flex items-center gap-2 rounded-2xl bg-white/12 px-3 py-2 text-[12px] font-black backdrop-blur">
            <Rocket className="h-4 w-4 text-amber-200" />
            <span>جای محصول‌های تازه همین‌جاست</span>
          </div>

          <h2 className="text-[23px] font-black leading-tight sm:text-[30px] lg:text-[34px]">
            محصولت آماده لانچ و دیده‌شدن است؟
          </h2>

          <p className="mx-auto mt-3 max-w-[760px] text-[13px] font-semibold leading-7 text-white/85 lg:mx-0">
            محصولت را معرفی کن، بازخورد واقعی بگیر، کاربران اولیه را پیدا کن و
            مسیر رشد محصول را با داده و تعامل واقعی جلو ببر.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row lg:justify-end">
          <Link
            href="/me?view=product-submit"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-[13px] font-black text-violet-700 no-underline shadow-[0_18px_45px_rgba(255,255,255,0.18)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-50"
          >
            <Rocket className="h-5 w-5 transition-transform duration-300 group-hover:-translate-y-0.5" />
            <span>معرفی محصول</span>
          </Link>

          <Link
            href="/launch"
            className="group inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-white/25 bg-white/10 px-5 text-[13px] font-black text-white no-underline backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:bg-white/15"
          >
            <span>راهنمای لانچ و رشد</span>
            <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
          </Link>
        </div>
      </div>
    </section>
  );
}

const hamrahiCtaPlusMotion =
  "transition-transform duration-500 ease-out group-hover/button:rotate-90 group-hover/button:scale-110";
const hamrahiCtaArrowMotion =
  "transition-transform duration-300 group-hover/button:-translate-x-1";

function FooterHamrahiCta({ hasTopGap }: { hasTopGap: boolean }) {
  return (
    <section
      aria-labelledby="footer-hamrahi-cta-title"
      className={cn(
        "relative isolate overflow-hidden rounded-[30px] bg-[linear-gradient(110deg,#7C3AED_0%,#8B5CF6_48%,#5522B6_100%)] px-5 py-5 text-white shadow-[0_24px_70px_rgba(109,40,217,0.24)] sm:px-6 sm:py-6 lg:px-8 lg:py-7",
        hasTopGap && "mt-5",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_12%,rgba(255,255,255,.16),transparent_30%),radial-gradient(circle_at_90%_100%,rgba(76,29,149,.32),transparent_34%)]"
      />

      <div
        dir="ltr"
        className="relative grid items-center gap-4 md:grid-cols-[220px_minmax(0,1fr)] md:gap-6 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8"
      >
        <div
          dir="ltr"
          className="order-2 mx-auto flex h-[112px] w-full max-w-[210px] items-center justify-center md:order-1 md:mx-0 md:h-[142px] md:max-w-none lg:h-[158px]"
          aria-hidden="true"
        >
          <RuntimeImage
            src={HAMRAHI_CTA_IMAGE}
            alt=""
            className="h-full w-full object-contain object-center drop-shadow-[0_18px_30px_rgba(45,16,105,.22)] md:object-left"
            onError={(event) => {
              event.currentTarget.style.display = "none";
            }}
          />
        </div>

        <div
          dir="rtl"
          className="order-1 w-full text-center md:order-2 md:text-right"
        >
          <h2
            id="footer-hamrahi-cta-title"
            className="mx-auto max-w-4xl text-[clamp(1.35rem,2.35vw,2.15rem)] font-black leading-[1.35] tracking-[-0.04em] text-white md:mx-0"
          >
            برای ساختن، رشد دادن یا ادامه مسیرت دنبال همراه می‌گردی؟
          </h2>
          <p className="mx-auto mt-2 max-w-4xl text-[13px] font-extrabold leading-7 text-white/85 sm:text-sm md:mx-0">
            همراهی‌ات را ثبت کن تا هم‌بنیان‌گذار، هم‌تیمی، مشاور یا هم‌مسیر مناسب را راحت‌تر پیدا کنی.
          </p>

          <div className="mx-auto mt-4 flex w-full max-w-[620px] flex-col gap-3 sm:flex-row md:mx-0 md:mt-5 md:w-auto">
            <Link
              href="/me?view=hamrahi-submit"
              className="group/button inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[1.15rem] bg-white px-6 py-3 text-sm font-black text-violet-700 no-underline shadow-[0_16px_36px_rgba(0,0,0,.14)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-[0_22px_48px_rgba(0,0,0,.2)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
            >
              <span>ثبت همراهی</span>
              <Plus className={cn("h-4 w-4", hamrahiCtaPlusMotion)} />
            </Link>

            <Link
              href="/hamrahi#guide"
              className="group/button inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[1.15rem] border border-white/25 bg-white/10 px-6 py-3 text-sm font-black text-white no-underline backdrop-blur-xl transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-white/45 hover:bg-white/20 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white/30"
            >
              <span>راهنمای همراهی‌ها</span>
              <ArrowLeft className={cn("h-4 w-4", hamrahiCtaArrowMotion)} />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

function FooterNeedsCta({ hasTopGap }: { hasTopGap: boolean }) {
  return (
    <section
      aria-labelledby="footer-needs-cta-title"
      className={cn(
        "relative overflow-hidden rounded-[30px] border border-violet-200 bg-[linear-gradient(135deg,#FFFFFF_0%,#F5EFFF_46%,#EDE5FF_100%)] px-5 py-5 text-slate-950 shadow-[0_24px_72px_rgba(76,29,149,0.14)] sm:px-6 lg:px-8",
        hasTopGap && "mt-5",
      )}
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_84%_18%,rgba(124,58,237,.22),transparent_30%),radial-gradient(circle_at_14%_88%,rgba(251,146,60,.16),transparent_26%)]" />
      <div className="pointer-events-none absolute -left-20 -top-24 h-56 w-56 rounded-full bg-violet-300/45 blur-3xl" />
      <div className="pointer-events-none absolute -right-24 bottom-0 h-44 w-44 rounded-full bg-amber-200/35 blur-3xl" />

      <div className="relative grid items-center gap-5 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-8">
        <div className="min-w-0 text-center lg:text-right">
          <div className="mb-3 inline-flex items-center gap-2 rounded-2xl border border-violet-200 bg-white/70 px-3 py-2 text-[12px] font-black text-violet-800 shadow-[0_12px_30px_rgba(109,40,217,0.10)] backdrop-blur">
            <UsersRound className="h-4 w-4" />
            <span>کاش یکی می‌ساخت</span>
          </div>

          <h2
            id="footer-needs-cta-title"
            className="text-[22px] font-black leading-tight tracking-[-0.035em] text-[#18133D] sm:text-[28px] lg:text-[32px]"
          >
            نیازی هست که هنوز محصول خوبی ندارد؟
          </h2>

          <p className="mx-auto mt-3 max-w-[740px] text-[13px] font-extrabold leading-7 text-slate-700 sm:text-sm lg:mx-0">
            نیازت را ثبت کن یا نیازهای کاربران را ببین؛ حمایت‌ها به سازنده‌ها
            نشان می‌دهد چه چیزی واقعاً ارزش ساخت دارد.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:min-w-[390px]">
          <Link
            href="/me?view=need-submit"
            dir="ltr"
            className="group/button relative flex h-[52px] w-full items-center justify-center gap-3 overflow-hidden rounded-[1.25rem] border border-violet-700 bg-violet-700 px-6 text-base font-black text-white no-underline shadow-[0_16px_34px_rgba(109,40,217,.26)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-[0_22px_48px_rgba(109,40,217,.36)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 active:scale-[.98] sm:h-[58px] sm:px-7 sm:text-[16px]"
          >
            <span className="absolute inset-0 translate-x-full bg-gradient-to-r from-transparent via-white/18 to-transparent transition-transform duration-700 group-hover/button:-translate-x-full" />
            <span className="relative whitespace-nowrap" dir="rtl">ثبت نیاز</span>
            <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/16 text-white ring-1 ring-white/20 transition-all duration-300 group-hover/button:rotate-90 group-hover/button:scale-110 group-hover/button:bg-white group-hover/button:text-violet-700">
              <Plus className="h-[22px] w-[22px]" />
            </span>
          </Link>

          <Link
            href="/needs#needs-list"
            className="group/button inline-flex h-[52px] items-center justify-center gap-2 rounded-[1.25rem] border border-violet-300 bg-white/85 px-6 text-base font-black text-violet-800 no-underline shadow-[0_14px_34px_rgba(76,29,149,0.10)] backdrop-blur transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-violet-400 hover:bg-white hover:text-violet-900 hover:shadow-[0_20px_44px_rgba(76,29,149,0.16)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 active:scale-[.98] sm:h-[58px] sm:px-7 sm:text-[16px]"
          >
            <span className="whitespace-nowrap">مشاهده نیازها</span>
            <ArrowLeft className={cn("h-5 w-5", hamrahiCtaArrowMotion)} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function BrandBlock() {
  return (
    <div className="min-w-0 md:grid md:grid-cols-[minmax(0,1fr)_minmax(320px,0.82fr)] md:items-start md:gap-6 xl:block">
      <div className="min-w-0">
        <Link
          href="/"
          className="group inline-flex max-w-full items-center gap-3 no-underline"
          aria-label="رواج - صفحه اصلی"
        >
          <RuntimeImage
            src="/icons/ravaj-header.webp"
            alt="لوگوی رواج"
            width={56}
            height={56}
            loading="lazy"
            className="h-14 w-14 shrink-0 object-contain transition-transform duration-300 group-hover:-translate-y-1"
          />

          <span className="min-w-0">
            <strong className="block text-[30px] font-black leading-none text-slate-950">
              رواج
            </strong>
            <span className="mt-2 block truncate text-[13px] font-extrabold text-slate-500">
              معرفی، کشف و همراهی با محصولات
            </span>
          </span>
        </Link>

        <p className="mt-5 max-w-[720px] text-right text-[13.5px] font-semibold leading-8 text-slate-600 sm:text-[14px] md:max-w-none xl:max-w-[500px] xl:leading-8">
          رواج سکویی برای معرفی و کشف محصولات، ثبت نیازهای واقعی و همراهی با محصولاتی است که برای ساخت، تکمیل یا عرضه به همراه نیاز دارند.
        </p>
      </div>

      <NewsletterForm />
    </div>
  );
}

function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    setState("sending");
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) { setState("error"); return; }
      setEmail("");
      setState("done");
    } catch {
      setState("error");
    }
  }

  return (
    <form onSubmit={onSubmit} className="mt-5 w-full rounded-[24px] border border-violet-100 bg-violet-50/60 p-3 md:mt-0 xl:mt-5">
      <label className="mb-2 block text-[13px] font-black text-slate-900">خبرنامه رواج</label>

      {state === "done" ? (
        <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-[12px] font-black text-emerald-700 ring-1 ring-emerald-100">
          ✓ ایمیلت ثبت شد؛ تازه‌های رواج برات می‌رسه.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1fr)_44px] gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(ev) => { setEmail(ev.target.value); if (state === "error") setState("idle"); }}
              placeholder="ایمیل خودت را وارد کن"
              className="h-11 min-w-0 rounded-2xl border border-transparent bg-white px-4 text-[12px] font-bold text-slate-700 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100"
            />

            <button
              type="submit"
              disabled={state === "sending"}
              className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-violet-600 text-white shadow-[0_12px_28px_rgba(109,40,217,0.22)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-700 disabled:opacity-60"
              aria-label="عضویت در خبرنامه"
            >
              <Send className="h-5 w-5" />
            </button>
          </div>
          {state === "error" ? (
            <p className="mt-2 text-[11px] font-bold text-rose-600">ایمیل معتبر وارد کن یا دوباره تلاش کن.</p>
          ) : null}
        </>
      )}
    </form>
  );
}

function LinksBlock() {
  return (
    <div>
      <div className="grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-4 lg:gap-x-10 xl:gap-x-12">
        {footerColumns.map((column) => (
          <nav
            key={column.title}
            aria-label={column.title}
            className="min-w-0 text-right"
          >
            <h3 className="mb-4 text-[15px] font-black text-slate-950">
              {column.title}
            </h3>

            <ul className="space-y-3">
              {column.links.map((link) => (
                <li
                  key={`${column.title}-${link.label}-${link.href}`}
                  className="min-w-0"
                >
                  <Link
                    href={link.href}
                    prefetch={false}
                    className="group relative inline-flex max-w-full items-center text-[12px] font-bold text-slate-500 no-underline transition-colors duration-300 hover:text-violet-700 sm:text-[12.5px]"
                  >
                    <ChevronLeft className="pointer-events-none absolute right-0 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-0 transition-all duration-300 group-hover:opacity-100" />
                    <span className="truncate transition-transform duration-300 group-hover:-translate-x-5">
                      {link.label}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>

      <div className="mt-7 border-t border-violet-100 pt-5">
        <div className="grid grid-cols-[1.05fr_.72fr_1.3fr] gap-2 sm:flex sm:flex-wrap">
          {categoryPills.map((category) => {
            const Icon = category.icon;

            return (
              <a
                key={category.href}
                href={category.href}
                className="group flex h-10 min-w-0 items-center justify-center gap-1 overflow-hidden rounded-2xl border border-violet-100 bg-white px-1 text-[9px] font-black text-slate-700 no-underline shadow-[0_10px_28px_rgba(43,31,93,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 min-[360px]:gap-1.5 min-[360px]:px-1.5 min-[360px]:text-[10px] sm:inline-flex sm:w-auto sm:gap-2 sm:px-3 sm:text-[12px]"
              >
                <Icon className="hidden h-3.5 w-3.5 shrink-0 text-violet-600 transition-transform duration-300 group-hover:scale-110 min-[350px]:block sm:h-4 sm:w-4" />
                <span className="whitespace-nowrap">{category.label}</span>
              </a>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function FooterBottom() {
  return (
    <div className="mt-7 grid items-center gap-5 border-t border-violet-100 pt-5 text-center md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:text-right">
      <p className="text-[12px] font-bold leading-6 text-slate-500">
        © {new Date().getFullYear()} رواج. همه حقوق محفوظ است.
      </p>

      <a
        href={ENAMAD_SEAL_URL}
        target="_blank"
        rel="noopener"
        referrerPolicy="origin"
        aria-label="مشاهده اعتبار نماد اعتماد الکترونیکی رواج"
        title="نماد اعتماد الکترونیکی رواج"
        className="group mx-auto inline-flex h-[96px] w-[96px] shrink-0 items-center justify-center no-underline outline-none transition-opacity duration-200 hover:opacity-85 focus-visible:ring-4 focus-visible:ring-violet-200"
      >
        <RuntimeImage
          src={ENAMAD_LOGO_URL}
          alt="نماد اعتماد الکترونیکی رواج"
          width={88}
          height={88}
          loading="lazy"
          decoding="async"
          fetchPriority="low"
          referrerPolicy="origin"
          {...{ code: ENAMAD_CODE }}
          className="h-[88px] w-[88px] object-contain transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </a>

      <div className="flex flex-wrap items-center justify-center gap-2 md:justify-end">
        {socials.map((social) => {
          const Icon = social.icon;

          return (
            <a
              key={social.href}
              href={social.href}
              aria-label={social.label}
              className="grid h-10 w-10 place-items-center rounded-2xl border border-violet-100 bg-white text-slate-500 no-underline shadow-[0_10px_26px_rgba(43,31,93,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
            >
              <Icon className="h-[18px] w-[18px]" />
            </a>
          );
        })}

        <ServiceStatusBadge />
      </div>
    </div>
  );
}
