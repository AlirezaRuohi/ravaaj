"use client";

import Image from "next/image";
import {
  useId,
  useMemo,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { AlertTriangle, Ban, BookOpen, Calendar, CheckCircle, ChevronLeft, Crown, Database, DollarSign, FileText, Gavel, Headphones, HelpCircle, Info, Landmark, LifeBuoy, Link2, Lock, Megaphone, MessageSquare, Package, Percent, RefreshCw, Scale, Search, Settings, Shield, Star, User, Users, Wallet, X, type LucideIcon } from "lucide-react";

import {
  appendices,
  introParagraphs,
  termsSections,
  type TermsBlock,
} from "./terms-data";


const LAST_UPDATED = "۲۰ تیر ۱۴۰۵";

type Tone = {
  icon: string;
  number: string;
};

const tones: Tone[] = [
  {
    icon: "border-violet-200 bg-violet-50 text-violet-700",
    number: "text-violet-200",
  },
  {
    icon: "border-sky-200 bg-sky-50 text-sky-700",
    number: "text-sky-200",
  },
  {
    icon: "border-emerald-200 bg-emerald-50 text-emerald-700",
    number: "text-emerald-200",
  },
  {
    icon: "border-amber-200 bg-amber-50 text-amber-700",
    number: "text-amber-200",
  },
  {
    icon: "border-pink-200 bg-pink-50 text-pink-700",
    number: "text-pink-200",
  },
];

const sectionIcons: LucideIcon[] = [
  BookOpen,
  CheckCircle,
  Link2,
  User,
  Users,
  User,
  Shield,
  Package,
  Ban,
  MessageSquare,
  FileText,
  Megaphone,
  Star,
  Wallet,
  Percent,
  DollarSign,
  Settings,
  RefreshCw,
  Headphones,
  MessageSquare,
  Crown,
  Info,
  Megaphone,
  Link2,
  Database,
  MessageSquare,
  AlertTriangle,
  Ban,
  Wallet,
  Landmark,
  Settings,
  Gavel,
  Info,
  Info,
  Shield,
  LifeBuoy,
];

const appendixIcons: LucideIcon[] = [
  DollarSign,
  RefreshCw,
  Ban,
  Star,
];

const navigationGroups = [
  { label: "تعریف‌ها و پذیرش", href: "#section-1", icon: BookOpen },
  { label: "کاربران و حساب کاربری", href: "#section-4", icon: User },
  { label: "ثبت و انتشار محصول", href: "#section-8", icon: Package },
  { label: "همراهی‌ها", href: "#section-12", icon: Megaphone },
  { label: "پرداخت‌ها و کارمزدها", href: "#section-14", icon: Wallet },
  { label: "بازگشت وجه و شکایت", href: "#section-18", icon: RefreshCw },
  { label: "محتوا و مالکیت فکری", href: "#section-20", icon: FileText },
  { label: "لانچ و اشتراک‌گذاری", href: "#section-22", icon: Crown },
  { label: "حریم خصوصی و پیام‌ها", href: "#section-25", icon: Lock },
  { label: "مسئولیت‌ها و محدودیت‌ها", href: "#section-27", icon: Shield },
  { label: "قانون حاکم و تغییرات", href: "#section-31", icon: Gavel },
  { label: "شفاف‌سازی و پشتیبانی", href: "#section-33", icon: LifeBuoy },
];

function getSectionCategory(sectionIndex: number) {
  const sectionNumber = sectionIndex + 1;

  return (
    [...navigationGroups]
      .reverse()
      .find(({ href }) => {
        const categoryStart = Number(href.replace("#section-", ""));
        return sectionNumber >= categoryStart;
      })?.label ?? "سایر قوانین"
  );
}

function normalizeSearchText(value: string) {
  return value
    .toLocaleLowerCase("fa-IR")
    .replace(/[يى]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function highlightSearchMatch(
  text: string,
  query: string,
): ReactNode {
  const normalizedNeedle = normalizeSearchText(query);

  if (!normalizedNeedle) return text;

  let normalizedText = "";
  const originalIndexMap: number[] = [];

  Array.from(text).forEach((character, originalIndex) => {
    const normalizedCharacter = character
      .toLocaleLowerCase("fa-IR")
      .replace(/[يى]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[\u064B-\u065F\u0670]/g, "");

    Array.from(normalizedCharacter).forEach((normalizedPart) => {
      normalizedText += normalizedPart;
      originalIndexMap.push(originalIndex);
    });
  });

  const parts: ReactNode[] = [];
  let normalizedCursor = 0;
  let originalCursor = 0;
  let matchIndex = normalizedText.indexOf(
    normalizedNeedle,
    normalizedCursor,
  );

  while (matchIndex !== -1) {
    const originalStart = originalIndexMap[matchIndex];
    const originalEnd =
      originalIndexMap[matchIndex + normalizedNeedle.length - 1] + 1;

    if (originalStart > originalCursor) {
      parts.push(text.slice(originalCursor, originalStart));
    }

    parts.push(
      <mark
        key={`${originalStart}-${originalEnd}`}
        className="rounded-md bg-[#FFD84D] px-1 py-0.5 font-extrabold text-slate-950 shadow-[inset_0_-1px_0_rgba(217,145,0,0.28)]"
      >
        {text.slice(originalStart, originalEnd)}
      </mark>,
    );

    originalCursor = originalEnd;
    normalizedCursor = matchIndex + normalizedNeedle.length;
    matchIndex = normalizedText.indexOf(
      normalizedNeedle,
      normalizedCursor,
    );
  }

  if (parts.length === 0) return text;

  if (originalCursor < text.length) {
    parts.push(text.slice(originalCursor));
  }

  return parts;
}

function renderBlocks(
  blocks: TermsBlock[],
  searchQuery = "",
): ReactNode[] {
  const output: ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (key: string) => {
    if (!bullets.length) return;

    output.push(
      <ul
        key={key}
        className="my-4 space-y-2.5 rounded-xl border border-violet-100 bg-violet-50/45 p-3.5 sm:my-5 sm:space-y-3 sm:rounded-2xl sm:p-5"
      >
        {bullets.map((bullet, index) => (
          <li
            key={`${key}-${index}`}
            className="flex items-start gap-2.5 break-words text-[13px] leading-7 text-slate-600 sm:gap-3 sm:text-sm sm:leading-8 lg:text-[15px]"
          >
            <span className="mt-3 size-1.5 shrink-0 rounded-full bg-violet-500" />
            <span>{highlightSearchMatch(bullet, searchQuery)}</span>
          </li>
        ))}
      </ul>,
    );

    bullets = [];
  };

  blocks.forEach((block, index) => {
    if (block.type === "bullet") {
      bullets.push(block.text);
      return;
    }

    flushBullets(`bullets-${index}`);

    if (block.type === "subheading") {
      output.push(
        <h3
          key={`subheading-${index}`}
          className="mt-6 break-words text-[15px] font-black leading-7 text-slate-900 sm:mt-7 sm:text-base sm:leading-8 lg:text-lg"
        >
          {highlightSearchMatch(block.text, searchQuery)}
        </h3>,
      );
      return;
    }

    if (block.type === "subheadingSmall") {
      output.push(
        <h4
          key={`subheading-small-${index}`}
          className="mt-5 break-words rounded-xl border-r-4 border-violet-500 bg-slate-50 px-3.5 py-3 text-[13px] font-extrabold leading-7 text-slate-800 sm:mt-6 sm:px-4 sm:text-sm lg:text-base"
        >
          {highlightSearchMatch(block.text, searchQuery)}
        </h4>,
      );
      return;
    }

    output.push(
      <p
        key={`paragraph-${index}`}
        className="mt-3 break-words text-[13px] leading-7 text-slate-600 sm:text-sm sm:leading-8 lg:text-[15px] lg:leading-9"
      >
        {highlightSearchMatch(block.text, searchQuery)}
      </p>,
    );
  });

  flushBullets("bullets-final");
  return output;
}

function NavigationList({ onClearSearch }: { onClearSearch?: () => void }) {
  const handleNavigate = (event: ReactMouseEvent<HTMLAnchorElement>, href: string) => {
    event.preventDefault();
    const revealSection = () => {
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      if (target instanceof HTMLDetailsElement) target.open = true;
      target.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", href);
    };
    event.currentTarget.closest(".terms-mobile-navigation")?.removeAttribute("open");
    if (document.getElementById(href.slice(1))) revealSection();
    else {
      onClearSearch?.();
      window.requestAnimationFrame(() => window.requestAnimationFrame(revealSection));
    }
  };
  const shortcuts = [
    { label: "حساب کاربری", href: "#section-4" },
    { label: "ثبت محصول", href: "#section-8" },
    { label: "همراهی‌ها", href: "#section-12" },
    { label: "پرداخت و کارمزد", href: "#section-14" },
  ];
  return (
    <nav aria-label="دسترسی به بخش‌های شرایط استفاده" className="space-y-3">
      <div className="rounded-2xl border border-violet-100 bg-violet-50/50 p-3">
        <p className="mb-2 px-1 text-xs font-black text-violet-800">دسترسی سریع</p>
        <div className="grid grid-cols-2 gap-2">
          {shortcuts.map(({ label, href }) => (
            <a key={href} href={href} onClick={(event) => handleNavigate(event, href)}
              className="flex min-h-10 cursor-pointer items-center justify-between gap-1 rounded-xl border border-violet-100 bg-white px-2.5 py-2 text-[11px] font-bold text-slate-700 no-underline transition hover:border-violet-300 hover:bg-violet-50 hover:text-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
              <span>{label}</span><ChevronLeft className="size-3.5 shrink-0 text-violet-500" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
      <p className="px-1 text-xs font-black text-slate-600">موضوعات قوانین</p>
      <div className="space-y-2">
        {navigationGroups.map(({ label, href, icon: Icon }, index) => {
          const first = Number(href.replace("#section-", ""));
          const next = navigationGroups[index + 1]
            ? Number(navigationGroups[index + 1].href.replace("#section-", ""))
            : termsSections.length + 1;
          const groupSections = termsSections.slice(first - 1, next - 1);
          return (
            <details key={href} className="group/topic overflow-hidden rounded-2xl border border-violet-100 bg-white transition hover:border-violet-200 open:border-violet-200 open:bg-violet-50/30">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2.5 px-3 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-400 [&::-webkit-details-marker]:hidden">
                <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700"><Icon className="size-4.5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1 text-right text-xs font-extrabold leading-5 text-slate-700">{label}</span>
                <span className="shrink-0 text-[10px] font-bold text-slate-400">{groupSections.length.toLocaleString("fa-IR")}</span>
                <ChevronLeft className="size-4 shrink-0 text-violet-500 transition-transform group-open/topic:-rotate-90" aria-hidden="true" />
              </summary>
              <div className="space-y-1 border-t border-violet-100 px-2 pb-2 pt-2">
                {groupSections.map((section, offset) => {
                  const sectionHref = `#section-${first + offset}`;
                  return (
                    <a key={section.number} href={sectionHref} onClick={(event) => handleNavigate(event, sectionHref)}
                      className="flex min-h-10 cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-[11px] font-semibold leading-5 text-slate-600 no-underline transition hover:bg-white hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:text-xs">
                      <span className="size-1.5 shrink-0 rounded-full bg-violet-300" aria-hidden="true" />
                      <span className="min-w-0">{section.title}</span>
                    </a>
                  );
                })}
              </div>
            </details>
          );
        })}
      </div>
    </nav>
  );
}

type TermsSearchProps = {
  value: string;
  onChange: (value: string) => void;
  resultCount: number;
};

function TermsSearch({
  value,
  onChange,
  resultCount,
}: TermsSearchProps) {
  const inputId = useId();
  const hasValue = value.trim().length > 0;

  return (
    <div className="rounded-[20px] border border-violet-100 bg-white p-3.5 shadow-[0_14px_45px_rgba(76,29,149,0.06)] sm:rounded-[24px] sm:p-5">
      <label
        htmlFor={inputId}
        className="mb-2 block px-1 text-xs font-extrabold text-slate-600"
      >
        جستجو در قوانین
      </label>

      <div className="relative">
        <Search
          className="pointer-events-none absolute right-3.5 top-1/2 size-5 -translate-y-1/2 text-violet-500"
          aria-hidden="true"
        />

        <input
          id={inputId}
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="عنوان یا متن موردنظر..."
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          className="h-11 w-full rounded-xl border border-violet-100 bg-white pr-10 pl-12 text-[13px] font-bold text-slate-800 outline-none transition duration-300 placeholder:font-normal placeholder:text-slate-400 hover:border-violet-200 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 sm:h-12 sm:pr-11 sm:pl-14 sm:text-sm"
        />

        {hasValue && (
          <button
            type="button"
            onClick={() => onChange("")}
            aria-label="پاک کردن جستجو"
            className="absolute left-2.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-transparent bg-transparent text-slate-400 transition duration-300 hover:rotate-90 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {hasValue && (
        <p
          className="mt-2 px-1 text-xs font-bold text-violet-700"
          aria-live="polite"
        >
          {resultCount.toLocaleString("fa-IR")} نتیجه پیدا شد
        </p>
      )}
    </div>
  );
}

export default function TermsPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const normalizedQuery = normalizeSearchText(searchQuery);
  const hasSearch = normalizedQuery.length > 0;

  const filteredSections = useMemo(
    () =>
      termsSections
        .map((section, index) => ({ section, index }))
        .filter(({ section, index }) => {
          if (!normalizedQuery) return true;

          const searchableText = normalizeSearchText(
            [
              section.number,
              String(index + 1),
              section.title,
              getSectionCategory(index),
              ...section.blocks.map((block) => block.text),
            ].join(" "),
          );

          return searchableText.includes(normalizedQuery);
        }),
    [normalizedQuery],
  );

  const filteredAppendices = useMemo(
    () =>
      appendices
        .map((appendix, index) => ({ appendix, index }))
        .filter(({ appendix }) => {
          if (!normalizedQuery) return true;

          const searchableText = normalizeSearchText(
            [
              appendix.number,
              appendix.title,
              ...appendix.blocks.map((block) => block.text),
            ].join(" "),
          );

          return searchableText.includes(normalizedQuery);
        }),
    [normalizedQuery],
  );

  const resultCount =
    filteredSections.length + filteredAppendices.length;

  return (
    <main
      dir="rtl"
      className="relative min-h-screen overflow-x-hidden bg-[#fcfbff] text-slate-950"
    >

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(124,58,237,0.03)_1px,transparent_1px),linear-gradient(to_bottom,rgba(124,58,237,0.03)_1px,transparent_1px)] bg-[size:36px_36px] sm:bg-[size:48px_48px] lg:bg-[size:64px_64px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-28 top-36 size-72 rounded-full bg-violet-200/25 blur-3xl sm:-right-40 sm:size-[26rem] lg:-right-48 lg:size-[30rem]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -left-28 top-[44rem] size-64 rounded-full bg-amber-100/30 blur-3xl sm:-left-40 sm:size-[22rem] lg:-left-40 lg:size-[26rem]"
      />

      <div className="relative mx-auto w-full max-w-[1740px] px-3 pb-12 pt-24 sm:px-5 sm:pb-14 sm:pt-24 md:px-6 md:pt-24 lg:px-8 lg:pb-16 lg:pt-24 xl:px-10 xl:pt-28 2xl:px-12 2xl:pt-28">
        <section
          aria-labelledby="terms-title"
          className="relative w-full"
        >
          <div className="grid w-full items-center gap-5 py-1 sm:gap-7 sm:py-2 md:gap-8 lg:grid-cols-[1.02fr_.98fr] lg:gap-8 lg:py-3 xl:gap-12 xl:py-4 2xl:grid-cols-[1.05fr_.95fr] 2xl:gap-16">
            <div className="order-1 min-w-0 px-1 text-center sm:px-4 md:px-6 lg:px-0 lg:pr-4 lg:text-right xl:pr-6 2xl:pr-10">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-3.5 py-2 text-[11px] font-extrabold text-violet-700 sm:mb-5 sm:px-4 sm:text-sm">
                <Scale className="size-4" aria-hidden="true" />
                سند رسمی قوانین رواج
              </div>

              <h1
                id="terms-title"
                className="text-[clamp(2rem,8vw,2.75rem)] font-black leading-[1.35] tracking-tight text-slate-950 sm:text-4xl md:text-[2.75rem] lg:text-[2.65rem] xl:text-[3.75rem] 2xl:text-[4rem]"
              >
                قوانین و شرایط استفاده از{" "}
                <span className="text-violet-700">رواج</span>
              </h1>

              <div className="mx-auto mt-4 max-w-3xl space-y-2.5 sm:mt-5 sm:space-y-3 lg:mx-0">
                {introParagraphs.map((paragraph) => (
                  <p
                    key={paragraph}
                    className="text-[13px] leading-7 text-slate-600 sm:text-sm sm:leading-8 md:text-base md:leading-9 xl:text-lg"
                  >
                    {paragraph}
                  </p>
                ))}
              </div>

              <div className="mx-auto mt-5 flex w-full max-w-2xl items-center gap-3 rounded-2xl border border-violet-100 bg-gradient-to-l from-violet-50 to-white p-3.5 text-right sm:mt-6 sm:p-4 lg:mx-0">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-violet-700 shadow-sm sm:size-11">
                  <Calendar className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xs font-bold text-slate-400">
                    آخرین به‌روزرسانی
                  </p>
                  <time
                    dateTime="2026-06-11"
                    className="mt-1 block text-sm font-black text-slate-800 sm:text-base"
                  >
                    {LAST_UPDATED}
                  </time>
                </div>
              </div>
            </div>

            <div className="order-2 mx-auto w-full max-w-[340px] sm:max-w-[460px] md:max-w-[560px] lg:max-w-[500px] xl:max-w-[760px] 2xl:max-w-[840px]">
              <div className="relative aspect-[5/4] w-full">
                <Image
                  src="/images/terms-hero.webp"
                  alt="کتاب قوانین رواج در کنار سپر تأیید و چکش عدالت"
                  fill
                  priority
                  sizes="(max-width: 639px) 340px, (max-width: 767px) 460px, (max-width: 1023px) 560px, (max-width: 1279px) 500px, 45vw"
                  className="object-contain"
                />
              </div>
            </div>
          </div>
        </section>

        <section className="mt-4 rounded-[22px] border border-amber-300 bg-amber-50 p-4 sm:mt-6 sm:p-5" aria-labelledby="mvp-finance-notice">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-1 size-6 shrink-0 text-amber-600" aria-hidden="true" />
            <div>
              <h2 id="mvp-finance-notice" className="font-black text-amber-900">اطلاعیه مهم درباره پرداخت در نسخه فعلی</h2>
              <p className="mt-2 text-sm font-bold leading-7 text-amber-800">
                درگاه، بازپرداخت و تسویه در نسخه فعلی رواج آزمایشی‌اند. هیچ مبلغ بانکی واقعی دریافت، نگهداری، بازپرداخت یا با سازنده تسویه نمی‌شود. بندهای مالی این سند چارچوب نسخه عملیاتی آینده‌اند و تا زمان اعلام رسمی فعال نیستند.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-labelledby="golden-principle-title"
          className="mt-4 rounded-[22px] border border-amber-200 bg-gradient-to-l from-amber-50 via-[#fffdf7] to-white p-4 sm:mt-6 sm:rounded-[24px] sm:p-6 lg:p-7"
        >
          <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-center sm:text-right">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-amber-200 bg-white text-amber-500 shadow-sm sm:size-14">
              <Star className="size-7" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="golden-principle-title"
                className="text-base font-black text-slate-950 sm:text-lg lg:text-xl"
              >
                اصل طلایی رواج
              </h2>
              <p className="mt-2 text-[13px] leading-7 text-slate-600 sm:text-sm sm:leading-8 lg:text-base">
                رواج از موفقیت سالم سازنده، اعتماد کاربر و رشد واقعی محصول
                درآمد می‌گیرد؛ نه از ابهام، اجبار، وعده سود، فروش داده شخصی یا
                ناموفق‌شدن همراهی‌ها.
              </p>
            </div>
          </div>
        </section>

        <section
          aria-label="جستجو در قوانین"
          className="mx-auto mt-5 w-full max-w-3xl px-0 sm:mt-6 sm:px-2 lg:mt-7"
        >
          <TermsSearch
            value={searchQuery}
            onChange={setSearchQuery}
            resultCount={resultCount}
          />
        </section>

        <div className="mt-5 lg:hidden">
          <details className="terms-mobile-navigation group rounded-[20px] border border-violet-100 bg-white p-3 shadow-sm sm:rounded-[24px] sm:p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-2xl px-2 py-1 font-black text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-violet-50 text-violet-700">
                  <FileText className="size-5" aria-hidden="true" />
                </span>
                راهنمای قوانین
              </span>
              <ChevronLeft
                className="size-5 text-violet-500 transition duration-300 group-open:-rotate-90"
                aria-hidden="true"
              />
            </summary>
            <div className="mt-4">
              <NavigationList onClearSearch={() => setSearchQuery("")} />
            </div>
          </details>
        </div>

        <div
          dir="rtl"
          className="mt-5 grid min-w-0 items-start gap-5 sm:mt-6 lg:mt-7 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6 xl:grid-cols-[280px_minmax(0,1fr)] 2xl:grid-cols-[320px_minmax(0,1fr)]"
        >
          <aside
            dir="rtl"
            className="hidden lg:block"
            aria-label="ناوبری قوانین"
          >
            <div className="rounded-[24px] border border-violet-100 bg-white p-3.5 shadow-[0_18px_60px_rgba(76,29,149,0.07)] 2xl:rounded-[28px] 2xl:p-4">
              <div className="mb-3 flex items-center gap-3 px-2 py-2">
                <span className="size-2 rounded-full bg-violet-600" />
                <h2 className="text-base font-black text-slate-950">
                  راهنمای قوانین
                </h2>
              </div>

              <NavigationList onClearSearch={() => setSearchQuery("")} />

              <div className="mt-5 rounded-2xl bg-gradient-to-br from-violet-50 to-white p-4 text-center">
                <Headphones
                  className="mx-auto size-8 text-violet-700"
                  aria-hidden="true"
                />
                <p className="mt-3 text-sm font-black text-slate-900">
                  درباره قوانین سوال داری؟
                </p>
                <p className="mt-2 text-xs leading-6 text-slate-500">
                  تیم پشتیبانی رواج برای راهنمایی کنار شماست.
                </p>
                <a
                  href="/contact"
                  className="group mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-3 text-sm font-extrabold text-white transition duration-300 hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-lg hover:shadow-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
                >
                  تماس با پشتیبانی
                  <ChevronLeft
                    className="size-4 transition duration-300 group-hover:-translate-x-1"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </aside>

          <article dir="rtl" aria-label="متن کامل قوانین" className="min-w-0 [overflow-wrap:anywhere]">
            {hasSearch && (
              <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-violet-100 bg-white p-3.5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700">
                    <Search className="size-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="break-words text-sm font-black text-slate-900">
                      نتایج جستجو برای «{searchQuery.trim()}»
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {resultCount.toLocaleString("fa-IR")} بخش مرتبط پیدا شد.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-100 px-4 py-2.5 text-xs font-extrabold text-violet-700 transition duration-300 hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  پاک کردن جستجو
                  <X className="size-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {hasSearch && resultCount === 0 && (
              <div className="rounded-[24px] border border-dashed border-violet-200 bg-white px-6 py-12 text-center shadow-sm">
                <Search
                  className="mx-auto size-10 text-violet-300"
                  aria-hidden="true"
                />
                <h2 className="mt-4 text-lg font-black text-slate-900">
                  نتیجه‌ای پیدا نشد
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-7 text-slate-500">
                  عبارت دیگری را امتحان کنید یا بخشی از کلمه موردنظر را بنویسید.
                </p>
              </div>
            )}

            <div className="space-y-3">
              {filteredSections.map(({ section, index }) => {
                const Icon = sectionIcons[index] ?? FileText;
                const tone = tones[index % tones.length];

                return (
                  <details
                    id={`section-${index + 1}`}
                    key={section.number}
                    className="group scroll-mt-28 overflow-hidden rounded-[18px] border border-violet-100 bg-white shadow-[0_10px_35px_rgba(76,29,149,0.035)] transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_18px_45px_rgba(76,29,149,0.09)] open:border-violet-200 sm:scroll-mt-32 sm:rounded-[22px]"
                  >
                    <summary className="flex min-h-16 cursor-pointer list-none items-center gap-2.5 p-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:gap-4 sm:p-5 md:p-6 [&::-webkit-details-marker]:hidden">
                      <span
                        className={`grid size-10 shrink-0 place-items-center rounded-xl border transition duration-300 group-hover:rotate-3 group-hover:scale-105 sm:size-12 sm:rounded-2xl sm:group-hover:scale-110 ${tone.icon}`}
                      >
                        <Icon className="size-5 sm:size-6" aria-hidden="true" />
                      </span>

                      <span className="min-w-0 flex-1">
                        <span className="block break-words text-sm font-black leading-6 text-slate-950 min-[400px]:text-base sm:leading-7 md:text-lg xl:text-xl">
                          {highlightSearchMatch(section.title, searchQuery)}
                        </span>
                        <span className="mt-1 block break-words text-[11px] font-bold leading-5 text-slate-400 sm:text-xs">
                          {highlightSearchMatch(
                            getSectionCategory(index),
                            searchQuery,
                          )}
                        </span>
                      </span>

                      <span className="flex shrink-0 items-center gap-2 text-[11px] font-extrabold text-violet-600 sm:gap-2.5 sm:text-sm">
                        <span
                          className={`min-w-7 text-center text-lg font-black leading-none sm:min-w-8 sm:text-xl ${tone.number}`}
                          aria-hidden="true"
                        >
                          {section.number.padStart(2, "۰")}
                        </span>

                        <span className="hidden md:inline">مشاهده جزئیات</span>

                        <ChevronLeft
                          className="size-5 transition duration-300 group-hover:-translate-x-0.5 group-open:-rotate-90"
                          aria-hidden="true"
                        />
                      </span>
                    </summary>

                    <div className="border-t border-violet-100 px-4 pb-5 pt-2 sm:px-6 sm:pb-7 md:px-8 lg:px-9">
                      {renderBlocks(section.blocks, searchQuery)}
                    </div>
                  </details>
                );
              })}
            </div>

            {(!hasSearch || filteredAppendices.length > 0) && (
              <section
              aria-labelledby="appendices-title"
              className="mt-6 rounded-[22px] border border-violet-100 bg-violet-50/40 p-3.5 sm:mt-8 sm:rounded-[28px] sm:p-6"
            >
              <div className="mb-5 flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-white text-violet-700 shadow-sm">
                  <BookOpen className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="appendices-title"
                    className="text-lg font-black text-slate-950 sm:text-xl"
                  >
                    پیوست‌های کاربردی
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                    خلاصه سریع بخش‌های مالی، بازگشت وجه و ممنوعیت‌ها
                  </p>
                </div>
              </div>

              <div className="grid gap-3">
                {filteredAppendices.map(({ appendix, index }) => {
                  const Icon = appendixIcons[index] ?? FileText;

                  return (
                    <details
                      key={appendix.number}
                      className="group overflow-hidden rounded-2xl border border-violet-100 bg-white transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-md"
                    >
                      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-2.5 p-3.5 text-sm font-black text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:gap-3 sm:p-5 sm:text-base [&::-webkit-details-marker]:hidden">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-violet-50 text-violet-700 transition duration-300 group-hover:rotate-3 group-hover:scale-110">
                          <Icon className="size-5" aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          پیوست {appendix.number}:{" "}
                          {highlightSearchMatch(appendix.title, searchQuery)}
                        </span>
                        <ChevronLeft
                          className="size-5 text-violet-500 transition duration-300 group-open:-rotate-90"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="border-t border-violet-100 px-4 pb-5 sm:px-5 sm:pb-6">
                        {renderBlocks(appendix.blocks, searchQuery)}
                      </div>
                    </details>
                  );
                })}
              </div>
              </section>
            )}
          </article>
        </div>

        <section
          aria-label="ارزش‌های قوانین رواج"
          className="mt-7 grid overflow-hidden rounded-[22px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-violet-50 sm:mt-9 sm:grid-cols-2 sm:rounded-[28px] lg:grid-cols-4"
        >
          {[
            {
              icon: FileText,
              title: "به‌روزرسانی مداوم",
              text: "قوانین رواج متناسب با خدمات و تجربه کاربران به‌روزرسانی می‌شوند.",
            },
            {
              icon: Scale,
              title: "شفافیت و عدالت",
              text: "شرایط، مسئولیت‌ها و محدودیت‌ها با زبان روشن در دسترس هستند.",
            },
            {
              icon: Users,
              title: "حمایت از سازندگان",
              text: "قوانین شفاف به رشد سالم و قابل اعتماد سازندگان کمک می‌کنند.",
            },
            {
              icon: Shield,
              title: "محیطی امن و قابل اعتماد",
              text: "حفظ امنیت کاربران و اطلاعات آن‌ها یکی از اصول اصلی رواج است.",
            },
          ].map(({ icon: Icon, title, text }, index) => (
            <div
              key={title}
              className={`group cursor-default p-5 text-center transition duration-300 hover:bg-white hover:shadow-[0_16px_45px_rgba(76,29,149,0.08)] sm:p-7 lg:p-8 ${
                index > 0 ? "border-t border-violet-100 sm:border-t-0" : ""
              } ${
                index % 2 === 1
                  ? "sm:border-r sm:border-violet-100"
                  : index > 1
                    ? "sm:border-t sm:border-violet-100 lg:border-t-0"
                    : ""
              } ${index > 0 ? "lg:border-r lg:border-violet-100" : ""}`}
            >
              <Icon
                className="mx-auto size-10 text-violet-700 transition duration-300 group-hover:-translate-y-1 group-hover:scale-110"
                aria-hidden="true"
              />
              <h2 className="mt-4 text-base font-black text-slate-950">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-7 text-slate-500">{text}</p>
            </div>
          ))}
        </section>

        <section className="mt-7 flex flex-col items-center justify-between gap-5 rounded-[22px] border border-violet-100 bg-gradient-to-l from-violet-50 via-white to-amber-50/60 p-5 text-center shadow-[0_18px_55px_rgba(109,40,217,0.08)] sm:mt-8 sm:rounded-[28px] sm:p-7 lg:flex-row lg:p-8 lg:text-right">
          <div>
            <div className="flex items-center justify-center gap-3 lg:justify-start">
              <HelpCircle
                className="size-6 text-violet-600"
                aria-hidden="true"
              />
              <h2 className="text-lg font-black text-slate-950 sm:text-xl lg:text-2xl">
                درباره یکی از بندهای قوانین سوال داری؟
              </h2>
            </div>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600 sm:text-base">
              اگر درباره یکی از بندها سوالی دارید، می‌توانید موضوع را از طریق
              صفحه تماس با ما با تیم پشتیبانی رواج در میان بگذارید.
            </p>
          </div>

          <a
            href="/contact"
            className="group inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-600 px-5 py-3.5 text-sm font-black text-white shadow-lg shadow-violet-200/70 transition duration-300 hover:-translate-y-0.5 hover:from-violet-600 hover:to-violet-500 hover:shadow-xl hover:shadow-violet-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white sm:w-auto sm:px-6 sm:py-4 sm:text-base"
          >
            ارتباط با پشتیبانی
            <ChevronLeft
              className="size-5 transition duration-300 group-hover:-translate-x-1"
              aria-hidden="true"
            />
          </a>
        </section>

      </div>
    </main>
  );
}
