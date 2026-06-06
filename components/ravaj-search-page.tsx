"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Bot,
  Box,
  Check,
  ChevronDown,
  Code2,
  Globe2,
  Grid3X3,
  Heart,
  LayoutGrid,
  List,
  MessageCircle,
  Package,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  TrendingUp,
  X,
  Zap,
} from "lucide-react";
import type {
  CategoryKey,
  SearchableItem,
  SearchCategory,
  SearchParamsShape,
  SearchSortKey,
  SearchViewMode,
} from "@/lib/search-types";

const categories: SearchCategory[] = [
  { key: "all", label: "همه", icon: Grid3X3 },
  { key: "tools", label: "ابزار", icon: Zap },
  { key: "apps", label: "اپلیکیشن", icon: Smartphone },
  { key: "websites", label: "وبسایت", icon: Globe2 },
  { key: "physical", label: "محصول فیزیکی", icon: Package },
  { key: "ai", label: "هوش مصنوعی", icon: Bot },
];

const quickSearches = [
  "مدیریت کار تیمی",
  "ترکر وظایف",
  "کانبان",
  "اسپرینت",
  "همکاری آنلاین",
  "زمان‌بندی پروژه",
];

const sidebarPopular = [
  "ابزار مدیریت کار تیمی",
  "نرم‌افزار برنامه‌ریزی پروژه",
  "ترکر وظایف تیمی",
  "کانت چارت آنلاین",
];

const sortItems: { key: SearchSortKey; label: string }[] = [
  { key: "relevant", label: "مرتبط‌ترین" },
  { key: "newest", label: "جدیدترین" },
  { key: "views", label: "بیشترین بازدید" },
  { key: "growth", label: "بیشترین رشد" },
  { key: "popular", label: "محبوب‌ترین" },
];

type RavajSearchPageProps = {
  items: SearchableItem[];
  searchParams?: SearchParamsShape;
  bannerImageSrc?: string;
};

const numberFa = new Intl.NumberFormat("fa-IR");

function normalizePersian(value = "") {
  return value
    .toLowerCase()
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/[ًٌٍَُِّْ]/g, "")
    .trim();
}

function isCategoryKey(value?: string): value is CategoryKey {
  return ["all", "tools", "apps", "websites", "physical", "ai"].includes(value ?? "");
}

function isSortKey(value?: string): value is SearchSortKey {
  return ["relevant", "newest", "views", "growth", "popular"].includes(value ?? "");
}

function isViewMode(value?: string): value is SearchViewMode {
  return value === "grid" || value === "list";
}

function scoreItem(item: SearchableItem, query: string) {
  const q = normalizePersian(query);
  if (!q) return item.isFeatured ? 120 : item.popularity;

  const title = normalizePersian(item.title);
  const subtitle = normalizePersian(item.subtitle);
  const description = normalizePersian(item.description);
  const tags = item.tags.map(normalizePersian);
  const keywords = item.keywords.map(normalizePersian);

  let score = 0;
  if (title === q) score += 160;
  if (title.includes(q)) score += 95;
  if (subtitle.includes(q)) score += 65;
  if (description.includes(q)) score += 35;
  if (tags.some((tag) => tag.includes(q))) score += 45;
  if (keywords.some((keyword) => keyword.includes(q))) score += 78;

  for (const word of q.split(/\s+/).filter(Boolean)) {
    if (title.includes(word)) score += 20;
    if (subtitle.includes(word)) score += 14;
    if (description.includes(word)) score += 8;
    if (keywords.some((keyword) => keyword.includes(word))) score += 12;
  }

  return score + item.popularity / 4 + item.growth;
}

function buildSearchHref(params: Record<string, string | number | boolean | undefined>) {
  const urlParams = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === "" || value === false) return;
    urlParams.set(key, String(value));
  });
  const queryString = urlParams.toString();
  return queryString ? `/search?${queryString}` : "/search";
}

function VisualIcon({ type, bright = false }: { type: SearchableItem["visual"]["icon"]; bright?: boolean }) {
  const white = bright ? "text-white" : "text-violet-700";
  if (type === "check") return <Check className={`h-11 w-11 ${white}`} strokeWidth={3.2} />;
  if (type === "code") return <Code2 className={`h-10 w-10 ${white}`} />;
  if (type === "box") return <Box className={`h-10 w-10 ${white}`} />;
  if (type === "grid") return <Grid3X3 className={`h-10 w-10 ${white}`} />;
  if (type === "rhino") return <span className="text-4xl">🦏</span>;
  if (type === "chat") return <MessageCircle className={`h-11 w-11 ${white}`} />;
  return <LayoutGrid className={`h-10 w-10 ${white}`} />;
}

