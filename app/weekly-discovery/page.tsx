"use client";

import { useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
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
 * نسخه v90: دکمه ساخت کارت اشتراک از بخش بنر حذف شد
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

type WeeklyCardExportPayload = {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
};

async function fetchWeeklyCardImage(payload: WeeklyCardExportPayload) {
  const response = await fetch("/api/weekly-card-image", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...payload,
      exportPath: window.location.pathname,
    }),
  });

  if (!response.ok) {
    const message = await response.text().catch(() => "");
    throw new Error(message || "Weekly card image export failed.");
  }

  return response.blob();
}

function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();

  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}


export default function WeeklyDiscoveryPage() {
  const [activeFilter, setActiveFilter] = useState<FilterType>("all");
  const [isExportMode, setIsExportMode] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setIsExportMode(params.get("export") === "weekly-card");
  }, []);

  const ranked = useMemo(() => {
    return [...weeklyItems]
      .filter((item) => activeFilter === "all" || item.type === activeFilter)
      .sort((a, b) => b.likes - a.likes);
  }, [activeFilter]);

  const allRanked = useMemo(() => {
    return [...weeklyItems].sort((a, b) => b.likes - a.likes);
  }, []);

  const rankById = useMemo(() => {
    return new Map(allRanked.map((item, index) => [item.id, index + 1] as const));
  }, [allRanked]);

  const getGlobalRank = (item: WeeklyItem) => rankById.get(item.id) ?? 0;

  const topThree = ranked.slice(0, 3);
  const restItems = ranked.slice(3);
  const totalLikes = weeklyItems.reduce((sum, item) => sum + item.likes, 0);
  const productCount = weeklyItems.filter((item) => item.type === "product").length;
  const ideaCount = weeklyItems.filter((item) => item.type === "idea").length;
  const campaignCount = weeklyItems.filter((item) => item.type === "campaign").length;

  if (isExportMode) {
    return (
      <main dir="rtl" className="min-h-screen bg-transparent p-0">
        <div id="weekly-card-export-target" className="block w-[820px] min-w-[820px] max-w-none bg-transparent p-0">
          <SharePreview
            topThree={allRanked.slice(0, 3)}
            totalLikes={totalLikes}
            productCount={productCount}
            ideaCount={ideaCount}
            campaignCount={campaignCount}
            sharePosition={234}
            forExport
          />
        </div>
      </main>
    );
  }

  return (
    <>
      <style jsx global>{`
        .ravaj-week-pill {
          animation: ravaj-week-pill-breathe 3.2s ease-in-out infinite;
        }

        .ravaj-week-pill::before {
          content: "";
          position: absolute;
          inset: 0;
          border-radius: 999px;
          background: linear-gradient(
            110deg,
            transparent 0%,
            transparent 30%,
            rgba(124, 58, 237, 0.14) 48%,
            transparent 68%,
            transparent 100%
          );
          transform: translateX(125%);
          animation: ravaj-week-pill-shine 4s ease-in-out infinite;
          pointer-events: none;
        }

        .ravaj-week-calendar {
          transform-origin: center;
          animation: ravaj-week-calendar-pop 2.6s ease-in-out infinite;
        }

        @keyframes ravaj-week-pill-breathe {
          0%,
          100% {
            transform: translateY(0) scale(1);
            box-shadow: 0 0 0 rgba(124, 58, 237, 0);
          }
          50% {
            transform: translateY(-1px) scale(1.025);
            box-shadow: 0 10px 24px rgba(124, 58, 237, 0.12);
          }
        }

        @keyframes ravaj-week-pill-shine {
          0%,
          45% {
            transform: translateX(125%);
          }
          70%,
          100% {
            transform: translateX(-125%);
          }
        }

        @keyframes ravaj-week-calendar-pop {
          0%,
          100% {
            transform: rotate(0deg) scale(1);
          }
          35% {
            transform: rotate(-8deg) scale(1.08);
          }
          62% {
            transform: rotate(6deg) scale(1.03);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-week-pill,
          .ravaj-week-pill::before,
          .ravaj-week-calendar {
            animation: none;
          }
        }
      `}</style>
    <main dir="rtl" className="min-h-screen bg-[#f7f3fc] px-3 pb-14 pt-20 text-slate-950 md:px-6 md:pb-16 md:pt-20 lg:pt-24 xl:pt-10">
      <div className="mx-auto max-w-[1500px]">
        <HeroSection
          totalLikes={totalLikes}
          productCount={productCount}
          ideaCount={ideaCount}
          campaignCount={campaignCount}
        />

        <section className="mt-6 rounded-[30px] border border-[#e8e2ef] bg-white p-5 shadow-[0_16px_46px_rgba(90,64,130,0.05)] md:p-6">
          <div className="mb-10 flex flex-col gap-4 sm:mb-8 lg:mb-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="text-right">
              <div className="inline-flex items-center gap-4 text-[30px] font-black tracking-[-0.045em] text-slate-950 md:text-[38px]">
                <Trophy className="h-7 w-7 text-violet-600 md:h-8 md:w-8" strokeWidth={2.3} />
                جدول رقابت هفتگی
              </div>
              <p className="mt-2 text-sm font-bold text-slate-500 md:text-[15px]">
                همه در یک میدان؛ فقط محبوب‌ترین‌ها برنده می‌شوند.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
              {filters.map((filter) => {
                const Icon = filter.icon;
                const isActive = activeFilter === filter.key;

                return (
                  <button
                    key={filter.key}
                    onClick={() => setActiveFilter(filter.key)}
                    className={cn(
                      "group relative inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl border px-3 py-2 text-sm font-black transition-all duration-300 hover:-translate-y-0.5 sm:h-auto sm:w-auto sm:min-w-[94px] sm:rounded-[18px] sm:px-5 sm:py-3",
                      isActive
                        ? "border-[#7c3aed] bg-gradient-to-l from-[#5b21b6] to-[#7c3aed] text-white shadow-[0_14px_28px_rgba(124,58,237,0.22)] hover:shadow-[0_18px_34px_rgba(124,58,237,0.28)]"
                        : "border-slate-200 bg-white text-slate-600 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-violet-50 before:transition-all before:duration-500 hover:text-violet-700 hover:before:w-full"
                    )}
                  >
                    <Icon className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-110" />
                    <span className="relative z-10">{filter.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="xl:hidden">
            <div dir="rtl" className="grid items-start gap-5 pt-4 sm:pt-0">
              {topThree[0] && (
                <TopRankCard
                  item={topThree[0]}
                  rank={getGlobalRank(topThree[0])}
                  featured
                />
              )}

              <div className="grid items-start gap-5 md:grid-cols-2">
                {topThree.slice(1, 3).map((item) => (
                  <TopRankCard
                    key={item.id}
                    item={item}
                    rank={getGlobalRank(item)}
                  />
                ))}
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {restItems.map((item) => (
                <SmallRankCard key={item.id} item={item} rank={getGlobalRank(item)} />
              ))}
            </div>
          </div>

          <div className="hidden xl:block">
            <div dir="rtl" className="grid items-start gap-5 xl:grid-cols-3">
              {topThree.map((item, index) => (
                <TopRankCard
                  key={item.id}
                  item={item}
                  rank={getGlobalRank(item)}
                  featured={index === 0}
                />
              ))}
            </div>

            <div className="mt-5 grid gap-3 xl:grid-cols-5 2xl:grid-cols-7">
              {restItems.map((item) => (
                <SmallRankCard key={item.id} item={item} rank={getGlobalRank(item)} />
              ))}
            </div>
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
    </>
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
      dir="rtl"
      className="grid items-center gap-5 px-1 py-2 md:grid-cols-[minmax(0,0.98fr)_minmax(280px,0.78fr)] md:gap-3 md:px-2 lg:grid-cols-[minmax(0,0.98fr)_minmax(340px,0.82fr)] lg:gap-4 xl:min-h-[520px] xl:grid-cols-[minmax(0,0.92fr)_minmax(620px,1.08fr)] xl:gap-8"
    >
      <div dir="rtl" className="order-1 flex min-w-0 flex-col items-center justify-center text-center md:items-start md:text-right md:pl-1 xl:pl-4">
        <div className="mb-4 flex flex-wrap items-center justify-center gap-2.5 md:justify-start xl:mb-5 xl:gap-3">
          <span className="ravaj-week-pill relative isolate inline-flex items-center gap-2 overflow-hidden rounded-full border border-violet-200 bg-violet-50 px-3.5 py-2 text-xs font-extrabold text-violet-700 xl:px-4 xl:text-sm">
            <CalendarDays className="ravaj-week-calendar relative z-10 h-4 w-4" />
            <span className="relative z-10">هفته ۲۰</span>
          </span>
          <span className="rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-500 shadow-sm xl:px-4 xl:text-sm">
            ۲۶ اردیبهشت تا ۱ خرداد ۱۴۰۴
          </span>
        </div>

        <h1 className="max-w-[720px] text-[38px] font-black leading-[1.12] tracking-[-0.05em] text-slate-950 sm:text-[46px] md:text-[44px] lg:text-[50px] xl:text-[74px]">
          جعبه کشف <span className="text-[#7c3aed]">هفتگی</span>
        </h1>

        <p className="mt-3 max-w-[700px] text-base font-semibold leading-8 text-slate-600 sm:text-lg md:max-w-[520px] md:text-[16px] md:leading-8 lg:max-w-[560px] lg:text-[17px] lg:leading-8 xl:mt-4 xl:max-w-[760px] xl:text-[21px] xl:leading-9">
          محصول‌ها، ایده‌ها و کمپین‌هایی که این هفته بیشترین لایک را گرفته‌اند،
          اینجا <span className="font-black text-[#7c3aed]">روبه‌روی هم</span> رقابت می‌کنند.
        </p>

        <div className="mt-5 grid w-full gap-3 sm:flex sm:flex-wrap sm:justify-center md:justify-start xl:mt-7">
          <button
            type="button"
            onClick={() => document.getElementById("weekly-share-card")?.scrollIntoView({ behavior: "smooth", block: "center" })}
            className="group relative inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-[#5b21b6] via-[#7c3aed] to-[#4c1d95] bg-[length:180%_100%] px-5 py-3.5 text-sm font-black text-white shadow-[0_20px_40px_rgba(124,58,237,0.25)] transition-all duration-300 after:absolute after:inset-0 after:-translate-x-[120%] after:bg-[linear-gradient(110deg,transparent_0%,rgba(255,255,255,0.28)_45%,transparent_70%)] after:transition-transform after:duration-700 hover:-translate-y-0.5 hover:bg-[position:100%_0] hover:shadow-[0_24px_46px_rgba(124,58,237,0.32)] hover:after:translate-x-[120%] active:scale-[0.98] sm:w-auto md:px-4 md:py-3 xl:px-7 xl:py-4"
          >
            <Rocket className="relative z-10 h-4 w-4 origin-center transition-transform duration-500 ease-out group-hover:-rotate-45 group-hover:scale-110" />
            <span className="relative z-10">جعبه هفته رو رواج بده</span>
          </button>
        </div>

        <HeroStatsStrip
          totalLikes={totalLikes}
          campaignCount={campaignCount}
          ideaCount={ideaCount}
          productCount={productCount}
        />
      </div>

      <div className="order-2 flex min-h-[280px] items-center justify-center sm:min-h-[350px] md:min-h-[330px] lg:min-h-[390px] xl:min-h-[520px]">
        <img
          src="/images/weekly-box.png"
          alt="جعبه کشف هفتگی رواج"
          className="h-auto w-[min(96vw,540px)] max-w-[129%] object-contain sm:w-[640px] md:w-[430px] lg:w-[560px] xl:w-[900px] xl:max-w-none 2xl:w-[940px]"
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
    <div className="mt-5 w-full max-w-[700px] overflow-hidden rounded-[26px] border border-slate-200 bg-white px-1.5 py-1.5 shadow-[0_10px_28px_rgba(15,23,42,0.06)] sm:px-2 sm:py-2 md:max-w-[520px] lg:max-w-[560px] xl:mt-6 xl:max-w-[820px] xl:rounded-[28px]">
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <HeroStatItem
          icon={Heart}
          value={fa(totalLikes)}
          label="لایک در این هفته"
          tone="rose"
          itemClassName="border-b border-slate-200 sm:border-l xl:border-b-0"
        />
        <HeroStatItem
          icon={Megaphone}
          value={fa(campaignCount)}
          label="کمپین در رقابت"
          tone="amber"
          itemClassName="border-b border-slate-200 xl:border-b-0 xl:border-l"
        />
        <HeroStatItem
          icon={Lightbulb}
          value={fa(ideaCount)}
          label="ایده در رقابت"
          tone="emerald"
          itemClassName="border-b border-slate-200 sm:border-b-0 sm:border-l xl:border-l"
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
    <div className={cn("min-w-0 px-1 py-3 sm:px-1.5 xl:px-1.5", itemClassName)}>
      <div dir="rtl" className="flex min-w-0 items-center justify-start gap-2">
        <div className={cn("flex h-9 w-9 shrink-0 items-center justify-center md:h-10 md:w-10 lg:h-9 lg:w-9 xl:h-10 xl:w-10", iconClass)}>
          <Icon className="h-5 w-5 md:h-6 md:w-6 lg:h-5 lg:w-5 xl:h-6 xl:w-6" strokeWidth={2.2} />
        </div>

        <div className="min-w-0 text-right">
          <div className="whitespace-nowrap text-[20px] font-black leading-none tracking-[-0.04em] text-slate-950 md:text-[22px] lg:text-[20px] xl:text-[21px] 2xl:text-[22px]">
            {value}
          </div>
          <div className="mt-1.5 whitespace-nowrap text-[10.5px] font-extrabold leading-none tracking-[-0.02em] text-slate-500 md:text-[11px] lg:text-[10.5px] xl:text-[11px] 2xl:text-[12px]">
            {label}
          </div>
        </div>
      </div>
    </div>
  );
}

function TopRankCard({ item, rank, featured, isCompact }: { item: WeeklyItem; rank: number; featured?: boolean; isCompact?: boolean }) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <article
      dir="rtl"
      className={cn(
        isCompact
          ? "relative h-[300px] overflow-visible rounded-[26px] border bg-white px-4 pb-4 pt-5 transition hover:-translate-y-1"
          : "relative h-[385px] overflow-visible rounded-[26px] border bg-white px-4 pb-5 pt-5 transition hover:-translate-y-1 sm:h-[370px] md:h-[350px] xl:h-[350px] xl:px-5",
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
          rank === 3 && "bg-gradient-to-br from-orange-200 to-orange-500 text-white",
          rank > 3 && "bg-gradient-to-br from-slate-100 to-slate-300 text-slate-700"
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
          isCompact
            ? "mt-8 h-[110px] w-[110px] text-[52px]"
            : featured
              ? "mt-8 h-[130px] w-[130px] text-[62px]"
              : "mt-9 h-[124px] w-[124px] text-[58px]",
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

      <div className="absolute inset-x-5 bottom-5 grid grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] items-center text-center md:bottom-4">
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

function SmallRankCard({ item, rank, className }: { item: WeeklyItem; rank: number; className?: string }) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <article className={cn("rounded-[24px] border border-slate-200 bg-white p-3.5 shadow-[0_10px_24px_rgba(100,70,160,0.05)] transition hover:-translate-y-1 hover:shadow-[0_14px_30px_rgba(100,70,160,0.08)]", className)}>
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
  const [isSharing, setIsSharing] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);

  const exportPayload: WeeklyCardExportPayload = {
    topThree,
    totalLikes,
    productCount,
    ideaCount,
    campaignCount,
    sharePosition,
  };

  async function getCardImage() {
    return fetchWeeklyCardImage(exportPayload);
  }

  async function handleShareCard() {
    const shareText = `کشف‌های برتر این هفته رواج رو ببین! من ${fa(sharePosition)}مین نفری هستم که این کارت رو به اشتراک می‌ذارم.`;

    try {
      setIsSharing(true);
      const blob = await getCardImage();
      const file = new File([blob], "ravaj-weekly-card.png", { type: "image/png" });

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
      window.alert("متن اشتراک‌گذاری کپی شد.");
    } catch (error) {
      console.error(error);
      window.alert("اشتراک‌گذاری کارت انجام نشد. دوباره تلاش کن.");
    } finally {
      setIsSharing(false);
    }
  }

  async function handleDownloadImage() {
    try {
      setIsDownloading(true);
      const blob = await getCardImage();
      downloadBlob(blob, "ravaj-weekly-card.png");
    } catch (error) {
      console.error(error);
      window.alert("دانلود کارت کارت انجام نشد. دوباره تلاش کن.");
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section
      id="weekly-share-card"
      dir="rtl"
      className="mx-auto mt-12 max-w-[1100px] rounded-[28px] border border-[#ebe4f7] bg-white p-5 shadow-[0_14px_42px_rgba(91,33,182,0.06)] md:mt-16 md:p-6"
    >
      <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="text-[13px] font-black text-violet-700">کارت آماده اشتراک</div>

          <h2 className="mt-2 text-[26px] font-black leading-[1.15] tracking-[-0.05em] text-slate-950 md:text-[34px]">
            ببین این هفته چی ترکونده!
          </h2>

          <p className="mt-3 max-w-[640px] text-[14px] font-semibold leading-7 text-slate-600">
            سه کشف محبوب هفته را توی یک کارت شیک جمع کردیم؛ دانلودش کن یا با یک کلیک به اشتراک بگذار و به بقیه نشان بده این هفته رواج دست کی بوده.
          </p>

          <div className="mt-4 flex flex-wrap gap-2 text-[12px] font-black text-slate-500">
            <span className="rounded-full bg-violet-50 px-3 py-1.5 text-violet-700">
              {fa(topThree.length)} برنده محبوب
            </span>
            <span className="rounded-full bg-rose-50 px-3 py-1.5 text-rose-600">
              {fa(totalLikes)} لایک از کاربران
            </span>
            <span className="rounded-full bg-amber-50 px-3 py-1.5 text-amber-700">
              آماده استوری
            </span>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 md:min-w-[360px]">
          <button
            type="button"
            onClick={handleShareCard}
            disabled={isSharing}
            className="group relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[18px] bg-gradient-to-l from-[#5b21b6] via-[#7c3aed] to-[#4c1d95] bg-[length:180%_100%] px-5 py-3 text-sm font-black text-white shadow-[0_14px_28px_rgba(124,58,237,0.2)] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[position:100%_0] hover:shadow-[0_18px_34px_rgba(124,58,237,0.28)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-70"
          >
            <span className="relative z-10">{isSharing ? "در حال ساخت..." : "اشتراک‌گذاری کارت"}</span>
            <Share2 className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:rotate-12 group-hover:scale-110" />
          </button>

          <button
            type="button"
            onClick={handleDownloadImage}
            disabled={isDownloading}
            className="group relative inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-[18px] border border-violet-200 bg-white px-5 py-3 text-sm font-black text-violet-700 shadow-sm transition duration-300 before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-violet-50 before:transition-all before:duration-500 hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(124,58,237,0.14)] hover:before:w-full active:scale-[0.98] disabled:pointer-events-none disabled:opacity-70"
          >
            <span className="relative z-10">{isDownloading ? "در حال ساخت..." : "دانلود تصویر"}</span>
            <Download className="relative z-10 h-4 w-4 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-hover:stroke-[2.8]" />
          </button>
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
        <Icon className="h-[18px] w-[18px]" />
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
  forExport = false,
}: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
  sharePosition: number;
  forExport?: boolean;
}) {
  const first = topThree[0];
  const second = topThree[1];
  const third = topThree[2];

  const stats = [
    { icon: Heart, label: 'لایک کل', value: fa(totalLikes), tone: 'rose' as const },
    { icon: Box, label: 'محصول', value: fa(productCount), tone: 'violet' as const },
    { icon: Lightbulb, label: 'ایده', value: fa(ideaCount), tone: 'emerald' as const },
    { icon: Megaphone, label: 'کمپین', value: fa(campaignCount), tone: 'amber' as const },
  ];

  return (
    <section
      className={cn(
        'relative rounded-[30px] bg-white p-2 shadow-[0_14px_34px_rgba(92,52,170,0.08)] md:rounded-[34px] md:p-3 print:rounded-none print:bg-transparent print:p-0 print:shadow-none',
        forExport && 'rounded-[34px] bg-transparent p-0 shadow-none'
      )}
    >
      <div className="relative overflow-hidden rounded-[30px] border border-violet-200/80 bg-[linear-gradient(145deg,#ffffff_0%,#faf7ff_48%,#fff8ea_100%)] p-4 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.65)] md:p-5">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_15%,rgba(124,58,237,0.11),transparent_28%),radial-gradient(circle_at_82%_80%,rgba(251,191,36,0.14),transparent_26%)]" />
        <div className="pointer-events-none absolute -left-16 -top-12 h-44 w-44 rounded-full border border-violet-100/90" />
        <div className="pointer-events-none absolute -left-8 top-16 h-28 w-28 rounded-full border border-violet-100/60" />
        <div className="pointer-events-none absolute left-6 top-6 h-10 w-10 rounded-tl-[18px] border-l-[4px] border-t-[4px] border-amber-300" />
        <div className="pointer-events-none absolute right-6 top-6 h-10 w-10 rounded-tr-[18px] border-r-[4px] border-t-[4px] border-amber-300" />
        <div className="pointer-events-none absolute bottom-6 left-6 h-10 w-10 rounded-bl-[18px] border-b-[4px] border-l-[4px] border-violet-200" />
        <div className="pointer-events-none absolute bottom-6 right-6 h-10 w-10 rounded-br-[18px] border-b-[4px] border-r-[4px] border-violet-200" />

        <div dir="rtl" className="relative z-10">
          <div className="text-center">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/90 px-4 py-1.5 text-[16px] font-black text-violet-700 shadow-[0_8px_18px_rgba(124,58,237,0.10)]">
              <WalletCards className="h-4 w-4" />
              رواج
            </div>
            <h3 className="mx-auto mt-4 max-w-[580px] text-[30px] font-black leading-[1.12] tracking-[-0.05em] text-slate-950 md:text-[40px]">
              کشف‌های این هفته رواج
            </h3>
            <div className="mt-3 inline-flex items-center gap-2 rounded-full border border-amber-200 bg-white px-5 py-2 text-[14px] font-black text-violet-700 shadow-[0_8px_18px_rgba(251,191,36,0.10)]">
              <CalendarDays className="h-4 w-4 text-amber-500" />
              هفته ۲۰
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
            {stats.map((stat) => (
              <ExportStatCard key={stat.label} icon={stat.icon} label={stat.label} value={stat.value} tone={stat.tone} />
            ))}
          </div>

          {first ? <ExportFeaturedWinner item={first} rank={1} /> : null}

          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {second ? <ExportCompactWinner item={second} rank={2} accent="violet" /> : null}
            {third ? <ExportCompactWinner item={third} rank={3} accent="emerald" /> : null}
          </div>

          <div className="mt-4 rounded-[22px] border border-amber-200 bg-[linear-gradient(90deg,#fff9ea_0%,#ffffff_45%,#fff7e6_100%)] px-4 py-3 shadow-[0_12px_22px_rgba(251,191,36,0.10)] md:px-4 md:py-3">
            <div className="flex items-center gap-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-600 to-violet-500 text-white shadow-[0_12px_20px_rgba(124,58,237,0.22)]">
                <Users className="h-5 w-5" />
              </div>
              <p className="flex-1 text-[14px] font-black leading-6 text-slate-900 md:text-[16px] md:leading-7">
                تو <span className="text-violet-700">{fa(sharePosition)}مین</span> نفری هستی که این کارت را به اشتراک می‌گذاری
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function ExportStatCard({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: 'violet' | 'emerald' | 'amber' | 'rose';
}) {
  const tones = {
    violet: 'bg-violet-50 text-violet-700 border-violet-100',
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-600 border-rose-100',
  };

  return (
    <div className="rounded-[17px] border border-white/70 bg-white/86 px-2.5 py-2.5 text-center shadow-[0_10px_22px_rgba(15,23,42,0.05)] backdrop-blur">
      <div className={cn('mx-auto flex h-9 w-9 items-center justify-center rounded-2xl border', tones[tone])}>
        <Icon className="h-[18px] w-[18px]" />
      </div>
      <div className="mt-1.5 text-[18px] font-black text-slate-950 md:text-[20px]">{value}</div>
      <div className="mt-0.5 text-[11px] font-black text-slate-500">{label}</div>
    </div>
  );
}

function ExportFeaturedWinner({
  item,
  rank,
}: {
  item: WeeklyItem;
  rank: number;
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <div className="mt-5 overflow-hidden rounded-[26px] border border-white/80 bg-white/92 p-4 shadow-[0_18px_34px_rgba(91,33,182,0.08)] md:p-5">
      <div className="grid items-center gap-5 md:grid-cols-[135px_minmax(0,1fr)]">
        <div className={cn("relative mx-auto flex h-32 w-32 items-center justify-center rounded-[28px] border border-white/90 bg-gradient-to-br text-[66px] shadow-[0_14px_26px_rgba(91,33,182,0.10)] md:h-36 md:w-36 md:text-[72px]", item.imageTone)}>
          {item.emoji}
          <div className="absolute -bottom-4 right-1/2 flex h-12 w-12 translate-x-1/2 items-center justify-center rounded-full border-[4px] border-amber-300 bg-white text-[23px] font-black text-amber-600 shadow-[0_10px_20px_rgba(251,191,36,0.16)]">
            {fa(rank)}
          </div>
        </div>

        <div className="text-right">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className={cn('inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-black', meta.pill)}>
              <TypeIcon className="h-4 w-4" />
              {meta.label}
            </div>
            <div className="rounded-full bg-amber-50 px-3 py-1.5 text-[12px] font-black text-amber-700">
              رتبه اول هفته
            </div>
          </div>

          <h4 className="mt-4 text-[23px] font-black leading-[1.2] tracking-[-0.04em] text-slate-950 md:text-[26px]">
            {item.title}
          </h4>
          <div className="mt-1.5 text-[13px] font-black text-slate-400 md:text-[14px]">{item.creator}</div>
          <p className="mt-2 max-w-[480px] text-[12px] font-bold leading-6 text-slate-500 md:text-[13px]">
            {item.description}
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-4">
            <ExportMetric icon={Heart} label="لایک" value={fa(item.likes)} tone="rose" />
            <ExportMetric icon={Eye} label="بازدید" value={fa(item.views)} tone="violet" />
            <ExportMetric icon={ShoppingCart} label="می‌خرم" value={item.buyIntent ? fa(item.buyIntent) : '—'} tone="amber" />
            <ExportMetric icon={TrendingUp} label="رشد" value={`+${fa(item.growth)}%`} tone="emerald" />
          </div>
        </div>
      </div>
    </div>
  );
}

function ExportCompactWinner({
  item,
  rank,
  accent,
}: {
  item: WeeklyItem;
  rank: number;
  accent: 'violet' | 'emerald';
}) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;
  const accentTone = accent === 'violet'
    ? 'border-violet-300 text-violet-700 bg-violet-50'
    : 'border-emerald-300 text-emerald-700 bg-emerald-50';

  return (
    <div className="rounded-[22px] border border-white/80 bg-white/88 p-3.5 shadow-[0_12px_24px_rgba(15,23,42,0.05)]">
      <div className="flex items-start gap-4">
        <div className={cn('relative flex h-20 w-20 shrink-0 items-center justify-center rounded-[20px] border border-white/80 bg-gradient-to-br text-[42px] shadow-[0_12px_24px_rgba(100,70,160,0.10)]', item.imageTone)}>
          {item.emoji}
          <div className={cn('absolute -bottom-3 right-1/2 flex h-9 w-9 translate-x-1/2 items-center justify-center rounded-full border-[3px] bg-white text-[18px] font-black shadow-[0_8px_18px_rgba(15,23,42,0.08)]', accent === 'violet' ? 'border-violet-300 text-violet-700' : 'border-emerald-300 text-emerald-700')}>
            {fa(rank)}
          </div>
        </div>

        <div className="min-w-0 flex-1 text-right">
          <div className="flex items-center justify-between gap-2">
            <div className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-black', meta.pill)}>
              <TypeIcon className="h-3.5 w-3.5" />
              {meta.label}
            </div>
            <div className={cn('rounded-full border px-2.5 py-1 text-[11px] font-black', accentTone)}>
              رتبه {fa(rank)}
            </div>
          </div>
          <h5 className="mt-2 text-[16px] font-black leading-6 tracking-[-0.03em] text-slate-950">{item.title}</h5>
          <div className="mt-0.5 text-[12px] font-black text-slate-400">{item.creator}</div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12px] font-black">
            <span className="inline-flex items-center gap-1 text-rose-500"><Heart className="h-3.5 w-3.5 fill-current" />{fa(item.likes)}</span>
            <span className="inline-flex items-center gap-1 text-slate-500"><Eye className="h-3.5 w-3.5" />{fa(item.views)}</span>
            <span className="inline-flex items-center gap-1 text-emerald-600"><TrendingUp className="h-3.5 w-3.5" />+{fa(item.growth)}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function ExportMetric({
  icon: Icon,
  label,
  value,
  tone,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  tone: 'violet' | 'emerald' | 'amber' | 'rose';
}) {
  const tones = {
    violet: 'bg-violet-50 text-violet-700',
    emerald: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    rose: 'bg-rose-50 text-rose-600',
  };

  return (
    <div className="rounded-[16px] border border-slate-100 bg-slate-50/70 px-2.5 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className={cn('flex h-7 w-7 items-center justify-center rounded-xl', tones[tone])}>
          <Icon className="h-4 w-4" />
        </div>
        <div className="text-[13px] font-black text-slate-900">{value}</div>
      </div>
      <div className="mt-1 text-[10px] font-black text-slate-400">{label}</div>
    </div>
  );
}

function MobileSummaryPill({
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
    violet: "text-violet-600 bg-violet-50 border-violet-100",
    emerald: "text-emerald-600 bg-emerald-50 border-emerald-100",
    amber: "text-amber-600 bg-amber-50 border-amber-100",
    rose: "text-rose-500 bg-rose-50 border-rose-100",
  }[tone];

  return (
    <div className={cn("flex min-w-0 items-center justify-between gap-2 rounded-2xl border px-3 py-2.5 text-[12px] font-black", color)}>
      <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
        <Icon className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 text-slate-900">{value}</span>
    </div>
  );
}

function MobileWinnerCard({
  item,
  rank,
  tone,
  bg,
}: {
  item: WeeklyItem;
  rank: number;
  tone: string;
  bg: string;
}) {
  return (
    <article className={cn("relative flex items-center gap-3 rounded-[22px] border border-white/80 bg-gradient-to-l p-3 shadow-[0_10px_24px_rgba(100,70,160,0.08)]", bg)}>
      <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-[20px] bg-white/72 text-[42px] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.75)]">
        {item.emoji}
      </div>

      <div className="min-w-0 flex-1">
        <div className={cn("mb-1 flex h-8 w-8 items-center justify-center rounded-full border-[3px] bg-white text-[16px] font-black", tone)}>
          {fa(rank)}
        </div>
        <h4 className="truncate text-[15px] font-black text-slate-950">{item.title}</h4>
        <div className="mt-1 inline-flex items-center gap-1 text-[12px] font-black text-rose-500">
          <Heart className="h-3.5 w-3.5 fill-current" />
          {fa(item.likes)} لایک
        </div>
      </div>
    </article>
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
