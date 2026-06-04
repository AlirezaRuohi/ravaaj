"use client";

import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft,
  BarChart3,
  Box,
  CalendarDays,
  Download,
  Eye,
  Flame,
  Heart,
  Lightbulb,
  Megaphone,
  MessageCircle,
  Rocket,
  ShoppingCart,
  Sparkles,
  TrendingUp,
  Trophy,
  WalletCards,
} from "lucide-react";

/**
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

const hotIdeas = [
  { title: "جارو رباتیک پنجره", creator: "محمد کریمی", growth: 33, emoji: "🧽" },
  { title: "کیف هوشمند مدرسه", creator: "نیما کاظمی", growth: 26, emoji: "🎒" },
  { title: "هولدر ساز سبز رومیزی", creator: "آرمان رضایی", growth: 21, emoji: "🖥️" },
];

const discussions = [
  {
    user: "سارا محمدی",
    text: "به نظرم گلدون خودآبی می‌تونه برای آپارتمان‌ها خیلی کاربردی باشه.",
  },
  {
    user: "علی رضایی",
    text: "ایرباد صدا اگر قیمت مناسب داشته باشه، قطعاً می‌خرمش.",
  },
  {
    user: "نگار حسینی",
    text: "کمپین نهال امید ایده قشنگیه، مخصوصاً برای مدرسه‌ها.",
  },
];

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
  const buyWinner = [...weeklyItems].sort((a, b) => b.buyIntent - a.buyIntent)[0];
  const campaignWinner = [...weeklyItems]
    .filter((item) => item.type === "campaign")
    .sort((a, b) => b.likes - a.likes)[0];

  return (
    <main dir="rtl" className="min-h-screen bg-[#f7f3fc] px-3 py-4 text-slate-950 md:px-6 md:py-7">
      <div className="mx-auto max-w-[1500px] rounded-[34px] border border-[#ece4f7] bg-[#fcfbff] p-4 shadow-[0_22px_80px_rgba(91,33,182,0.08)] md:p-7">
        <HeroSection
          totalLikes={totalLikes}
          productCount={productCount}
          ideaCount={ideaCount}
          campaignCount={campaignCount}
        />

        <section className="mt-6 rounded-[30px] border border-[#eee8f8] bg-white p-4 shadow-[0_14px_44px_rgba(103,58,183,0.05)] md:p-5">
          <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap gap-2">
              {filters.map((filter) => {
                const Icon = filter.icon;
                const isActive = activeFilter === filter.key;

                return (
                  <button
                    key={filter.key}
                    onClick={() => setActiveFilter(filter.key)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-black transition",
                      isActive
                        ? "border-[#7c3aed] bg-[#7c3aed] text-white shadow-[0_12px_28px_rgba(124,58,237,0.22)]"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-violet-50 hover:text-violet-700"
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {filter.label}
                  </button>
                );
              })}
            </div>

            <div className="text-right">
              <div className="inline-flex items-center gap-2 text-[28px] font-black tracking-[-0.04em] text-slate-950 md:text-[36px]">
                <BarChart3 className="h-8 w-8 text-violet-600" />
                جدول رقابت هفتگی
              </div>
              <p className="mt-1 text-sm font-bold text-slate-500">
                همه در یک میدان؛ فقط محبوب‌ترین‌ها برنده می‌شوند.
              </p>
            </div>
          </div>

          <div dir="ltr" className="grid gap-4 lg:grid-cols-[1fr_1.08fr_1fr]">
            {topThree[1] && <TopRankCard item={topThree[1]} rank={2} />}
            {topThree[0] && <TopRankCard item={topThree[0]} rank={1} featured />}
            {topThree[2] && <TopRankCard item={topThree[2]} rank={3} />}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
            {restItems.map((item, index) => (
              <SmallRankCard key={item.id} item={item} rank={index + 4} />
            ))}
          </div>
        </section>

        <section className="mt-5 grid gap-4 xl:grid-cols-[1.08fr_1fr_1fr_1.12fr]">
          <Panel title="محصول با بیشترین می‌خرم" icon={ShoppingCart} tone="violet">
            <div className="flex items-center gap-4">
              <ItemAvatar item={buyWinner} size="lg" />
              <div className="min-w-0">
                <h3 className="truncate text-2xl font-black text-slate-950">{buyWinner.title}</h3>
                <p className="mt-1 text-sm font-bold text-slate-400">{buyWinner.creator}</p>
                <div className="mt-4 rounded-2xl bg-violet-50 px-4 py-3 text-lg font-black text-violet-700">
                  {fa(buyWinner.buyIntent)} نفر می‌خرم
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="کمپین منتخب هفته" icon={Sparkles} tone="amber">
            <div className="flex items-center gap-4">
              <ItemAvatar item={campaignWinner} size="md" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-2xl font-black text-slate-950">{campaignWinner.title}</h3>
                <p className="mt-1 text-sm font-bold text-slate-400">{campaignWinner.creator}</p>
                <div className="mt-4 text-sm font-black text-slate-500">۷۸٪ تا هدف ۲۰٬۰۰۰ لایک</div>
                <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                  <div className="h-full w-[78%] rounded-full bg-gradient-to-l from-emerald-500 to-violet-600" />
                </div>
              </div>
            </div>
          </Panel>

          <Panel title="ایده‌های در حال رشد" icon={TrendingUp} tone="emerald">
            <div className="space-y-3">
              {hotIdeas.map((idea) => (
                <div key={idea.title} className="flex items-center justify-between rounded-2xl bg-slate-50 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="text-2xl">{idea.emoji}</div>
                    <div>
                      <div className="font-black text-slate-800">{idea.title}</div>
                      <div className="mt-1 text-xs font-bold text-slate-400">{idea.creator}</div>
                    </div>
                  </div>
                  <div className="font-black text-emerald-600">+{fa(idea.growth)}٪</div>
                </div>
              ))}
              <button className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 px-4 py-3 text-sm font-black text-violet-700">
                مشاهده همه
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </Panel>

          <Panel title="گفت‌وگوی داغ" icon={MessageCircle} tone="violet">
            <div className="space-y-3">
              {discussions.map((entry) => (
                <div key={entry.user} className="rounded-2xl bg-slate-50 px-4 py-3">
                  <div className="text-sm font-black text-violet-700">{entry.user}</div>
                  <p className="mt-1 text-sm font-semibold leading-7 text-slate-600">{entry.text}</p>
                </div>
              ))}
              <button className="inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-200 px-4 py-3 text-sm font-black text-violet-700">
                مشاهده همه گفتگوها
                <ArrowLeft className="h-4 w-4" />
              </button>
            </div>
          </Panel>
        </section>

        <section className="mt-4 grid gap-4 xl:grid-cols-[1fr_1.35fr]">
          <Panel title="روند این هفته" icon={Flame} tone="violet">
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <TrendPill icon={TrendingUp} title="نرخ تعامل" value="+۲۶٪" sub="نسبت به هفته قبل" tone="emerald" />
              <TrendPill icon={Eye} title="بازدید کل" value="۲۴۳K" sub="نسبت به هفته قبل +۳۲٪" tone="violet" />
              <TrendPill icon={MessageCircle} title="گفت‌وگوها" value="۳٬۸۴۱" sub="نسبت به هفته قبل +۱۸٪" tone="sky" />
              <TrendPill icon={ShoppingCart} title="می‌خرم‌ها" value="۷٬۲۳۶" sub="نسبت به هفته قبل +۲۹٪" tone="amber" />
            </div>
          </Panel>

          <div className="grid gap-4 md:grid-cols-[0.92fr_1.28fr]">
            <Panel title="کارت اشتراک هفتگی" icon={WalletCards} tone="amber">
              <p className="text-sm font-semibold leading-7 text-slate-500">
                نتیجه این هفته را به یک کارت آماده برای اشتراک تبدیل کن.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <button className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-[#5b21b6] to-[#7c3aed] px-5 py-3 text-sm font-black text-white shadow-[0_16px_30px_rgba(124,58,237,0.22)]">
                  ساخت کارت هفته
                </button>
                <button className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 px-5 py-3 text-sm font-black text-violet-700">
                  <Download className="h-4 w-4" />
                  ذخیره تصویر
                </button>
              </div>
            </Panel>

            <SharePreview
              topThree={allRanked.slice(0, 3)}
              totalLikes={totalLikes}
              productCount={productCount}
              ideaCount={ideaCount}
              campaignCount={campaignCount}
            />
          </div>
        </section>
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
      className="relative isolate grid min-h-[420px] overflow-hidden rounded-[30px] border border-[#eee8f8] bg-white px-4 py-6 shadow-[0_14px_44px_rgba(103,58,183,0.05)] md:px-8 lg:grid-cols-[1.04fr_1fr] lg:px-10 xl:min-h-[520px]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_22%,rgba(245,158,11,0.12),transparent_22%),radial-gradient(circle_at_62%_36%,rgba(124,58,237,0.1),transparent_24%)]" />

      <div className="relative min-h-[360px] lg:min-h-[480px]">
        <span className="absolute left-[7%] top-[10%] h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_26px_rgba(251,191,36,0.8)]" />
        <span className="absolute right-[18%] top-[12%] h-4 w-4 rounded-full bg-violet-600 shadow-[0_0_32px_rgba(124,58,237,0.78)]" />
        <span className="absolute right-[10%] top-[26%] h-3 w-3 rounded-full bg-slate-300" />
        <span className="absolute left-[3%] top-[38%] text-4xl text-amber-400">✦</span>
        <span className="absolute right-[26%] top-[20%] text-xl text-amber-400">✦</span>

        <img
          src="/images/weekly-box.png"
          alt="جعبه کشف هفتگی رواج"
          className="absolute left-1/2 top-1/2 h-[430px] w-[560px] max-w-none -translate-x-1/2 -translate-y-1/2 object-contain drop-shadow-[0_36px_42px_rgba(88,28,135,0.24)] md:h-[500px] md:w-[650px] lg:left-[48%] lg:h-[600px] lg:w-[780px] xl:h-[660px] xl:w-[860px]"
        />
      </div>

      <div dir="rtl" className="relative z-10 flex flex-col justify-center lg:pr-4">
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
          <button className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-[#5b21b6] to-[#7c3aed] px-7 py-4 text-sm font-black text-white shadow-[0_20px_40px_rgba(124,58,237,0.25)] transition hover:-translate-y-0.5">
            <Rocket className="h-4 w-4" />
            جعبه هفته رو رواج بده
          </button>
          <button className="inline-flex items-center gap-2 rounded-2xl border border-amber-400 bg-white px-7 py-4 text-sm font-black text-amber-700 transition hover:bg-amber-50">
            <WalletCards className="h-4 w-4" />
            ساخت کارت اشتراک
          </button>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          <HeroMetric icon={Heart} value={fa(totalLikes)} label="لایک در این هفته" tone="rose" />
          <HeroMetric icon={Megaphone} value={fa(campaignCount)} label="کمپین در رقابت" tone="amber" />
          <HeroMetric icon={Lightbulb} value={fa(ideaCount)} label="ایده در رقابت" tone="emerald" />
          <HeroMetric icon={Box} value={fa(productCount)} label="محصول در رقابت" tone="violet" />
        </div>
      </div>
    </section>
  );
}

function HeroMetric({
  icon: Icon,
  value,
  label,
  tone,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
  tone: "rose" | "amber" | "emerald" | "violet";
}) {
  const styles = {
    rose: "bg-rose-50 text-rose-600 border-rose-100",
    amber: "bg-amber-50 text-amber-600 border-amber-100",
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
    violet: "bg-violet-50 text-violet-600 border-violet-100",
  }[tone];

  return (
    <div className="rounded-[22px] border border-slate-100 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[25px] font-black text-slate-900">{value}</div>
          <div className="mt-1 text-xs font-bold text-slate-400">{label}</div>
        </div>
        <div className={cn("rounded-2xl border p-2.5", styles)}>
          <Icon className="h-5 w-5" />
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
        "relative overflow-hidden rounded-[28px] border bg-white p-5 transition hover:-translate-y-1 hover:shadow-[0_18px_48px_rgba(100,70,160,0.12)]",
        featured ? "border-amber-300 shadow-[0_16px_46px_rgba(245,158,11,0.18)]" : "border-slate-200"
      )}
    >
      <div
        className={cn(
          "absolute left-4 top-4 flex h-12 w-12 items-center justify-center rounded-full text-xl font-black shadow-lg",
          rank === 1 && "bg-gradient-to-br from-amber-200 to-amber-500 text-white",
          rank === 2 && "bg-gradient-to-br from-slate-100 to-slate-300 text-slate-700",
          rank === 3 && "bg-gradient-to-br from-orange-200 to-orange-500 text-white"
        )}
      >
        {fa(rank)}
      </div>

      <div className="flex items-center justify-end">
        <span className={cn("inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-black", meta.pill)}>
          <TypeIcon className="h-3.5 w-3.5" />
          {meta.label}
        </span>
      </div>

      <div className={cn("mx-auto mt-6 flex h-[170px] w-[170px] items-center justify-center rounded-[34px] bg-gradient-to-br text-[74px]", item.imageTone)}>
        {item.emoji}
      </div>

      <div className="mt-5 text-center">
        <h3 className="text-[28px] font-black tracking-[-0.04em] text-slate-950 md:text-[32px]">{item.title}</h3>
        <p className="mt-1 text-sm font-bold text-slate-400">{item.creator}</p>
        <p className="mx-auto mt-3 max-w-[320px] text-sm font-semibold leading-7 text-slate-500">{item.description}</p>
      </div>

      <div className="mt-5 flex items-center justify-center gap-2 text-[18px] font-black text-rose-500">
        <Heart className="h-5 w-5 fill-current" />
        {fa(item.likes)}
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2 rounded-[22px] bg-slate-50 p-3">
        <MetricCell icon={MessageCircle} value={fa(item.comments)} label="گفت‌وگو" />
        <MetricCell icon={Eye} value={compact(item.views)} label="دیدن" />
        <MetricCell icon={ShoppingCart} value={fa(item.buyIntent)} label="می‌خرم" />
        <MetricCell icon={TrendingUp} value={`+${fa(item.growth)}٪`} label="رشد" positive />
      </div>
    </article>
  );
}

function MetricCell({
  icon: Icon,
  value,
  label,
  positive,
}: {
  icon: LucideIcon;
  value: string;
  label: string;
  positive?: boolean;
}) {
  return (
    <div className="text-center">
      <div className={cn("flex items-center justify-center gap-1 text-sm font-black", positive ? "text-emerald-600" : "text-slate-700")}>
        <Icon className="h-3.5 w-3.5" />
        {value}
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-400">{label}</div>
    </div>
  );
}

function SmallRankCard({ item, rank }: { item: WeeklyItem; rank: number }) {
  const meta = typeMeta[item.type];
  const TypeIcon = meta.icon;

  return (
    <article className="rounded-[24px] border border-slate-200 bg-white p-3.5 shadow-[0_10px_28px_rgba(100,70,160,0.05)] transition hover:-translate-y-1 hover:shadow-[0_14px_34px_rgba(100,70,160,0.1)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <span className="text-lg font-black text-slate-500">{fa(rank)}</span>
        <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-black", meta.pill)}>
          <TypeIcon className="h-3 w-3" />
          {meta.label}
        </span>
      </div>

      <div className={cn("flex h-24 items-center justify-center rounded-[22px] bg-gradient-to-br text-5xl", item.imageTone)}>
        {item.emoji}
      </div>

      <h4 className="mt-3 min-h-[48px] text-sm font-black leading-6 text-slate-900">{item.title}</h4>
      <p className="mt-1 truncate text-xs font-bold text-slate-400">{item.creator}</p>

      <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2">
        <span className="inline-flex items-center gap-1 text-sm font-black text-rose-500">
          <Heart className="h-3.5 w-3.5 fill-current" />
          {fa(item.likes)}
        </span>
        <span className="text-xs font-black text-emerald-600">+{fa(item.growth)}٪</span>
      </div>
    </article>
  );
}

function Panel({
  title,
  icon: Icon,
  tone,
  children,
}: {
  title: string;
  icon: LucideIcon;
  tone: "violet" | "amber" | "emerald";
  children: ReactNode;
}) {
  const toneClass = {
    violet: "bg-violet-50 text-violet-700 border-violet-100",
    amber: "bg-amber-50 text-amber-700 border-amber-100",
    emerald: "bg-emerald-50 text-emerald-700 border-emerald-100",
  }[tone];

  return (
    <section className="rounded-[28px] border border-[#eee8f8] bg-white p-5 shadow-[0_14px_40px_rgba(103,58,183,0.05)]">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-[18px] font-black tracking-[-0.03em] text-slate-950">{title}</h2>
        <div className={cn("rounded-2xl border p-2.5", toneClass)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      {children}
    </section>
  );
}

function ItemAvatar({ item, size }: { item: WeeklyItem; size: "lg" | "md" }) {
  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center rounded-[28px] bg-gradient-to-br text-center",
        item.imageTone,
        size === "lg" ? "h-28 w-28 text-6xl" : "h-24 w-24 text-5xl"
      )}
    >
      {item.emoji}
    </div>
  );
}

function TrendPill({
  icon: Icon,
  title,
  value,
  sub,
  tone,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  sub: string;
  tone: "emerald" | "violet" | "sky" | "amber";
}) {
  const color = {
    emerald: "bg-emerald-50 text-emerald-600 border-emerald-100",
    violet: "bg-violet-50 text-violet-600 border-violet-100",
    sky: "bg-sky-50 text-sky-600 border-sky-100",
    amber: "bg-amber-50 text-amber-600 border-amber-100",
  }[tone];

  return (
    <div className="rounded-[22px] border border-slate-200 bg-white px-4 py-3">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-xs font-bold text-slate-400">{title}</div>
          <div className="mt-1 text-[28px] font-black text-slate-900">{value}</div>
        </div>
        <div className={cn("rounded-2xl border p-2.5", color)}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
      <div className="mt-2 text-xs font-bold text-slate-400">{sub}</div>
    </div>
  );
}

function SharePreview({
  topThree,
  totalLikes,
  productCount,
  ideaCount,
  campaignCount,
}: {
  topThree: WeeklyItem[];
  totalLikes: number;
  productCount: number;
  ideaCount: number;
  campaignCount: number;
}) {
  return (
    <section className="relative overflow-hidden rounded-[30px] border-[3px] border-violet-200 bg-white p-5 shadow-[0_18px_48px_rgba(124,58,237,0.14)]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.15),transparent_24%),radial-gradient(circle_at_bottom_right,rgba(124,58,237,0.14),transparent_30%)]" />

      <div className="relative z-10 grid gap-5 md:grid-cols-[1.35fr_0.65fr]">
        <div>
          <div className="text-center">
            <div className="text-xl font-black text-violet-700">رواج</div>
            <h3 className="mt-1 text-[28px] font-black tracking-[-0.04em] text-slate-950 md:text-[34px]">کشف‌های این هفته رواج</h3>
            <p className="mt-1 text-sm font-bold text-slate-400">هفته ۲۰</p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-4">
            {topThree.map((item, index) => (
              <div key={item.id} className="text-center">
                <div className="mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-[24px] bg-white text-4xl shadow-[0_10px_28px_rgba(100,70,160,0.1)] md:h-24 md:w-24 md:text-5xl">
                  {item.emoji}
                </div>
                <div className="mx-auto mb-2 flex h-8 w-8 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-white">
                  {fa(index + 1)}
                </div>
                <div className="truncate text-sm font-black text-slate-900">{item.title}</div>
                <div className="mt-1 text-xs font-black text-rose-500">{fa(item.likes)} لایک</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[24px] bg-white/90 p-4 shadow-inner">
          <div className="space-y-4 text-sm font-black text-slate-700">
            <InfoLine icon={Box} label="محصول" value={fa(productCount)} tone="violet" />
            <InfoLine icon={Lightbulb} label="ایده" value={fa(ideaCount)} tone="emerald" />
            <InfoLine icon={Megaphone} label="کمپین" value={fa(campaignCount)} tone="amber" />
            <InfoLine icon={Heart} label="لایک کل" value={fa(totalLikes)} tone="rose" />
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
    <div className="flex items-center justify-between">
      <span className={cn("inline-flex items-center gap-2", color)}>
        <Icon className="h-4 w-4" />
        {label}
      </span>
      <span>{value}</span>
    </div>
  );
}