function SearchBannerGraphic({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt="تصویر سه‌بعدی جستجو در رواج"
        onError={() => setFailed(true)}
        className="h-[210px] w-[300px] object-contain drop-shadow-[0_34px_65px_rgba(109,40,217,0.24)] md:h-[270px] md:w-[390px] lg:h-[295px] lg:w-[430px]"
      />
    );
  }

  return (
    <div className="relative h-[210px] w-[300px] md:h-[270px] md:w-[390px] lg:h-[295px] lg:w-[430px]" aria-hidden="true">
      <div className="absolute left-[78px] top-4 h-36 w-36 rounded-full border-[24px] border-violet-700 bg-white shadow-[inset_0_10px_24px_rgba(255,255,255,0.75),0_28px_60px_rgba(109,40,217,0.26)] md:left-[112px] md:h-44 md:w-44 md:border-[30px] lg:left-[120px] lg:h-48 lg:w-48" />
      <div className="absolute left-[198px] top-[126px] h-28 w-14 rotate-[-42deg] rounded-full bg-gradient-to-b from-violet-600 to-violet-800 shadow-[0_22px_40px_rgba(109,40,217,0.30)] md:left-[248px] md:top-[156px] md:h-32 md:w-16 lg:left-[264px] lg:top-[170px]" />
      <div className="absolute bottom-7 left-8 h-16 w-20 rotate-[-14deg] rounded-2xl bg-gradient-to-br from-amber-300 to-orange-500 shadow-[0_24px_38px_rgba(245,158,11,0.26)] md:bottom-8 md:left-14 md:h-20 md:w-24" />
      <div className="absolute right-8 top-14 rounded-[1.35rem] bg-pink-100/95 px-6 py-4 shadow-[0_22px_45px_rgba(190,24,93,0.10)] md:right-16">
        <span className="text-3xl leading-none text-violet-700">•••</span>
      </div>
      <span className="absolute left-2 top-24 h-7 w-7 rounded-full bg-violet-700 shadow-lg" />
      <span className="absolute bottom-20 right-3 h-5 w-5 rounded-full bg-amber-400 shadow-lg" />
      <span className="absolute bottom-8 left-52 h-5 w-5 rounded-full bg-violet-700 shadow-lg" />
    </div>
  );
}

function CategoryPill({ category, active, href }: { category: SearchCategory; active: boolean; href: string }) {
  const Icon = category.icon ?? Grid3X3;
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "group inline-flex min-w-[112px] cursor-pointer items-center justify-center gap-2 rounded-2xl border px-5 py-3 text-sm font-black transition-all duration-300 ease-out hover:scale-[1.03] active:scale-[0.97]",
        active
          ? "border-violet-700 bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 text-white shadow-[0_18px_35px_rgba(109,40,217,0.24)]"
          : "border-white/80 bg-white/90 text-slate-600 shadow-[0_10px_25px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95),0_18px_38px_rgba(109,40,217,0.13)]",
      ].join(" ")}
    >
      <Icon className="h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover:-rotate-12 group-hover:scale-110" />
      {category.label}
    </Link>
  );
}

function Metric({ icon, value, label }: { icon: ReactNode; value: string | number; label: string }) {
  return (
    <div className="flex min-w-0 items-center justify-center gap-2 px-4 text-center">
      <span className="text-violet-700">{icon}</span>
      <div className="leading-tight">
        <div className="text-sm font-black text-slate-950">{typeof value === "number" ? numberFa.format(value) : value}</div>
        <div className="mt-1 text-[11px] font-bold text-slate-400">{label}</div>
      </div>
    </div>
  );
}

function MiniProductArt({ item, large = false }: { item: SearchableItem; large?: boolean }) {
  return (
    <div
      className={`relative overflow-hidden rounded-[1.55rem] bg-gradient-to-br ${item.visual.from} ${item.visual.to} ${large ? "h-36" : "h-32"} shadow-inner transition-transform duration-500 ease-out group-hover:scale-[1.02]`}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(255,255,255,0.45),transparent_25%),radial-gradient(circle_at_82%_76%,rgba(255,255,255,0.20),transparent_34%)]" />
      <div className="absolute left-6 top-7 h-16 w-28 rounded-2xl bg-white/20 backdrop-blur-sm" />
      <span className="absolute left-10 top-12 h-2.5 w-20 rounded-full bg-white/30" />
      <span className="absolute left-10 top-[4.6rem] h-2.5 w-14 rounded-full bg-white/20" />
      <div className="absolute right-6 top-7 flex h-20 w-20 items-center justify-center rounded-[1.65rem] bg-white/90 shadow-[0_22px_45px_rgba(15,23,42,0.16)]">
        <VisualIcon type={item.visual.icon} />
      </div>
      <span className="absolute bottom-4 right-9 h-3.5 w-3.5 rounded-full bg-amber-300" />
      <span className="absolute bottom-[2.65rem] right-16 h-2.5 w-2.5 rounded-full bg-white/50" />
    </div>
  );
}

