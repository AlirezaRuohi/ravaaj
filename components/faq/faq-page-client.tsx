"use client";

import Image from "next/image";
import Link from "next/link";
import {
  BriefcaseBusiness,
  ChevronDown,
  Gift,
  Grid2X2,
  MessageCircleMore,
  PlusSquare,
  Rocket,
  Search,
  ShieldCheck,
  Lightbulb,
  UserRound,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useDeferredValue, useMemo, useState, type ReactNode } from "react";

import {
  faqHeroDescription,
  faqSupportDescription,
  type FaqFilterKey,
  type FaqItem,
} from "../../data/faq-data";

const HERO_IMAGE = "/images/faq/faq-hero.webp";
const SUPPORT_IMAGE = "/images/faq/faq-support.webp";
const CONTACT_HREF = "/contact";
const SUBMIT_PRODUCT_HREF = "/me?view=product-submit";

type FilterOption = {
  id: FaqFilterKey;
  label: string;
  icon: LucideIcon;
};

const filters: FilterOption[] = [
  { id: "all", label: "همه", icon: Grid2X2 },
  { id: "users", label: "برای کاربران", icon: UserRound },
  { id: "makers", label: "برای سازنده‌ها", icon: BriefcaseBusiness },
  { id: "support", label: "همراهی و هدیه", icon: Gift },
  { id: "launches", label: "لانچ‌ها", icon: Rocket },
  { id: "trust", label: "پرداخت و اعتماد", icon: ShieldCheck },
];

const interactiveClass =
  "cursor-pointer transition-all duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none active:scale-[0.97]";

function normalizePersianText(value: string) {
  return value
    .normalize("NFKC")
    .trim()
    .toLocaleLowerCase("fa-IR")
    .replace(/[يىئ]/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ۀة]/g, "ه")
    .replace(/[ؤ]/g, "و")
    .replace(/[أإٱ]/g, "ا")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/\u200c/g, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getSearchTokens(value: string) {
  return normalizePersianText(value).split(" ").filter(Boolean);
}


// متنِ نمایشی را کاراکتربه‌کاراکتر نرمال می‌کند و در عینِ حال نگاشتِ
// «ایندکسِ کاراکترِ نرمال‌شده → ایندکسِ کاراکترِ اصلی» را نگه می‌دارد تا بتوانیم
// محدودهٔ تطبیق را دقیقاً روی متنِ اصلی هایلایت کنیم (با همان منطقِ نرمال‌سازیِ جستجو).
function buildNormalizedIndex(text: string) {
  let norm = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let chunk = text[i].normalize("NFKC").toLocaleLowerCase("fa-IR");
    chunk = chunk
      .replace(/[يىئ]/g, "ی")
      .replace(/ك/g, "ک")
      .replace(/[ۀة]/g, "ه")
      .replace(/[ؤ]/g, "و")
      .replace(/[أإٱ]/g, "ا");
    for (const c of chunk) {
      if (/\p{Mn}/u.test(c)) continue;
      const out = c === "‌" || !/[\p{L}\p{N}]/u.test(c) ? " " : c;
      norm += out;
      map.push(i);
    }
  }
  return { norm, map };
}

// کلماتِ تطبیق‌یافته با جستجو را در متن، با نوارِ زردِ <mark> هایلایت می‌کند.
function highlightMatches(text: string, tokens: string[]): ReactNode {
  if (tokens.length === 0) return text;

  const { norm, map } = buildNormalizedIndex(text);
  if (!norm) return text;

  const intervals: Array<[number, number]> = [];
  for (const token of tokens) {
    if (!token) continue;
    let from = 0;
    let idx = norm.indexOf(token, from);
    while (idx !== -1) {
      intervals.push([map[idx], map[idx + token.length - 1]]);
      from = idx + token.length;
      idx = norm.indexOf(token, from);
    }
  }
  if (intervals.length === 0) return text;

  intervals.sort((a, b) => a[0] - b[0]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of intervals) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1] + 1) {
      last[1] = Math.max(last[1], end);
    } else {
      merged.push([start, end]);
    }
  }

  const nodes: ReactNode[] = [];
  let cursor = 0;
  merged.forEach(([start, end], index) => {
    if (cursor < start) nodes.push(text.slice(cursor, start));
    nodes.push(
      <mark
        key={`faq-hl-${index}-${start}`}
        className="rounded-[5px] bg-amber-200/90 px-0.5 font-extrabold text-slate-900 shadow-[inset_0_-0.45em_0_rgba(251,191,36,0.35)]"
      >
        {text.slice(start, end + 1)}
      </mark>,
    );
    cursor = end + 1;
  });
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

