"use client";

import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  Box,
  CalendarDays,
  Download,
  Eye,
  Heart,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Rocket,
  Share2,
  ShoppingCart,
  TrendingUp,
  Trophy,
  Users,
  WalletCards,
} from "lucide-react";

/**
 * نسخه v33: دکمه‌های صفحه فعال شدند؛ دکمه ساخت کارت به اشتراک‌گذاری تغییر کرد، ذخیره تصویر PNG شد و انیمیشن هاور اضافه شد
 * نام فایل در پروژه: جزئیات تغییر داده شده
 * مسیر پیشنهادی در Next.js:
 * app/weekly-discovery/page.tsx
 *
 * تصویر بنر:
 * public/images/weekly-box.png
 */

type ItemType = "product" | "idea" | "campaign";
type FilterType = "all" | ItemType;

type WeeklyItem = {
  id: number;
  type: ItemType;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  emoji: string;
  imageTone: string;
};

const weeklyItems: WeeklyItem[] = [
  {
    id: 1,
    type: "idea",
    title: "گلدون خودآبی هوشمند",
    creator: "مریم احمدی",
    description: "گلدانی که رطوبت خاک را می‌سنجد و زمان آب‌دهی را تنظیم می‌کند.",
    likes: 18986,
    views: 21200,
    comments: 612,
    buyIntent: 2350,
    growth: 38,
    emoji: "🪴",
    imageTone: "from-violet-100 via-fuchsia-50 to-emerald-50",
  },
  {
    id: 2,
    type: "product",
    title: "ایرباد هوشمند صدا",
    creator: "تسکینو",
    description: "ایرباد کم‌نویز برای کار، تماس و مطالعه با کیفیت صدای بهتر.",
    likes: 12430,
    views: 12500,
    comments: 424,
    buyIntent: 1890,
    growth: 24,
    emoji: "🎧",
    imageTone: "from-violet-100 via-purple-50 to-indigo-50",
  },
  {
    id: 3,
    type: "campaign",
    title: "نهال امید",
    creator: "برای زمین سبزتر",
    description: "کمپین همراهی برای تولید بسته‌های کوچک کاشت خانگی.",
    likes: 10328,
    views: 15200,
    comments: 298,
    buyIntent: 0,
    growth: 19,
    emoji: "🌳",
    imageTone: "from-emerald-100 via-lime-50 to-amber-50",
  },
  {
    id: 4,
    type: "product",
    title: "ماگ دمای هوشمند",
    creator: "هومینو",
    description: "ماگی برای حفظ دمای نوشیدنی در طول روز.",
    likes: 8452,
    views: 9400,
    comments: 261,
    buyIntent: 980,
    growth: 11,
    emoji: "☕",
    imageTone: "from-slate-100 via-violet-50 to-stone-50",
  },
  {
    id: 5,
    type: "idea",
    title: "ردیاب وسایل بلوتوثی",
    creator: "علیرضا نوری",
    description: "تگ کوچکی برای پیدا کردن کلید، کیف و وسایل گم‌شده.",
    likes: 6971,
    views: 7800,
    comments: 210,
    buyIntent: 740,
    growth: 15,
    emoji: "📍",
    imageTone: "from-pink-100 via-fuchsia-50 to-violet-50",
  },
  {
    id: 6,
    type: "campaign",
    title: "پاکسازی ساحل",
    creator: "سپهر پاک",
    description: "ساخت کیت‌های ساده جمع‌آوری زباله برای گروه‌های محلی.",
    likes: 6120,
    views: 9200,
    comments: 187,
    buyIntent: 0,
    growth: 17,
    emoji: "🏖️",
    imageTone: "from-sky-100 via-cyan-50 to-amber-50",
  },
  {
    id: 7,
    type: "product",
    title: "چراغ مطالعه خمیده",
    creator: "روشنک",
    description: "چراغ کم‌مصرف برای میز کار و مطالعه.",
    likes: 5610,
    views: 5100,
    comments: 144,
    buyIntent: 610,
    growth: 13,
    emoji: "💡",
    imageTone: "from-violet-100 via-blue-50 to-indigo-50",
  },
  {
    id: 8,
    type: "idea",
    title: "دفتر برنامه‌ریزی عادت",
    creator: "سارا زمانی",
    description: "دفتر مینیمال برای ردیابی عادت‌ها و هدف‌ها.",
    likes: 4982,
    views: 4400,
    comments: 112,
    buyIntent: 530,
    growth: 21,
    emoji: "📝",
    imageTone: "from-emerald-100 via-white to-violet-100",
  },
  {
    id: 9,
    type: "campaign",
    title: "گرمای مهربانی",
    creator: "جمع‌آوری لباس زمستانی",
    description: "دعوت به همراهی برای آماده‌سازی بسته‌های گرم زمستانی.",
    likes: 4320,
    views: 3500,
    comments: 98,
    buyIntent: 0,
    growth: 12,
    emoji: "💝",
    imageTone: "from-rose-100 via-orange-50 to-amber-50",
  },
  {
    id: 10,
    type: "product",
    title: "بطری هوشمند آب",
    creator: "هیدرویار",
    description: "بطری یادآور نوشیدن آب با نشانگر مصرف روزانه.",
    likes: 3890,
    views: 4100,
    comments: 93,
    buyIntent: 440,
    growth: 9,
    emoji: "🧴",
    imageTone: "from-blue-100 via-cyan-50 to-violet-50",
  },
];