function FeaturedResultCard({ item, saved, onSave }: { item: SearchableItem; saved: boolean; onSave: () => void }) {
  return (
    <article className="group/featured relative overflow-hidden rounded-[2.15rem] border border-amber-300/90 bg-white p-3 shadow-[0_28px_85px_rgba(109,40,217,0.10)] transition-all duration-500 ease-out hover:-translate-y-1 hover:shadow-[0_34px_100px_rgba(109,40,217,0.18)]">
      <div className="pointer-events-none absolute inset-0 rounded-[2.15rem] bg-[linear-gradient(135deg,rgba(250,204,21,0.13),transparent_35%,rgba(124,58,237,0.08))]" />
      <div className={`relative overflow-hidden rounded-[1.8rem] bg-gradient-to-l ${item.visual.from} ${item.visual.to} p-6 text-white`}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_20%,rgba(255,255,255,0.23),transparent_22%),radial-gradient(circle_at_72%_70%,rgba(255,255,255,0.15),transparent_31%)]" />
        <div className="relative grid gap-6 lg:grid-cols-[1.05fr_1fr_auto] lg:items-center">
          <div className="min-h-32 rounded-[1.55rem] bg-white/10 p-5 backdrop-blur-md">
            <div className="mb-5 flex gap-2">
              <span className="h-3 w-3 rounded-full bg-amber-300" />
              <span className="h-3 w-3 rounded-full bg-white/40" />
              <span className="h-3 w-3 rounded-full bg-white/40" />
            </div>
            <div className="space-y-3">
              <span className="block h-4 w-44 rounded-full bg-white/30" />
              <span className="block h-4 w-36 rounded-full bg-white/20" />
              <span className="block h-4 w-28 rounded-full bg-white/20" />
            </div>
          </div>

          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/20 px-3 py-1.5 text-xs font-black backdrop-blur-sm">
              <Sparkles className="h-4 w-4" />
              {item.subtitle}
            </div>
            <h2 className="flex items-center gap-2 text-3xl font-black tracking-tight md:text-4xl">
              {item.title}
              {item.isVerified ? <BadgeCheck className="h-6 w-6 fill-white/20" /> : null}
            </h2>
            <p className="mt-4 max-w-md text-sm font-bold leading-7 text-white/90">{item.description}</p>
          </div>

          <div className="flex h-28 w-28 items-center justify-center rounded-[2rem] bg-white text-violet-700 shadow-2xl">
            <VisualIcon type={item.visual.icon} />
          </div>
        </div>
      </div>

      <div className="relative grid items-center gap-4 px-2 py-4 lg:grid-cols-[1fr_auto_auto]">
        <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-100 rounded-2xl bg-slate-50/70 py-2">
          <Metric icon={<Zap className="h-4 w-4" />} value={item.priceLabel} label="بازدید" />
          <Metric icon={<MessageCircle className="h-4 w-4" />} value={item.comments} label="نظر" />
          <Metric icon={<TrendingUp className="h-4 w-4 text-emerald-500" />} value={`+${numberFa.format(item.growth)}٪`} label="رشد" />
        </div>

        <button
          type="button"
          onClick={onSave}
          className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-5 py-4 text-sm font-black transition active:scale-[0.98] ${
            saved ? "border-violet-200 bg-violet-50 text-violet-700 shadow-[0_14px_30px_rgba(109,40,217,0.12)]" : "border-slate-200 bg-white text-slate-500 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_16px_35px_rgba(109,40,217,0.14)]"
          }`}
        >
          <Heart className={`h-5 w-5 ${saved ? "fill-violet-700" : ""}`} />
          {saved ? "ذخیره شد" : "ذخیره"}
        </button>

        <Link
          href={`/products/${item.id}`}
          className="group/featured-cta inline-flex h-14 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[1.6rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 px-10 text-sm font-black text-white shadow-lg shadow-violet-600/25 ring-1 ring-white/20 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-xl hover:shadow-violet-600/35 active:scale-[0.98] lg:min-w-[260px]"
        >
          <span className="relative">مشاهده محصول</span>
          <ArrowLeft className="relative h-5 w-5 transform-gpu transition-transform duration-300 ease-out group-hover/featured-cta:-translate-x-1.5" />
        </Link>
      </div>
    </article>
  );
}

function ProductCard({ item, index, listView, saved, onSave }: { item: SearchableItem; index: number; listView: boolean; saved: boolean; onSave: () => void }) {
  return (
    <article
      className={`group relative overflow-hidden rounded-[1.9rem] border border-white/80 bg-white/95 p-2.5 shadow-[0_18px_50px_rgba(15,23,42,0.055)] transition-all duration-500 ease-out xl:hover:-translate-y-1 xl:hover:border-violet-200 xl:hover:shadow-[0_28px_70px_rgba(124,58,237,0.16)] ${
        listView ? "grid gap-4 md:grid-cols-[280px_1fr]" : "flex h-full flex-col"
      }`}
    >
      <div className="relative">
        <MiniProductArt item={item} large={listView} />
        <span className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-xs font-black text-slate-600 shadow-sm">
          {numberFa.format(index + 1)}
        </span>
      </div>

      <div className="p-2.5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-black tracking-tight text-slate-950">{item.title}</h3>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {item.tags.slice(0, 2).map((tag) => (
                <span key={tag} className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-black text-violet-700">
                  {tag}
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={onSave}
            className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-2xl shadow-sm transition active:scale-95 ${
              saved ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-400 hover:bg-violet-50 hover:text-violet-700"
            }`}
            aria-label={saved ? "حذف از ذخیره‌ها" : "ذخیره محصول"}
          >
            <Heart className={`h-5 w-5 ${saved ? "fill-white" : ""}`} />
          </button>
        </div>

        <p className="min-h-10 text-[13px] font-medium leading-7 text-slate-500">{item.description}</p>

        <div className="mt-3 grid grid-cols-3 gap-2 text-center text-xs font-black">
          <div className="rounded-2xl bg-slate-50 p-1.5 text-slate-600">
            <Zap className="mx-auto mb-1 h-4 w-4 text-violet-700" />
            {item.priceLabel}
            <span className="block text-[10px] text-slate-400">بازدید</span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-1.5 text-slate-600">
            <MessageCircle className="mx-auto mb-1 h-4 w-4 text-violet-700" />
            {numberFa.format(item.comments)}
            <span className="block text-[10px] text-slate-400">نظر</span>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-1.5 text-emerald-600">
            <TrendingUp className="mx-auto mb-1 h-4 w-4" />+{numberFa.format(item.growth)}٪
            <span className="block text-[10px] text-slate-400">رشد</span>
          </div>
        </div>

        <Link
          href={`/products/${item.id}`}
          className="group/cta mt-3 flex h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[1.45rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 text-xs font-black text-white shadow-lg shadow-violet-600/25 ring-1 ring-white/15 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-xl hover:shadow-violet-600/35 active:scale-[0.98] sm:h-14 sm:text-sm lg:hidden"
        >
          <span className="relative">مشاهده محصول</span>
          <ArrowLeft className="relative h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover/cta:-translate-x-1.5" />
        </Link>
      </div>

      <Link
        href={`/products/${item.id}`}
        className="group/cta pointer-events-none absolute bottom-12 left-1/2 z-30 hidden h-14 w-[84%] -translate-x-1/2 cursor-pointer items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-[1.55rem] bg-gradient-to-l from-violet-700 via-purple-600 to-violet-500 px-5 text-sm font-black text-white opacity-0 shadow-lg shadow-violet-600/25 ring-1 ring-white/15 [clip-path:inset(0_50%_0_50%_round_1.35rem)] transition-[clip-path,opacity,box-shadow,transform] duration-300 ease-out will-change-[clip-path,opacity] hover:shadow-xl hover:shadow-violet-600/35 active:scale-[0.98] group-hover:pointer-events-auto group-hover:opacity-100 group-hover:[clip-path:inset(0_0%_0_0%_round_1.35rem)] lg:flex"
      >
        <span className="relative">مشاهده محصول</span>
        <ArrowLeft className="relative h-4 w-4 transform-gpu transition-transform duration-300 ease-out will-change-transform group-hover/cta:-translate-x-1.5" />
      </Link>
    </article>
  );
}