export function FaqPageClient({ items }: { items: FaqItem[] }) {
  const [activeFilter, setActiveFilter] = useState<FaqFilterKey>("all");
  const [query, setQuery] = useState("");
  const [openItemId, setOpenItemId] = useState<FaqItem["id"] | null>(null);
  const deferredQuery = useDeferredValue(query);

  const searchTokens = useMemo(
    () => getSearchTokens(deferredQuery),
    [deferredQuery],
  );

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      const matchesFilter =
        activeFilter === "all" || item.filters.includes(activeFilter);

      if (!matchesFilter) return false;
      if (searchTokens.length === 0) return true;

      const searchableText = normalizePersianText(
        `${item.question} ${item.answer} ${item.section}`,
      );

      return searchTokens.every((token) => searchableText.includes(token));
    });
  }, [activeFilter, searchTokens, items]);

  const changeFilter = (filterId: FaqFilterKey) => {
    setActiveFilter(filterId);
    setOpenItemId(null);
  };

  const changeQuery = (value: string) => {
    setQuery(value);
    setOpenItemId(null);
  };

  const clearFilters = () => {
    setQuery("");
    setActiveFilter("all");
    setOpenItemId(null);
  };

  return (
    <main className="min-h-screen w-full overflow-x-clip bg-white">
      <section
        aria-labelledby="faq-heading"
        className="relative isolate w-full overflow-hidden border-b border-violet-100 bg-[radial-gradient(circle_at_20%_20%,rgba(139,92,246,0.16),transparent_30%),radial-gradient(circle_at_82%_10%,rgba(245,158,11,0.10),transparent_22%),linear-gradient(180deg,#ffffff_0%,#fbf9ff_100%)] pt-[calc(var(--site-header-height,72px)_+_12px)] lg:pt-[calc(var(--site-header-height,88px)_+_16px)]"
      >
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-70 [background-image:linear-gradient(rgba(124,58,237,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,0.035)_1px,transparent_1px)] [background-size:40px_40px]" />

        <div
          dir="ltr"
          className="grid min-h-[430px] w-full grid-cols-1 xl:grid-cols-[minmax(360px,0.95fr)_minmax(0,1.25fr)]"
        >
          <div className="relative order-2 min-h-[320px] w-full sm:min-h-[380px] lg:min-h-[440px] xl:order-1 xl:col-start-1 xl:row-start-1 xl:min-h-[480px]">
            <Image
              src={HERO_IMAGE}
              alt="تصویر پرسش‌های متداول رواج"
              fill
              priority
              quality={60}
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="object-contain object-center p-2 sm:p-4 lg:scale-110 lg:p-3 xl:scale-100 xl:p-8 2xl:p-10"
            />
          </div>

          <div
            dir="rtl"
            className="order-1 flex w-full flex-col items-center justify-center px-4 py-8 text-center sm:px-7 lg:px-10 xl:order-2 xl:col-start-2 xl:row-start-1 xl:items-start xl:px-12 xl:py-10 xl:text-right 2xl:px-16"
          >
            <div className="faq-guide-pulse relative mb-5 inline-flex w-fit items-center gap-2.5 rounded-full border border-violet-200 bg-white/95 px-4 py-2 text-sm font-extrabold text-violet-700 shadow-[0_8px_24px_rgba(109,40,217,0.09)] backdrop-blur">
              <Lightbulb
                className="size-5 shrink-0 text-amber-500 stroke-[2.2]"
                aria-hidden="true"
              />
              <span>راهنمای سریع رواج</span>
            </div>

            <h1
              id="faq-heading"
              className="text-balance text-center text-4xl font-black tracking-tight text-slate-950 sm:text-5xl xl:text-right xl:text-6xl"
            >
              پرسش‌های متداول
            </h1>

            <p className="mx-auto mt-4 max-w-3xl text-pretty text-center text-base leading-8 text-slate-600 sm:text-lg xl:mx-0 xl:text-right">
              {faqHeroDescription} اینجا می‌توانی جواب سؤال‌ها درباره محصولات،
              لانچ‌ها، همراهی، پرداخت و معرفی محصول را پیدا کنی.
            </p>

            <label className="relative mx-auto mt-6 block w-full max-w-xl lg:max-w-2xl xl:mx-0 xl:mt-7 xl:max-w-3xl">
              <span className="sr-only">جستجو در پرسش‌های متداول</span>
              <Search
                className="pointer-events-none absolute right-4 top-1/2 size-5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder="سؤالت را جستجو کن..."
                autoComplete="off"
                className="h-12 w-full appearance-none rounded-2xl border border-slate-200 bg-white/95 pr-12 pl-14 text-sm text-slate-900 shadow-[0_14px_42px_rgba(76,29,149,0.09)] outline-none transition-all duration-300 placeholder:text-slate-400 hover:border-violet-300 focus:border-violet-400 focus:ring-4 focus:ring-violet-100 sm:h-[52px] sm:text-base xl:h-14 [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden"
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => changeQuery("")}
                  aria-label="پاک کردن جستجو"
                  className={`group absolute left-3 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-slate-400 hover:-translate-y-[55%] hover:bg-slate-100 hover:text-slate-700 hover:shadow-sm ${interactiveClass}`}
                >
                  <X
                    className="size-4 transition-transform duration-500 ease-in-out group-hover:rotate-90 motion-reduce:transform-none motion-reduce:transition-none"
                    aria-hidden="true"
                  />
                </button>
              ) : null}
            </label>
          </div>
        </div>
      </section>

      <nav
        aria-label="دسته‌بندی پرسش‌ها"
        className="relative z-10 w-full overflow-visible border-b border-violet-100 bg-gradient-to-b from-white to-[#fbfaff]"
      >
        <div className="relative w-full overflow-visible">
          <div className="faq-filter-scroll snap-x snap-mandatory overflow-x-auto overscroll-x-contain px-3 pb-4 pt-4 sm:px-5 lg:px-6 xl:overflow-visible xl:px-8">
            <div
              role="group"
              aria-label="فیلتر پرسش‌های متداول"
              className="mx-auto flex min-w-max items-center justify-start gap-2 sm:gap-2.5 xl:justify-center xl:gap-3"
            >
              {filters.map((filter) => {
                const Icon = filter.icon;
                const isActive = activeFilter === filter.id;

                return (
                  <button
                    key={filter.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => changeFilter(filter.id)}
                    className={`group relative isolate inline-flex min-h-10 cursor-pointer snap-start shrink-0 items-center justify-center gap-1.5 overflow-visible rounded-[13px] border px-3 py-2 text-[11px] font-extrabold whitespace-nowrap shadow-[0_6px_14px_rgba(17,24,39,0.04)] outline-none transition-[transform,color,background-color,border-color,box-shadow] duration-300 ease-out after:absolute after:inset-x-[20%] after:-bottom-1.5 after:h-0.5 after:origin-center after:rounded-full after:bg-amber-500 after:transition-[opacity,transform] after:duration-300 after:ease-out focus-visible:ring-4 focus-visible:ring-violet-200 focus-visible:ring-offset-2 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none sm:min-h-11 sm:gap-2 sm:px-3.5 sm:py-2.5 sm:text-xs lg:px-4 lg:text-[13px] xl:min-h-12 xl:rounded-[15px] xl:px-4 xl:py-3 xl:text-[13px] xl:after:-bottom-2 xl:after:h-[3px] ${
                      isActive
                        ? "border-transparent bg-gradient-to-br from-violet-600 to-violet-700 text-white shadow-[0_10px_22px_rgba(109,40,217,0.22)] after:scale-x-100 after:opacity-100 hover:shadow-[0_13px_27px_rgba(109,40,217,0.28)] xl:shadow-[0_13px_28px_rgba(109,40,217,0.25)]"
                        : "border-[#e4e0ef] bg-white text-slate-600 after:scale-x-25 after:opacity-0 hover:-translate-y-px hover:border-violet-300 hover:text-violet-700 hover:shadow-[0_10px_22px_rgba(76,29,149,0.09)]"
                    }`}
                  >
                    <Icon
                      className={`size-4 shrink-0 transition-transform duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none sm:size-[17px] xl:size-[19px] ${
                        isActive
                          ? "-rotate-[4deg] scale-[1.04]"
                          : "group-hover:-rotate-[5deg] group-hover:scale-[1.06]"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="inline-block transition-transform duration-300 ease-out group-hover:scale-[1.02] motion-reduce:transform-none motion-reduce:transition-none">
                      {filter.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </nav>

      <section className="w-full bg-[#fbfaff] px-3 py-4 sm:px-6 sm:py-6 lg:px-7 lg:py-5 xl:px-10 xl:py-8">
        <div className="grid w-full gap-6 lg:grid-cols-[minmax(280px,350px)_minmax(0,1fr)] lg:items-start">
          <div className="min-w-0 lg:col-start-2 lg:row-start-1">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-black text-slate-950 sm:text-2xl">
                  جواب سؤال‌ها
                </h2>
                <p aria-live="polite" className="mt-1 text-sm text-slate-500">
                  {visibleItems.length.toLocaleString("fa-IR")} پرسش پیدا شد
                </p>
              </div>
            </div>

            {visibleItems.length > 0 ? (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-[0_18px_70px_rgba(76,29,149,0.06)]">
                {visibleItems.map((item) => {
                  const isOpen = openItemId === item.id;
                  const answerId = `faq-answer-${item.id}`;
                  const questionId = `faq-question-${item.id}`;

                  return (
                    <article
                      key={item.id}
                      data-open={isOpen}
                      className={`border-b border-slate-100 transition-colors duration-500 last:border-b-0 ${
                        isOpen ? "bg-violet-50/20" : "bg-white"
                      }`}
                    >
                      <h3 id={questionId}>
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          aria-controls={answerId}
                          onClick={() =>
                            setOpenItemId((currentId) =>
                              currentId === item.id ? null : item.id,
                            )
                          }
                          className={`faq-question-trigger group flex w-full items-center justify-between gap-4 px-4 py-4 text-right focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-violet-500 sm:px-6 sm:py-5 ${interactiveClass} hover:bg-violet-50/70`}
                        >
                          <span className="min-w-0">
                            <span className="block text-sm font-extrabold leading-7 text-slate-900 sm:text-base">
                              {highlightMatches(item.question, searchTokens)}
                            </span>
                            <span className="mt-1 hidden text-xs font-semibold text-violet-600 sm:block">
                              {item.section}
                            </span>
                          </span>

                          <span
                            className={`grid size-9 shrink-0 place-items-center rounded-full border border-violet-100 text-violet-700 transition-[transform,background-color,color,box-shadow] duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 motion-reduce:transition-none ${
                              isOpen
                                ? "rotate-180 bg-violet-600 text-white shadow-md shadow-violet-200"
                                : "rotate-0 bg-violet-50"
                            }`}
                          >
                            <ChevronDown className="size-5" aria-hidden="true" />
                          </span>
                        </button>
                      </h3>

                      <div
                        id={answerId}
                        role="region"
                        aria-labelledby={questionId}
                        aria-hidden={!isOpen}
                        className="faq-answer-shell grid overflow-hidden"
                      >
                        <div className="min-h-0 overflow-hidden">
                          <div className="faq-answer-content border-t border-violet-100 bg-gradient-to-b from-violet-50/70 to-white px-4 py-4 sm:px-6 sm:py-5">
                            <p className="faq-answer-copy max-w-5xl text-sm leading-8 text-slate-600 sm:text-base sm:leading-8">
                              {highlightMatches(item.answer, searchTokens)}
                            </p>
                          </div>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-violet-200 bg-white px-6 text-center">
                <div>
                  <Search
                    className="mx-auto size-10 text-violet-400"
                    aria-hidden="true"
                  />
                  <h3 className="mt-4 text-lg font-black text-slate-900">
                    نتیجه‌ای پیدا نشد
                  </h3>
                  <p className="mt-2 text-sm leading-7 text-slate-500">
                    عبارت دیگری جستجو کن یا دسته «همه» را انتخاب کن.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className={`mt-5 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-violet-200 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-lg ${interactiveClass}`}
                  >
                    پاک کردن فیلترها
                  </button>
                </div>
              </div>
            )}
          </div>

          <aside className="self-start lg:sticky lg:top-[calc(var(--site-header-height,72px)_+_10px)] xl:top-[calc(var(--site-header-height,88px)_+_20px)] lg:z-20 lg:col-start-1 lg:row-start-1">
            <div className="rounded-[26px] border border-violet-100/90 bg-white p-2.5 shadow-[0_18px_60px_rgba(76,29,149,0.10)] sm:p-3">
              <div className="relative h-36 w-full overflow-hidden rounded-[20px] bg-[#f4efff] sm:h-40 lg:h-40">
                <Image
                  src={SUPPORT_IMAGE}
                  alt="پاسخ‌گویی به پرسش‌های کاربران رواج"
                  fill
                  quality={60}
                  sizes="(max-width: 1024px) 100vw, 350px"
                  className="object-contain object-center p-2.5 sm:p-3"
                />
              </div>

              <div className="px-1.5 pb-1.5 pt-3.5 text-center sm:px-2 sm:pt-4">
                <h2 className="text-center text-lg font-black leading-7 text-slate-950 sm:text-xl sm:leading-8">
                  هنوز سؤالت بی‌جواب مانده؟
                </h2>
                <p className="mx-auto mt-1.5 max-w-sm text-center text-[13px] leading-6 text-slate-600 sm:text-sm">
                  {faqSupportDescription}
                </p>

                <div className="mt-3 flex w-full flex-col gap-2.5 overflow-visible">

                  <Link
                    href={CONTACT_HREF}
                    className={`group relative isolate inline-flex min-h-14 w-full overflow-hidden items-center justify-center gap-2.5 rounded-[18px] bg-[#6f2ce8] px-4 text-sm font-extrabold text-white shadow-[0_12px_26px_rgba(111,44,232,0.22)] ring-1 ring-inset ring-white/15 hover:-translate-y-0.5 hover:scale-[1.003] hover:bg-[#6424d7] hover:shadow-[0_16px_30px_rgba(111,44,232,0.28)] sm:text-base ${interactiveClass}`}
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.14),transparent)] opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    />
                    <MessageCircleMore
                      className="size-5 transition-transform duration-300 ease-out group-hover:-rotate-[5deg] group-hover:scale-105 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                    <span className="transition-transform duration-300 ease-out group-hover:scale-[1.015] motion-reduce:transform-none">
                      ارسال پیام
                    </span>
                  </Link>

                  <Link
                    href={SUBMIT_PRODUCT_HREF}
                    className={`group relative isolate inline-flex min-h-14 w-full overflow-hidden items-center justify-center gap-2.5 rounded-[18px] border-[1.5px] border-[#efb21b] bg-white px-4 text-sm font-extrabold text-[#a65800] shadow-[0_9px_22px_rgba(245,158,11,0.08)] hover:-translate-y-0.5 hover:scale-[1.003] hover:bg-[#fff8e8] hover:shadow-[0_13px_26px_rgba(245,158,11,0.14)] sm:text-base ${interactiveClass}`}
                  >
                    <PlusSquare
                      className="size-5 transition-transform duration-300 ease-out group-hover:-rotate-[5deg] group-hover:scale-105 motion-reduce:transform-none"
                      aria-hidden="true"
                    />
                    <span className="transition-transform duration-300 ease-out group-hover:scale-[1.015] motion-reduce:transform-none">
                      معرفی محصول
                    </span>
                  </Link>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="flex min-h-[68px] flex-col items-center justify-center rounded-xl border border-violet-100 bg-gradient-to-b from-white to-violet-50/70 px-2 py-2 text-center shadow-[0_6px_18px_rgba(76,29,149,0.05)]">
                    <div className="flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-slate-800">
                      <UserRound className="size-[18px] text-violet-600" aria-hidden="true" />
                      پاسخ‌های انسانی
                    </div>
                    <span className="mt-0.5 text-[11px] leading-4 text-slate-500">بدون ربات</span>
                  </div>
                  <div className="flex min-h-[68px] flex-col items-center justify-center rounded-xl border border-violet-100 bg-gradient-to-b from-white to-violet-50/70 px-2 py-2 text-center shadow-[0_6px_18px_rgba(76,29,149,0.05)]">
                    <div className="flex items-center justify-center gap-1.5 text-[13px] font-extrabold text-slate-800">
                      <Zap className="size-[18px] text-violet-600" aria-hidden="true" />
                      پشتیبانی سریع
                    </div>
                    <span className="mt-0.5 text-[11px] leading-4 text-slate-500">در کوتاه‌ترین زمان</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <style jsx>{`
        .faq-guide-pulse {
          isolation: isolate;
          transform-origin: center;
          animation: faq-guide-box-pulse 3.8s ease-in-out infinite;
          will-change: transform, box-shadow;
        }

        .faq-guide-pulse::before {
          content: "";
          position: absolute;
          inset: -3px;
          z-index: -1;
          border: 2px solid rgba(245, 158, 11, 0.72);
          border-radius: inherit;
          background: transparent;
          pointer-events: none;
          transform: scale(0.98);
          opacity: 0;
          animation: faq-guide-outline-pulse 3.8s ease-out infinite;
          will-change: transform, opacity;
        }

        @keyframes faq-guide-box-pulse {
          0%,
          100% {
            transform: scale(1);
            box-shadow: 0 8px 24px rgba(109, 40, 217, 0.09);
          }

          50% {
            transform: scale(1.025);
            box-shadow: 0 12px 30px rgba(109, 40, 217, 0.14);
          }
        }

        @keyframes faq-guide-outline-pulse {
          0% {
            transform: scaleX(0.98) scaleY(0.96);
            opacity: 0;
          }

          20% {
            opacity: 0.72;
          }

          72%,
          100% {
            transform: scaleX(1.13) scaleY(1.32);
            opacity: 0;
          }
        }

        .faq-answer-shell {
          grid-template-rows: 0fr;
          opacity: 0;
          will-change: grid-template-rows, opacity;
          transition:
            grid-template-rows 560ms cubic-bezier(0.22, 1, 0.36, 1),
            opacity 380ms ease;
        }

        [data-open="true"] .faq-answer-shell {
          grid-template-rows: 1fr;
          opacity: 1;
        }

        .faq-answer-content {
          transform: translateY(-10px);
          opacity: 0;
          will-change: transform, opacity;
          transition:
            transform 520ms cubic-bezier(0.22, 1, 0.36, 1),
            opacity 360ms ease 70ms;
        }

        [data-open="true"] .faq-answer-content {
          transform: translateY(0);
          opacity: 1;
        }

        .faq-answer-copy {
          transform: translateY(-8px) scale(0.985);
          opacity: 0;
          will-change: transform, opacity;
          transition:
            transform 520ms cubic-bezier(0.22, 1, 0.36, 1) 90ms,
            opacity 340ms ease 110ms;
        }

        [data-open="true"] .faq-answer-copy {
          transform: translateY(0) scale(1);
          opacity: 1;
        }

        [data-open="true"] .faq-question-trigger {
          animation: faq-question-soft-pop 440ms
            cubic-bezier(0.22, 1, 0.36, 1);
        }

        @keyframes faq-question-soft-pop {
          0% {
            transform: scale(0.992);
          }

          55% {
            transform: scale(1.006);
          }

          100% {
            transform: scale(1);
          }
        }

        .faq-filter-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(139, 92, 246, 0.55) transparent;
        }

        .faq-filter-scroll::-webkit-scrollbar {
          height: 5px;
        }

        .faq-filter-scroll::-webkit-scrollbar-track {
          background: transparent;
        }

        .faq-filter-scroll::-webkit-scrollbar-thumb {
          border-radius: 999px;
          background: rgba(139, 92, 246, 0.5);
        }


        @media (min-width: 1280px) {
          .faq-filter-scroll {
            scrollbar-width: none;
          }

          .faq-filter-scroll::-webkit-scrollbar {
            display: none;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .faq-guide-pulse,
          .faq-guide-pulse::before {
            animation: none;
          }

          .faq-guide-pulse {
            transform: none;
          }

          .faq-guide-pulse::before {
            opacity: 0;
          }

          .faq-answer-shell,
          .faq-answer-content,
          .faq-answer-copy {
            transition: none;
          }

          [data-open="true"] .faq-question-trigger {
            animation: none;
          }
        }
      `}</style>
    </main>
  );
}