const filters: Array<{ key: FilterType; label: string; icon: LucideIcon }> = [
  { key: "all", label: "همه", icon: Trophy },
  { key: "product", label: "محصول", icon: Box },
  { key: "idea", label: "ایده", icon: Lightbulb },
  { key: "campaign", label: "کمپین", icon: Megaphone },
];

const typeMeta: Record<
  ItemType,
  {
    label: string;
    icon: LucideIcon;
    pill: string;
    soft: string;
  }
> = {
  product: {
    label: "محصول",
    icon: Box,
    pill: "border-violet-200 bg-violet-50 text-violet-700",
    soft: "bg-violet-50 text-violet-700",
  },
  idea: {
    label: "ایده",
    icon: Lightbulb,
    pill: "border-emerald-200 bg-emerald-50 text-emerald-700",
    soft: "bg-emerald-50 text-emerald-700",
  },
  campaign: {
    label: "کمپین",
    icon: Megaphone,
    pill: "border-amber-200 bg-amber-50 text-amber-700",
    soft: "bg-amber-50 text-amber-700",
  },
};


function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function fa(value: number) {
  return new Intl.NumberFormat("fa-IR").format(value);
}

function compact(value: number) {
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return String(value);
}

function escapeSvgText(value: string | number) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildWeeklyShareSvg({
  topThree,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
  sharePosition,
}: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
}) {
  const first = topThree[0];
  const second = topThree[1];
  const third = topThree[2];

  const card = (item: WeeklyItem | undefined, rank: number, x: number, y: number) => {
    if (!item) return "";
    const ring = rank === 1 ? "#f5c542" : rank === 2 ? "#a78bfa" : "#86efac";
    return `
      <g transform="translate(${x}, ${y})">
        <rect x="0" y="0" width="230" height="230" rx="38" fill="#ffffff" opacity="0.72"/>
        <rect x="18" y="18" width="194" height="132" rx="30" fill="${rank === 1 ? "#fff7dd" : rank === 2 ? "#f4f0ff" : "#effdf4"}"/>
        <text x="115" y="102" text-anchor="middle" dominant-baseline="middle" font-size="64">${escapeSvgText(item.emoji)}</text>
        <circle cx="115" cy="155" r="28" fill="#fff" stroke="${ring}" stroke-width="6"/>
        <text x="115" y="164" text-anchor="middle" font-size="30" font-weight="900" fill="#111827">${escapeSvgText(fa(rank))}</text>
        <text x="115" y="198" text-anchor="middle" font-size="22" font-weight="900" fill="#111827">${escapeSvgText(item.title)}</text>
        <text x="115" y="224" text-anchor="middle" font-size="18" font-weight="800" fill="#ef3f61">♥ ${escapeSvgText(fa(item.likes))} لایک</text>
      </g>`;
  };

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1600" height="900" viewBox="0 0 1600 900" xmlns="http://www.w3.org/2000/svg" direction="rtl">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="58%" stop-color="#fbf9ff"/>
      <stop offset="100%" stop-color="#fff6df"/>
    </linearGradient>
    <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#fff9ea"/>
      <stop offset="100%" stop-color="#fff3c4"/>
    </linearGradient>
    <filter id="shadow" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="0" dy="24" stdDeviation="30" flood-color="#6d28d9" flood-opacity="0.13"/>
    </filter>
  </defs>

  <rect width="1600" height="900" rx="54" fill="#fbf9ff"/>
  <rect x="68" y="58" width="1464" height="784" rx="48" fill="url(#bg)" stroke="#ddd1ff" stroke-width="4" filter="url(#shadow)"/>
  <rect x="102" y="90" width="1396" height="720" rx="38" fill="none" stroke="#f2c94c" stroke-width="4"/>

  <text x="800" y="160" text-anchor="middle" font-size="46" font-weight="900" fill="#6d28d9">رواج</text>
  <text x="800" y="245" text-anchor="middle" font-size="72" font-weight="900" fill="#090b1a">کشف‌های این هفته رواج</text>
  <rect x="705" y="282" width="190" height="56" rx="28" fill="#fff" stroke="#f2c94c" stroke-width="2"/>
  <text x="800" y="318" text-anchor="middle" font-size="26" font-weight="900" fill="#6d28d9">هفته ۲۰</text>

  <g transform="translate(112, 380)">
    <rect width="250" height="330" rx="34" fill="#ffffff" opacity="0.9" stroke="#f1f5f9"/>
    <rect x="28" y="28" width="194" height="60" rx="24" fill="#f3edff"/>
    <text x="125" y="67" text-anchor="middle" font-size="22" font-weight="900" fill="#6d28d9">خلاصه رقابت هفته</text>
    <text x="205" y="130" font-size="22" font-weight="900" fill="#6d28d9">محصول</text>
    <text x="45" y="130" font-size="22" font-weight="900" fill="#111827">${escapeSvgText(fa(productCount))}</text>
    <line x1="28" y1="154" x2="222" y2="154" stroke="#e5e7eb"/>
    <text x="205" y="194" font-size="22" font-weight="900" fill="#2f9461">ایده</text>
    <text x="45" y="194" font-size="22" font-weight="900" fill="#111827">${escapeSvgText(fa(ideaCount))}</text>
    <line x1="28" y1="218" x2="222" y2="218" stroke="#e5e7eb"/>
    <text x="205" y="258" font-size="22" font-weight="900" fill="#d97706">کمپین</text>
    <text x="45" y="258" font-size="22" font-weight="900" fill="#111827">${escapeSvgText(fa(campaignCount))}</text>
    <line x1="28" y1="282" x2="222" y2="282" stroke="#e5e7eb"/>
    <text x="205" y="322" font-size="22" font-weight="900" fill="#e11d48">لایک کل</text>
    <text x="45" y="322" font-size="22" font-weight="900" fill="#111827">${escapeSvgText(fa(totalLikes))}</text>
  </g>

  ${card(third, 3, 440, 380)}
  ${card(second, 2, 685, 380)}
  ${card(first, 1, 930, 380)}

  <g transform="translate(320, 735)">
    <rect width="960" height="90" rx="34" fill="url(#gold)" stroke="#f2c94c" stroke-width="2"/>
    <circle cx="70" cy="45" r="34" fill="#7c3aed"/>
    <text x="70" y="57" text-anchor="middle" font-size="30" fill="#fff">👥</text>
    <text x="520" y="57" text-anchor="middle" font-size="34" font-weight="900" fill="#111827">
      تو <tspan fill="#6d28d9">${escapeSvgText(fa(sharePosition))}مین</tspan> نفری هستی که این کارت را به اشتراک می‌گذاری
    </text>
  </g>
</svg>`;
}

async function createWeeklySharePngBlob(args: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
}) {
  const svg = buildWeeklyShareSvg(args);
  const svgBlob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  const svgUrl = URL.createObjectURL(svgBlob);

  try {
    const image = new Image();
    image.decoding = "async";
    const loaded = new Promise<HTMLImageElement>((resolve, reject) => {
      image.onload = () => resolve(image);
      image.onerror = reject;
    });

    image.src = svgUrl;
    await loaded;

    const canvas = document.createElement("canvas");
    canvas.width = 1600;
    canvas.height = 900;

    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not supported.");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Could not create PNG image."));
      }, "image/png", 1);
    });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}

export default function WeeklyDiscoveryPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");

  const ranked = useMemo(() => {
    return [...weeklyItems]
      .filter((item) => activeFilter === "all" || item.type === activeFilter)
      .sort((a, b) => b.likes - a.likes);
  }, [activeFilter]);

  const allRanked = useMemo(() => {
    return [...weeklyItems].sort((a, b) => b.likes - a.likes);
  }, []);

  const topThree = ranked.slice(0, 3);
  const restItems = ranked.slice(3);
  const totalLikes = weeklyItems.reduce((sum, item) => sum + item.likes, 0);
  const productCount = weeklyItems.filter((item) => item.type === "product").length;
  const ideaCount = weeklyItems.filter((item) => item.type === "idea").length;
  const campaignCount = weeklyItems.filter((item) => item.type === "campaign").length;
  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f3fc] px-3 py-4 text-slate-950 md:px-6 md:py-7">
      <div className="mx-auto max-w-[1500px]">
        <HeroSection
          totalLikes={totalLikes}
          productCount={productCount}
          ideaCount={ideaCount}
          campaignCount={campaignCount}
        />

        <section className="mt-6 rounded-[30px] border border-[#e8e2ef] bg-white p-5 shadow-[0_16px_46px_rgba(90,64,130,0.05)] md:p-6">
          <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="text-right">
              <div className="inline-flex items-center gap-2 text-[30px] font-black tracking-[-0.045em] text-slate-950 md:text-[38px]">
                <BarChart3 className="h-8 w-8 text-violet-600" />
                جدول رقابت هفتگی
              </div>
              <p className="mt-2 text-sm font-bold text-slate-500 md:text-[15px]">
                همه در یک میدان؛ فقط محبوب‌ترین‌ها برنده می‌شوند.
              </p>
            </div>

            <div className="flex flex-wrap gap-3">
              {filters.map((filter) => {
                const Icon = filter.icon;
                const isActive = activeFilter === filter.key;

                return (
                  <button
                    key={filter.key}
                    onClick={() => setActiveFilter(filter.key)}
                    className={cn(
                      "group relative inline-flex min-w-[94px] cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[18px] border px-5 py-3 text-sm font-black transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:before:w-full",
                      isActive
                        ? "border-[#7c3aed] bg-[#7c3aed] text-white shadow-[0_14px_28px_rgba(124,58,237,0.22)] before:bg-white/15"
                        : "border-slate-200 bg-white text-slate-600 before:bg-violet-50 hover:text-violet-700"
                    )}
                  >
                    <Icon className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-110" />
                    <span className="relative z-10">{filter.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div dir="ltr" className="grid items-start gap-5 xl:grid-cols-3">
            {topThree[1] && <TopRankCard item={topThree[1]} rank={2} />}
            {topThree[0] && <TopRankCard item={topThree[0]} rank={1} featured />}
            {topThree[2] && <TopRankCard item={topThree[2]} rank={3} />}
          </div>

          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {restItems.map((item, index) => (
              <SmallRankCard key={item.id} item={item} rank={index + 4} />
            ))}
          </div>
        </section>

        <WeeklyShareCardSection
          topThree={allRanked.slice(0, 3)}
          totalLikes={totalLikes}
          productCount={productCount}
          ideaCount={ideaCount}
          campaignCount={campaignCount}
          sharePosition={234}
        />
      </div>
    </main>
  );
}

function HeroSection({
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
}: {
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
}) {
  return (
    <section
      dir="ltr"
      className="grid min-h-[420px] px-1 py-2 md:px-2 lg:grid-cols-[1.04fr_1fr] xl:min-h-[520px]"
    >
      <div className="relative min-h-[360px] lg:min-h-[480px]">
        <img
          src="/images/weekly-box.png"
          alt="جعبه کشف هفتگی رواج"
          className="absolute left-1/2 top-1/2 h-[430px] w-[560px] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain md:h-[500px] md:w-[650px] lg:left-[48%] lg:h-[600px] lg:w-[780px] xl:h-[660px] xl:w-[860px]"
        />
      </div>

      <div dir="rtl" className="flex flex-col justify-center lg:pr-4">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-extrabold text-violet-700">
            <CalendarDays className="h-4 w-4" />
            هفته ۲۰
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-500 shadow-sm">
            ۲۶ اردیبهشت تا ۱ خرداد ۱۴۰۴
          </span>
        </div>

        <h1 className="text-[42px] font-black leading-[1.12] tracking-[-0.05em] text-slate-950 md:text-[58px] xl:text-[74px]">
          جعبه کشف <span className="text-[#7c3aed]">هفتگی</span>
        </h1>

        <p className="mt-4 max-w-[760px] text-lg font-semibold leading-9 text-slate-600 md:text-[21px]">
          محصول‌ها، ایده‌ها و کمپین‌هایی که این هفته بیشترین لایک را گرفته‌اند،
          اینجا <span className="font-black text-[#7c3aed]">روبه‌روی هم</span> رقابت می‌کنند.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => document.getElementById("weekly-share-card")?.scrollIntoView({ behavior: "smooth", block: "center" })}
            className="group relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-[#5b21b6] to-[#7c3aed] px-7 py-4 text-sm font-black text-white shadow-[0_20px_40px_rgba(124,58,237,0.25)] transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-white/15 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:before:w-full active:scale-[0.98]"
          >
            <Rocket className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:rotate-12 group-hover:scale-110" />
            <span className="relative z-10">جعبه هفته رو رواج بده</span>
          </button>
          <button
            type="button"
            onClick={() => document.getElementById("weekly-share-card")?.scrollIntoView({ behavior: "smooth", block: "center" })}
            className="group relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-2xl border border-amber-400 bg-white px-7 py-4 text-sm font-black text-amber-700 transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-amber-50 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:before:w-full active:scale-[0.98]"
          >
            <WalletCards className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:rotate-6 group-hover:scale-110" />
            <span className="relative z-10">ساخت کارت اشتراک</span>
          </button>
        </div>

        <HeroStatsStrip
          totalLikes={totalLikes}
          campaignCount={campaignCount}
          ideaCount={ideaCount}
          productCount={productCount}
        />
      </div>
    </section>
  );
}

function HeroStatsStrip({
  totalLikes,
  campaignCount,
  ideaCount,
  productCount,
}: {
  totalLikes: number;
  campaignCount: number;
  ideaCount: number;
  productCount: number;
}) {
  return (
    <div className="mt-6 rounded-[28px] border border-slate-200 bg-white px-2 py-2 shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
      <div className="grid grid-cols-1 divide-y divide-slate-200 sm:grid-cols-2 sm:divide-x sm:divide-y-0 xl:grid-cols-4">
        <HeroStatItem
          icon={Heart}
          value={fa(totalLikes)}
          label="لایک در این هفته"
          tone="rose"
          itemClassName="pr-2 pl-4"
        />
        <HeroStatItem
          icon={Megaphone}
          value={fa(campaignCount)}
          label="کمپین در رقابت"
          tone="amber"
        />
        <HeroStatItem
          icon={Lightbulb}
          value={fa(ideaCount)}
          label="ایده در رقابت"
          tone="emerald"
        />
        <HeroStatItem
          icon={Box}
          value={fa(productCount)}
          label="محصول در رقابت"
          tone="violet"
        />
      </div>
    </div>
  );
}

function HeroStatItem({
  icon: Icon,
  value,
  label,
  tone,
  itemClassName,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
  tone: "rose" | "amber" | "emerald" | "violet";
  itemClassName?: string;
}) {
  const iconClass = {
    rose: "text-rose-500",
    amber: "text-amber-600",
    emerald: "text-emerald-500",
    violet: "text-violet-600",
  }[tone];

  return (
    <div className={cn("px-4 py-3", itemClassName)}>
      <div dir="ltr" className="grid grid-cols-[1fr_auto] items-center gap-3">
        <div dir="rtl" className="min-w-0 text-right">
          <div className="text-[21px] font-black leading-none tracking-[-0.04em] text-slate-950 md:text-[24px]">
            {value}
          </div>
          <div className="mt-1.5 whitespace-nowrap text-[11px] font-extrabold leading-none tracking-[-0.02em] text-slate-500 md:text-[12px]">
            {label}
          </div>
        </div>

        <div className={cn("flex h-10 w-10 shrink-0 items-center justify-center", iconClass)}>
          <Icon className="h-6 w-6 md:h-7 md:w-7" strokeWidth={2.2} />
        </div>
      </div>
    </div>
  );
}

function TopRankCard({ item, rank, featured }: { item: WeeklyItem; rank: number; featured?: boolean }) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <article
      dir="rtl"
      className={cn(
        "relative h-[350px] overflow-visible rounded-[26px] border bg-white px-5 pb-4 pt-5 transition hover:-translate-y-1",
        featured
          ? "border-amber-300 shadow-[0_16px_44px_rgba(245,158,11,0.12)]"
          : "border-slate-200 shadow-[0_10px_30px_rgba(100,70,160,0.05)]"
      )}
    >
      <div
        className={cn(
          "absolute z-20 flex h-12 w-12 items-center justify-center rounded-full text-[22px] font-black shadow-[0_10px_22px_rgba(15,23,42,0.16)]",
          featured ? "-top-5 left-1/2 -translate-x-1/2" : "left-5 top-5",
          rank === 1 && "bg-gradient-to-br from-amber-200 to-amber-500 text-white",
          rank === 2 && "bg-gradient-to-br from-slate-100 to-slate-300 text-slate-700",
          rank === 3 && "bg-gradient-to-br from-orange-200 to-orange-500 text-white"
        )}
      >
        {fa(rank)}
      </div>

      <div className="absolute right-5 top-5">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-black", meta.pill)}>
          <TypeIcon className="h-3.5 w-3.5" />
          {meta.label}
        </span>
      </div>

      <div
        className={cn(
          "mx-auto flex items-center justify-center rounded-[28px] bg-gradient-to-br",
          featured ? "mt-8 h-[130px] w-[130px] text-[62px]" : "mt-9 h-[124px] w-[124px] text-[58px]",
          item.imageTone
        )}
      >
        {item.emoji}
      </div>

      <div className="mt-4 text-center">
        <h3 className="text-[24px] font-black leading-9 tracking-[-0.04em] text-slate-950 md:text-[26px]">
          {item.title}
        </h3>
        <p className="mt-1 text-sm font-bold text-slate-400">{item.creator}</p>
      </div>

      <div className="mt-4 flex items-center justify-center gap-2 text-[19px] font-black text-rose-500">
        <Heart className="h-5 w-5 fill-current" />
        {fa(item.likes)}
      </div>

      <div className="absolute inset-x-5 bottom-4 grid grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-center text-center">
        <InlineMetric icon={MessageCircle} value={fa(item.comments)} />
        <Separator />
        <InlineMetric icon={Eye} value={compact(item.views)} />
        <Separator />
        <InlineMetric icon={ShoppingCart} value={item.buyIntent ? fa(item.buyIntent) : "—"} />
        <Separator />
        <div className="text-sm font-black text-emerald-600">+{fa(item.growth)}٪</div>
      </div>
    </article>
  );
}

function InlineMetric({ icon: Icon, value }: { icon: LucideIcon; value: string }) {
  return (
    <div className="flex items-center justify-center gap-1.5 text-[13px] font-black text-slate-500">
      <Icon className="h-4 w-4" />
      <span>{value}</span>
    </div>
  );
}

function Separator() {
  return <span className="mx-auto h-5 w-px bg-slate-200" />;
}

function SmallRankCard({ item, rank }: { item: WeeklyItem; rank: number }) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <article className="rounded-[24px] border border-slate-200 bg-white p-3.5 shadow-[0_10px_24px_rgba(100,70,160,0.05)] transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(100,70,160,0.08)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-base font-black text-slate-500">{fa(rank)}</span>
        <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-black", meta.pill)}>
          <TypeIcon className="h-3 w-3" />
          {meta.label}
        </span>
      </div>

      <div className={cn("flex h-[96px] items-center justify-center rounded-[22px] bg-gradient-to-br text-[54px]", item.imageTone)}>
        {item.emoji}
      </div>

      <h4 className="mt-3 min-h-[48px] text-[14px] font-black leading-6 text-slate-900">{item.title}</h4>
      <p className="mt-1 truncate text-[11px] font-bold text-slate-400">{item.creator}</p>

      <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2">
        <span className="inline-flex items-center gap-1 text-[13px] font-black text-rose-500">
          <Heart className="h-3.5 w-3.5 fill-current" />
          {fa(item.likes)}
        </span>
        <span className="text-[11px] font-black text-emerald-600">+{fa(item.growth)}٪</span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] font-black text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <MessageCircle className="h-3.5 w-3.5" />
          {fa(item.comments)}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3.5 w-3.5" />
          {compact(item.views)}
        </span>
      </div>
    </article>
  );
}

function WeeklyShareCardSection({
  topThree,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
  sharePosition,
}: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
}) {
  const sharePayload = {
    topThree,
    totalLikes,
    productCount,
    ideaCount,
    campaignCount,
    sharePosition,
  };

  async function handleShareCard() {
    const shareText = `تو ${fa(sharePosition)}مین نفری هستی که کارت هفتگی رواج را به اشتراک می‌گذاری.`;

    try {
      const pngBlob = await createWeeklySharePngBlob(sharePayload);
      const file = new File([pngBlob], "ravaj-weekly-card.png", { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({
          title: "کارت هفتگی رواج",
          text: shareText,
          files: [file],
        });
        return;
      }

      if (navigator.share) {
        await navigator.share({
          title: "کارت هفتگی رواج",
          text: shareText,
          url: window.location.href,
        });
        return;
      }

      await navigator.clipboard?.writeText(`${shareText}\n${window.location.href}`);
      window.alert("لینک کارت برای اشتراک‌گذاری کپی شد.");
    } catch (error) {
      console.error(error);
      window.alert("اشتراک‌گذاری انجام نشد. دوباره تلاش کن.");
    }
  }

  async function handleDownloadImage() {
    try {
      const pngBlob = await createWeeklySharePngBlob(sharePayload);
      const pngUrl = URL.createObjectURL(pngBlob);
      const link = document.createElement("a");
      link.href = pngUrl;
      link.download = "ravaj-weekly-card.png";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(pngUrl);
    } catch (error) {
      console.error(error);
      window.alert("ذخیره تصویر انجام نشد. دوباره تلاش کن.");
    }
  }

  return (
    <section
      id="weekly-share-card"
      dir="ltr"
      className="mx-auto mt-6 max-w-[1360px] overflow-hidden rounded-[34px] border border-[#ebe4f7] bg-[linear-gradient(135deg,#fbf9ff_0%,#fffefa_100%)] shadow-[0_16px_56px_rgba(91,33,182,0.06)] print:mt-0 print:max-w-none print:overflow-visible print:rounded-none print:border-0 print:bg-white print:shadow-none"
    >
      <div className="grid gap-0 lg:grid-cols-[1.24fr_0.76fr] print:block">
        <div className="bg-[radial-gradient(circle_at_top_left,rgba(124,58,237,0.09),transparent_35%),radial-gradient(circle_at_bottom_right,rgba(251,191,36,0.10),transparent_30%)] p-4 md:p-5 print:bg-white print:p-0">
          <SharePreview
            topThree={topThree}
            totalLikes={totalLikes}
            productCount={productCount}
            ideaCount={ideaCount}
            campaignCount={campaignCount}
            sharePosition={sharePosition}
          />
        </div>

        <div
          dir="rtl"
          className="relative flex flex-col justify-between border-t border-[#ece4f7] bg-[radial-gradient(circle_at_top_right,rgba(139,92,246,0.08),transparent_30%),linear-gradient(180deg,#ffffff_0%,#fffdf8_100%)] p-5 md:p-6 lg:border-r lg:border-t-0 print:hidden"
        >
          <div className="mx-auto w-full max-w-[540px]">
          <div className="pointer-events-none absolute -right-16 top-8 h-40 w-40 rounded-full bg-violet-200/25 blur-3xl" />
          <div className="pointer-events-none absolute bottom-0 left-0 h-44 w-44 rounded-full bg-amber-100/30 blur-3xl" />

          <div className="relative z-10">
            <div className="mb-4 inline-flex items-center rounded-full border border-violet-200 bg-white px-4 py-2 text-[13px] font-black text-violet-700 shadow-[0_6px_16px_rgba(124,58,237,0.06)]">
              خروجی آماده اشتراک
            </div>

            <h2 className="text-[30px] font-black leading-[1.15] tracking-[-0.05em] text-slate-950 md:text-[42px]">
              کارت هفتگی رواج
            </h2>

            <p className="mt-3 max-w-[520px] text-[14px] font-semibold leading-7 text-slate-600 md:text-[15px]">
              نتیجه رقابت این هفته را به یک کارت زیبا و قابل اشتراک تبدیل کن؛ مناسب استوری،
              کانال، شبکه‌های اجتماعی و گزارش هفتگی رواج.
            </p>

            <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
              <ShareBenefitCard
                icon={Trophy}
                title="سه برنده هفته"
                text="رتبه ۱، ۲ و ۳ در کارت دیده می‌شوند"
              />
              <ShareBenefitCard
                icon={Heart}
                title="لایک کل هفته"
                text="جمع محبوبیت هفته نمایش داده می‌شود"
              />
              <ShareBenefitCard
                icon={Download}
                title="آماده ذخیره"
                text="برای خروجی تصویری و اشتراک"
              />
              <ShareBenefitCard
                icon={Box}
                title="ترکیب رقابت"
                text="محصول، ایده و کمپین کنار هم"
              />
            </div>
          </div>

          <div className="relative z-10 mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleShareCard}
              className="group relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-[18px] bg-gradient-to-l from-[#5b21b6] to-[#7c3aed] px-6 py-3 text-sm font-black text-white shadow-[0_14px_28px_rgba(124,58,237,0.2)] transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-white/16 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:shadow-[0_18px_34px_rgba(124,58,237,0.28)] hover:before:w-full active:scale-[0.98]"
            >
              <span className="relative z-10">اشتراک گذاری</span>
              <Share2 className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:rotate-12 group-hover:scale-110" />
            </button>
            <button
              type="button"
              onClick={handleDownloadImage}
              className="group relative inline-flex cursor-pointer items-center gap-2 overflow-hidden rounded-[18px] border border-violet-200 bg-white px-6 py-3 text-sm font-black text-violet-700 shadow-sm transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-violet-50 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(124,58,237,0.14)] hover:before:w-full active:scale-[0.98]"
            >
              <span className="relative z-10">ذخیره تصویر</span>
              <Download className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:stroke-[2.8]" />
            </button>
          </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ShareBenefitCard({
  icon: Icon,
  title,
  text,
}: {
  icon: LucideIcon;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-[20px] border border-white/80 bg-white/84 p-3.5 shadow-[0_8px_20px_rgba(91,33,182,0.04)] backdrop-blur">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-violet-50 text-violet-700 shadow-inner">
        <Icon className="h-5 w-5" />
      </div>
      <div className="text-[16px] font-black tracking-[-0.03em] text-slate-900">{title}</div>
      <p className="mt-1.5 text-[12px] font-bold leading-5 text-slate-500">{text}</p>
    </div>
  );
}

function SharePreview({
  topThree,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
  sharePosition,
}: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
}) {
  const winners = [
    { item: topThree[2], rank: 3, tone: "border-emerald-300 text-emerald-700" },
    { item: topThree[1], rank: 2, tone: "border-violet-300 text-violet-700" },
    { item: topThree[0], rank: 1, tone: "border-amber-300 text-amber-600" },
  ];

  return (
    <section className="relative rounded-[32px] bg-white/72 p-3 shadow-[0_16px_42px_rgba(92,52,170,0.10)] backdrop-blur md:p-4 print:rounded-none print:bg-white print:p-0 print:shadow-none">

      <div className="relative overflow-hidden rounded-[28px] border-[2px] border-violet-200/85 bg-[linear-gradient(135deg,#ffffff_0%,#fbf9ff_52%,#fff9ec_100%)] p-4 pb-5 shadow-[inset_0_0_0_1px_rgba(251,191,36,0.28)] md:p-4.5 md:pb-6 print:rounded-[20px] print:border print:border-[#e7def8] print:bg-white print:shadow-none">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(124,58,237,0.08),transparent_28%),radial-gradient(circle_at_82%_72%,rgba(251,191,36,0.10),transparent_24%)]" />
        <div className="pointer-events-none absolute -left-24 -top-20 h-56 w-56 rounded-full border border-violet-100" />
        <div className="pointer-events-none absolute -left-16 -top-12 h-48 w-48 rounded-full border border-violet-100/80" />

        <div className="pointer-events-none absolute left-4 top-4 h-10 w-10 rounded-tl-[18px] border-l-[4px] border-t-[4px] border-amber-300" />
        <div className="pointer-events-none absolute right-4 top-4 h-10 w-10 rounded-tr-[18px] border-r-[4px] border-t-[4px] border-amber-300" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-10 w-10 rounded-bl-[18px] border-b-[4px] border-l-[4px] border-violet-200" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-10 w-10 rounded-br-[18px] border-b-[4px] border-r-[4px] border-violet-200" />

        <div className="relative z-10 grid gap-4 lg:grid-cols-[180px_minmax(0,1fr)]">
          <aside
            dir="rtl"
            className="self-center rounded-[22px] border border-slate-100 bg-white/92 p-3 shadow-[0_10px_24px_rgba(15,23,42,0.05)]"
          >
            <div className="mb-3 rounded-[14px] bg-violet-50 px-3 py-2.5 text-center text-[13px] font-black text-violet-700">
              خلاصه رقابت هفته
            </div>
            <div className="divide-y divide-slate-100 text-[13px] font-black">
              <InfoLine icon={Box} label="محصول" value={fa(productCount)} tone="violet" />
              <InfoLine icon={Lightbulb} label="ایده" value={fa(ideaCount)} tone="emerald" />
              <InfoLine icon={Megaphone} label="کمپین" value={fa(campaignCount)} tone="amber" />
              <InfoLine icon={Heart} label="لایک کل" value={fa(totalLikes)} tone="rose" />
            </div>
          </aside>

          <div dir="rtl" className="min-w-0 pt-1">
            <div className="text-center">
              <div className="text-[19px] font-black text-violet-700 md:text-[24px]">
                رواج
              </div>

              <h3 className="mx-auto mt-2 max-w-[460px] text-[28px] font-black leading-[1.15] tracking-[-0.05em] text-slate-950 md:text-[40px]">
                کشف‌های این هفته رواج
              </h3>

              <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-4 py-1.5 text-[13px] font-black text-violet-700 shadow-[0_6px_14px_rgba(251,191,36,0.10)]">
                هفته ۲۰
              </div>
            </div>

            <div dir="ltr" className="mt-6 grid grid-cols-3 items-start gap-3">
              {winners.map(({ item, rank, tone }) => {
                if (!item) return null;

                return (
                  <div key={item.id} className="text-center">
                    <div
                      className={cn(
                        "mx-auto flex items-center justify-center rounded-[24px] border border-white/80 bg-gradient-to-br shadow-[0_12px_26px_rgba(100,70,160,0.12)]",
                        rank === 1
                          ? "h-24 w-24 text-[52px] md:h-30 md:w-30 md:text-[62px]"
                          : "h-22 w-22 text-[46px] md:h-26 md:w-26 md:text-[56px]",
                        item.imageTone
                      )}
                    >
                      {item.emoji}
                    </div>

                    <div
                      className={cn(
                        "mx-auto -mt-4 flex h-10 w-10 items-center justify-center rounded-full border-[3px] bg-white text-[20px] font-black shadow-[0_8px_18px_rgba(15,23,42,0.08)]",
                        tone
                      )}
                    >
                      {fa(rank)}
                    </div>

                    <h4 className="mt-2 min-h-[38px] text-[14px] font-black leading-6 text-slate-950 md:text-[17px]">
                      {item.title}
                    </h4>

                    <div className="mt-0.5 inline-flex items-center gap-1 text-[12px] font-black text-rose-500 md:text-[13px]">
                      <Heart className="h-3.5 w-3.5 fill-current" />
                      {fa(item.likes)} لایک
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mb-4 mr-12 mt-6 rounded-[20px] border border-amber-200 bg-[linear-gradient(90deg,#fff9ea_0%,#ffffff_40%,#fff7e6_100%)] px-4 py-3 shadow-[0_10px_20px_rgba(251,191,36,0.10)]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-violet-500 text-white shadow-[0_8px_18px_rgba(124,58,237,0.22)]">
                  <Users className="h-5 w-5" />
                </div>

                <p className="text-[14px] font-black leading-7 text-slate-900 md:text-[17px]">
                  تو <span className="text-violet-700">{fa(sharePosition)}مین</span> نفری هستی که این کارت را به اشتراک می‌گذاری
                </p>

              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function InfoLine({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: "violet" | "emerald" | "amber" | "rose";
}) {
  const color = {
    violet: "text-violet-600",
    emerald: "text-emerald-600",
    amber: "text-amber-600",
    rose: "text-rose-500",
  }[tone];

  return (
    <div className="flex items-center justify-between py-2.5">
      <span className={cn("inline-flex items-center gap-2", color)}>
        <Icon className="h-3.5 w-3.5" />
        {label}
      </span>
      <span className="text-slate-800">{value}</span>
    </div>
  );
}