function SidebarFilter({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="relative overflow-visible rounded-[1.85rem] border border-white/80 bg-white/95 p-5 shadow-[0_22px_60px_rgba(15,23,42,0.055)] backdrop-blur">
      <h3 className="mb-5 text-lg font-black text-slate-950">{title}</h3>
      {children}
    </section>
  );
}

function AdvancedToggle({ label, active, href }: { label: string; active: boolean; href: string }) {
  return (
    <Link href={href} className="flex cursor-pointer items-center justify-between gap-4 rounded-2xl px-3 py-2.5 text-sm font-black text-slate-600 transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]">
      <span>{label}</span>
      <span className={`relative inline-flex h-6 w-11 rounded-full p-1 transition ${active ? "bg-violet-700" : "bg-slate-200"}`}>
        <span className={`h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${active ? "translate-x-[-20px]" : ""}`} />
      </span>
    </Link>
  );
}

function MiniDropdown({ label, options }: { label: string; options: { label: string; href: string; active?: boolean }[] }) {
  const activeLabel = options.find((option) => option.active)?.label ?? options[0]?.label ?? "همه";

  return (
    <details className="group/dropdown relative z-[70] min-w-0 focus-within:z-[999] open:z-[999]">
      <summary className="flex cursor-pointer list-none items-center justify-between rounded-2xl border border-slate-200 bg-white px-3 py-2 text-sm font-black text-slate-500 transition-all duration-300 ease-out hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98] [&::-webkit-details-marker]:hidden">
        <span className="truncate">{label}: {activeLabel}</span>
        <ChevronDown className="h-4 w-4 shrink-0 transform-gpu transition-transform duration-300 ease-out group-open/dropdown:rotate-180 group-hover/dropdown:-rotate-12" />
      </summary>
      <div className="relative z-[9999] mt-2 w-full overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-[0_22px_55px_rgba(15,23,42,0.12)]">
        {options.map((option) => (
          <Link
            key={option.label}
            href={option.href}
            className={`block cursor-pointer rounded-xl px-3 py-2 text-sm font-black transition-all duration-200 ${
              option.active ? "bg-violet-50 text-violet-700 shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)]" : "text-slate-500 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)]"
            }`}
          >
            {option.label}
          </Link>
        ))}
      </div>
    </details>
  );
}

export default function RavajSearchPage({ items, searchParams, bannerImageSrc }: RavajSearchPageProps) {
  const initialQuery = typeof searchParams?.q === "string" ? searchParams.q.trim() : "ابزار مدیریت پروژه";
  const [searchText, setSearchText] = useState(initialQuery);
  const q = searchText.trim();
  const category = isCategoryKey(searchParams?.category) ? searchParams.category : "all";
  const sort = isSortKey(searchParams?.sort) ? searchParams.sort : "relevant";
  const view = isViewMode(searchParams?.view) ? searchParams.view : "grid";
  const onlyIranian = searchParams?.iranian === "1";
  const onlyFree = searchParams?.free === "1";
  const onlyTrial = searchParams?.trial === "1";
  const [visibleCount, setVisibleCount] = useState(6);
  const [savedItems, setSavedItems] = useState<Set<string>>(new Set());

  const scoredItems = useMemo(() => {
    return items
      .map((item) => ({ item, score: scoreItem(item, q) }))
      .filter(({ item, score }) => {
        if (q && score <= 10) return false;
        if (category !== "all" && item.category !== category) return false;
        if (onlyIranian && !item.isIranian) return false;
        if (onlyFree && !item.isFree) return false;
        if (onlyTrial && !item.hasTrial) return false;
        return true;
      })
      .sort((a, b) => {
        if (sort === "newest") return new Date(b.item.createdAt).getTime() - new Date(a.item.createdAt).getTime();
        if (sort === "views") return b.item.views - a.item.views;
        if (sort === "growth") return b.item.growth - a.item.growth;
        if (sort === "popular") return b.item.popularity - a.item.popularity;
        return b.score - a.score;
      });
  }, [items, q, category, onlyIranian, onlyFree, onlyTrial, sort]);

  const bestMatch = scoredItems[0]?.item;
  const restItems = bestMatch ? scoredItems.slice(1).map(({ item }) => item) : [];
  const visibleItems = restItems.slice(0, visibleCount);
  const canLoadMore = visibleCount < restItems.length;
  const resultCount = scoredItems.length ? Math.max(124, scoredItems.length) : 0;
  const selectedSort = sortItems.find((item) => item.key === sort)?.label ?? "مرتبط‌ترین";

  const hrefBase = {
    q: q || undefined,
    category: category === "all" ? undefined : category,
    sort: sort === "relevant" ? undefined : sort,
    view: view === "grid" ? undefined : view,
    iranian: onlyIranian ? "1" : undefined,
    free: onlyFree ? "1" : undefined,
    trial: onlyTrial ? "1" : undefined,
  };

  const toggleSaved = (id: string) => {
    setSavedItems((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#fbf7ff] bg-[radial-gradient(circle_at_88%_0%,rgba(124,58,237,0.18),transparent_30%),radial-gradient(circle_at_12%_10%,rgba(251,191,36,0.16),transparent_24%),radial-gradient(circle_at_45%_55%,rgba(236,72,153,0.06),transparent_30%),linear-gradient(180deg,#ffffff_0%,#fbf7ff_34%,#f2f5ff_100%)] text-slate-900"
    >
      <section className="w-full px-3 pt-5 sm:px-5 sm:pt-7 lg:px-8">
        <div className="relative w-full overflow-hidden rounded-[2.4rem] border border-white/95 bg-white/85 px-5 py-8 shadow-[0_32px_110px_rgba(109,40,217,0.13)] backdrop-blur-xl md:px-10 md:py-10 lg:px-14">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_40%,rgba(124,58,237,0.16),transparent_26%),radial-gradient(circle_at_82%_20%,rgba(251,191,36,0.15),transparent_20%),linear-gradient(135deg,rgba(255,255,255,0.88),rgba(250,245,255,0.72))]" />
          <div className="relative mx-auto grid max-w-[1500px] items-center gap-8 lg:grid-cols-[430px_minmax(0,1fr)]" dir="ltr">
            <div className="flex justify-center lg:justify-start">
              <SearchBannerGraphic src={bannerImageSrc} />
            </div>

            <div dir="rtl" className="mx-auto w-full max-w-4xl lg:mr-auto">
              <h1 className="text-center text-4xl font-black leading-tight tracking-[-0.04em] text-slate-950 md:text-6xl lg:text-right">
                به <span className="bg-gradient-to-l from-violet-700 via-fuchsia-600 to-violet-500 bg-clip-text text-transparent">دنبال</span> چه میگردی؟
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-center text-base font-bold leading-8 text-slate-500 lg:mx-0 lg:text-right">
                اسم محصول، ابزار، ایده یا نیازی که می‌خواهی پیدا کنی را بنویس؛ رواج نزدیک‌ترین نتیجه‌ها را بالاتر و درشت‌تر نشان می‌دهد.
              </p>

              <form action="/search" method="get" className="mx-auto mt-7 flex max-w-3xl items-center gap-3 rounded-full border border-violet-100/80 bg-white/95 px-4 py-3 shadow-[0_20px_55px_rgba(109,40,217,0.10)] transition-all duration-300 focus-within:-translate-y-0.5 focus-within:border-violet-300 focus-within:shadow-[0_26px_70px_rgba(109,40,217,0.18)] lg:mx-0">
                <button type="submit" className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-slate-950 text-white shadow-[0_10px_24px_rgba(15,23,42,0.14)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-700 hover:shadow-[0_14px_30px_rgba(109,40,217,0.22)]" aria-label="جستجو">
                  <Search className="h-5 w-5" />
                </button>
                <input
                  name="q"
                  value={searchText}
                  onChange={(event) => setSearchText(event.target.value)}
                  placeholder="مثلاً ابزار مدیریت پروژه، اپلیکیشن حسابداری یا محصول دست‌ساز"
                  className="min-w-0 flex-1 bg-transparent py-2 text-right text-base font-black text-slate-900 outline-none placeholder:font-bold placeholder:text-slate-400"
                />
                {category !== "all" ? <input type="hidden" name="category" value={category} /> : null}
                {sort !== "relevant" ? <input type="hidden" name="sort" value={sort} /> : null}
                {view !== "grid" ? <input type="hidden" name="view" value={view} /> : null}
                {onlyIranian ? <input type="hidden" name="iranian" value="1" /> : null}
                {onlyFree ? <input type="hidden" name="free" value="1" /> : null}
                {onlyTrial ? <input type="hidden" name="trial" value="1" /> : null}
                <button
                  type="button"
                  onClick={() => setSearchText("")}
                  className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-violet-700 active:scale-95"
                  aria-label="پاک کردن متن جستجو"
                >
                  <X className="h-5 w-5" />
                </button>
              </form>

              <div className="mt-6 flex flex-wrap justify-center gap-3 lg:justify-start">
                {categories.map((item) => (
                  <CategoryPill
                    key={item.key}
                    category={item}
                    active={category === item.key}
                    href={buildSearchHref({ ...hrefBase, category: item.key === "all" ? undefined : item.key })}
                  />
                ))}
              </div>

              <p className="mt-7 text-center text-lg font-black text-slate-700 lg:text-right">
                {q ? (
                  <>
                    <span className="text-violet-700">{numberFa.format(resultCount)}</span> مورد نزدیک به « <span className="text-violet-700">{q}</span> » پیدا شد
                  </>
                ) : (
                  <>همه نتیجه‌های قابل جستجو را می‌بینی؛ یک عبارت بنویس تا نزدیک‌ترین‌ها بالاتر بیایند.</>
                )}
              </p>
            </div>
          </div>
        </div>

        <div className="mx-auto mt-5 flex max-w-[1500px] flex-wrap items-center gap-3 rounded-[1.6rem] border border-white/90 bg-white/80 px-5 py-4 shadow-[0_18px_55px_rgba(15,23,42,0.055)] backdrop-blur-xl">
          <div className="flex items-center gap-2 border-l border-slate-200 pl-5 text-base font-black text-slate-950">
            <TrendingUp className="h-5 w-5 text-violet-700" />
            جست‌وجوهای پرطرفدار:
          </div>
          {quickSearches.map((item) => (
            <Link key={item} href={buildSearchHref({ q: item })} className="cursor-pointer rounded-full border border-slate-200 bg-white/80 px-5 py-2 text-sm font-black text-slate-500 transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_6px_6px_12px_rgba(109,40,217,0.08),inset_-6px_-6px_12px_rgba(255,255,255,0.95),0_12px_26px_rgba(109,40,217,0.10)] active:scale-[0.98]">
              {item}
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto grid max-w-[1500px] gap-7 px-3 py-7 sm:px-5 lg:grid-cols-[minmax(0,1fr)_320px] lg:px-8" dir="ltr">
        <div dir="rtl" className="min-w-0">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <details className="relative">
              <summary className="inline-flex cursor-pointer list-none items-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-5 py-3 text-sm font-black text-slate-600 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:text-violet-700 [&::-webkit-details-marker]:hidden">
                <ChevronDown className="h-4 w-4" />
                {selectedSort}
              </summary>
              <div className="absolute right-0 z-30 mt-2 w-48 overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-[0_25px_60px_rgba(15,23,42,0.12)]">
                {sortItems.map((item) => (
                  <Link key={item.key} href={buildSearchHref({ ...hrefBase, sort: item.key === "relevant" ? undefined : item.key })} className={`block cursor-pointer rounded-xl px-3 py-2 text-sm font-black transition-all duration-200 ${sort === item.key ? "bg-violet-50 text-violet-700" : "text-slate-500 hover:bg-slate-50 hover:text-violet-700"}`}>
                    {item.label}
                  </Link>
                ))}
              </div>
            </details>

            <div className="flex items-center gap-3">
              <span className="text-sm font-black text-slate-500">نمایش:</span>
              <Link href={buildSearchHref({ ...hrefBase, view: "list" })} className={`cursor-pointer rounded-2xl border p-3 transition-all duration-200 ${view === "list" ? "border-violet-200 bg-violet-50 text-violet-700" : "border-white bg-white text-slate-400 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-sm"}`}>
                <List className="h-5 w-5" />
              </Link>
              <Link href={buildSearchHref({ ...hrefBase, view: "grid" })} className={`cursor-pointer rounded-2xl border p-3 transition-all duration-200 ${view === "grid" ? "border-violet-200 bg-violet-50 text-violet-700" : "border-white bg-white text-slate-400 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 hover:shadow-sm"}`}>
                <LayoutGrid className="h-5 w-5" />
              </Link>
            </div>
          </div>

          {bestMatch ? <FeaturedResultCard item={bestMatch} saved={savedItems.has(bestMatch.id)} onSave={() => toggleSaved(bestMatch.id)} /> : null}

          <div className={`mt-5 grid gap-5 ${view === "list" ? "grid-cols-1" : "md:grid-cols-2 xl:grid-cols-3"}`}>
            {visibleItems.map((item, index) => (
              <ProductCard
                key={item.id}
                item={item}
                index={index}
                listView={view === "list"}
                saved={savedItems.has(item.id)}
                onSave={() => toggleSaved(item.id)}
              />
            ))}
          </div>

          {!bestMatch ? (
            <div className="rounded-[2rem] border border-white/90 bg-white px-6 py-16 text-center shadow-sm">
              <Search className="mx-auto mb-5 h-12 w-12 text-violet-700" />
              <h2 className="text-2xl font-black">نتیجه‌ای پیدا نشد</h2>
              <p className="mt-3 text-sm leading-7 text-slate-500">عبارت کوتاه‌تر یا دسته‌بندی دیگری را امتحان کن.</p>
            </div>
          ) : null}

          {canLoadMore ? (
            <button
              type="button"
              onClick={() => setVisibleCount((count) => count + 6)}
              className="mx-auto mt-8 flex w-full max-w-md cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/90 bg-white/90 px-6 py-4 text-sm font-black text-slate-600 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_16px_36px_rgba(109,40,217,0.14)] active:scale-[0.98]"
            >
              مشاهده نتایج بیشتر
              <ChevronDown className="h-4 w-4" />
            </button>
          ) : bestMatch ? (
            <div className="mx-auto mt-8 max-w-md rounded-2xl border border-white/90 bg-white/70 px-6 py-4 text-center text-sm font-black text-slate-400 shadow-sm">
              همه نتایج قابل نمایش دیده شد
            </div>
          ) : null}
        </div>

        <aside dir="rtl" className="space-y-5 lg:sticky lg:top-5 lg:self-start">
          <section className="relative overflow-visible rounded-[1.85rem] border border-white/90 bg-white/95 p-5 shadow-[0_24px_65px_rgba(15,23,42,0.06)] backdrop-blur">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-2xl font-black text-slate-950">فیلترها</h2>
              <SlidersHorizontal className="h-6 w-6 text-violet-700" />
            </div>
            <h3 className="mb-4 font-black">دسته‌بندی</h3>
            <div className="space-y-2">
              {categories.map((item) => {
                const Icon = item.icon ?? Grid3X3;
                const count = item.key === "all" ? 124 : items.filter((product) => product.category === item.key).length * 10 + 4;
                return (
                  <Link key={item.key} href={buildSearchHref({ ...hrefBase, category: item.key === "all" ? undefined : item.key })} className="group/filter flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-sm font-black transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]">
                    <span className={`flex items-center gap-2 ${category === item.key ? "text-violet-700" : "text-slate-500"}`}>
                      <span className={`h-4 w-4 rounded-full border ${category === item.key ? "border-violet-700 bg-violet-700 ring-4 ring-violet-100" : "border-slate-300"}`} />
                      {item.label}
                    </span>
                    <span className="flex items-center gap-2 text-slate-400">
                      {numberFa.format(count)}
                      <Icon className="h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110" />
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <SidebarFilter title="مرتب‌سازی">
            <div className="space-y-2">
              {sortItems.map((item) => (
                <Link key={item.key} href={buildSearchHref({ ...hrefBase, sort: item.key === "relevant" ? undefined : item.key })} className="flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-sm font-black text-slate-500 transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]">
                  {item.label}
                  <span className={`h-4 w-4 rounded-full border ${sort === item.key ? "border-violet-700 bg-violet-700 ring-4 ring-violet-100" : "border-slate-300"}`} />
                </Link>
              ))}
            </div>
          </SidebarFilter>

          <SidebarFilter title="فیلترهای پیشرفته">
            <AdvancedToggle label="فقط محصولات ایرانی" active={onlyIranian} href={buildSearchHref({ ...hrefBase, iranian: onlyIranian ? undefined : "1" })} />
            <AdvancedToggle label="رایگان" active={onlyFree} href={buildSearchHref({ ...hrefBase, free: onlyFree ? undefined : "1" })} />
            <AdvancedToggle label="دارای نسخه آزمایشی" active={onlyTrial} href={buildSearchHref({ ...hrefBase, trial: onlyTrial ? undefined : "1" })} />
            <div className="relative z-[80] mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              <MiniDropdown
                label="رشد"
                options={[
                  { label: "همه", href: buildSearchHref({ ...hrefBase, sort: undefined }), active: sort === "relevant" },
                  { label: "بیشترین رشد", href: buildSearchHref({ ...hrefBase, sort: "growth" }), active: sort === "growth" },
                  { label: "محبوب‌ترین", href: buildSearchHref({ ...hrefBase, sort: "popular" }), active: sort === "popular" },
                ]}
              />
              <MiniDropdown
                label="محصول"
                options={[
                  { label: "همه", href: buildSearchHref({ ...hrefBase, iranian: undefined }), active: !onlyIranian },
                  { label: "ایرانی", href: buildSearchHref({ ...hrefBase, iranian: "1" }), active: onlyIranian },
                ]}
              />
            </div>
          </SidebarFilter>

          <SidebarFilter title="جست‌وجوهای پرطرفدار">
            <div className="space-y-3">
              {sidebarPopular.map((item) => (
                <Link key={item} href={buildSearchHref({ q: item })} className="group/filter flex cursor-pointer items-center justify-between rounded-2xl px-3 py-2 text-sm font-black text-slate-500 transition-all duration-300 ease-out hover:bg-violet-50 hover:text-violet-700 hover:shadow-[inset_7px_7px_14px_rgba(109,40,217,0.10),inset_-7px_-7px_14px_rgba(255,255,255,0.95)] active:scale-[0.98]">
                  {item}
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-50 text-violet-700">
                    <Search className="h-4 w-4 transform-gpu transition-transform duration-300 ease-out group-hover/filter:-rotate-12 group-hover/filter:scale-110" />
                  </span>
                </Link>
              ))}
            </div>
          </SidebarFilter>
        </aside>
      </section>
    </main>
  );
}
