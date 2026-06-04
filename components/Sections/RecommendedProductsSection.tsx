"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BarChart3,
  CalendarDays,
  CreditCard,
  Download,
  Eye,
  Headphones,
  Heart,
  Lightbulb,
  MapPin,
  Megaphone,
  MessageCircle,
  Package,
  Rocket,
  Search,
  Share2,
  ShoppingCart,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Users,
  WandSparkles,
  Coffee,
  Droplets,
  Leaf,
} from "lucide-react";

type DiscoveryKind = "product" | "idea" | "campaign";
type FilterKind = "all" | DiscoveryKind;

type WeeklyItem = {
  id: number;
  kind: DiscoveryKind;
  title: string;
  creator: string;
  description: string;
  likes: number;
  views: number;
  comments: number;
  buyIntent: number;
  growth: number;
  tag: string;
  gradient: string;
  Icon: LucideIcon;
};

const nf = new Intl.NumberFormat("fa-IR");

const kindMeta: Record<
  DiscoveryKind,
  {
    label: string;
    Icon: LucideIcon;
    badge: string;
    text: string;
    softBg: string;
    ring: string;
  }
> = {
  product: {
    label: "محصول",
    Icon: Package,
    badge: "bg-violet-50 text-violet-700 border-violet-100",
    text: "text-violet-700",
    softBg: "bg-violet-50",
    ring: "ring-violet-200",
  },
  idea: {
    label: "ایده",
    Icon: Lightbulb,
    badge: "bg-emerald-50 text-emerald-700 border-emerald-100",
    text: "text-emerald-700",
    softBg: "bg-emerald-50",
    ring: "ring-emerald-200",
  },
  campaign: {
    label: "کمپین",
    Icon: Megaphone,
    badge: "bg-amber-50 text-amber-700 border-amber-100",
    text: "text-amber-700",
    softBg: "bg-amber-50",
    ring: "ring-amber-200",
  },
};

const weeklyItems: WeeklyItem[] = [
  {
    id: 1,
    kind: "idea",
    title: "گلدون خودآبی هوشمند",
    creator: "مریم احمدی",
    description: "گلدانی که رطوبت خاک را می‌سنجد و زمان آب‌دهی را پیشنهاد می‌دهد.",
    likes: 18986,
    views: 21200,
    comments: 612,
    buyIntent: 2350,
    growth: 38,
    tag: "خانه هوشمند",
    gradient: "from-emerald-100 via-violet-50 to-violet-100",
    Icon: Leaf,
  },
  {
    id: 2,
    kind: "product",
    title: "ایرباد هوشمند صدا",
    creator: "تسکینو",
    description: "ایرباد کم‌نویز با تنظیم خودکار صدا برای کار و مطالعه.",
    likes: 12430,
    views: 12500,
    comments: 424,
    buyIntent: 1890,
    growth: 34,
    tag: "گجت",
    gradient: "from-violet-100 via-purple-50 to-indigo-100",
    Icon: Headphones,
  },
  {
    id: 3,
    kind: "campaign",
    title: "نهال امید",
    creator: "برای زمین سبزتر",
    description: "کمپین همراهی برای تولید بسته‌های کوچک کاشت خانگی.",
    likes: 10328,
    views: 10500,
    comments: 398,
    buyIntent: 0,
    growth: 19,
    tag: "محیط زیست",
    gradient: "from-amber-100 via-emerald-50 to-lime-100",
    Icon: Leaf,
  },
  {
    id: 4,
    kind: "product",
    title: "ماگ دمای هوشمند",
    creator: "هومینو",
    description: "ماگی که دمای نوشیدنی را ثابت نگه می‌دارد.",
    likes: 8452,
    views: 9400,
    comments: 281,
    buyIntent: 980,
    growth: 26,
    tag: "خانه",
    gradient: "from-zinc-100 via-violet-50 to-stone-100",
    Icon: Coffee,
  },
  {
    id: 5,
    kind: "idea",
    title: "ردیاب وسایل بلوتوثی",
    creator: "علیرضا نوری",
    description: "یک تگ کوچک برای پیدا کردن کیف، کلید و وسایل روزمره.",
    likes: 6971,
    views: 7800,
    comments: 210,
    buyIntent: 740,
    growth: 22,
    tag: "گجت روزمره",
    gradient: "from-pink-100 via-violet-50 to-fuchsia-100",
    Icon: MapPin,
  },
  {
    id: 6,
    kind: "campaign",
    title: "پاکسازی ساحل",
    creator: "سپهر پاک",
    description: "ساخت کیت‌های ساده جمع‌آوری زباله برای گروه‌های محلی.",
    likes: 6120,
    views: 6200,
    comments: 187,
    buyIntent: 0,
    growth: 17,
    tag: "اجتماعی",
    gradient: "from-sky-100 via-amber-50 to-teal-100",
    Icon: Sparkles,
  },
  {
    id: 7,
    kind: "product",
    title: "چراغ مطالعه خمیده",
    creator: "روشنک",
    description: "چراغ کم‌مصرف با نور نرم برای میز کار و مطالعه.",
    likes: 5610,
    views: 6100,
    comments: 124,
    buyIntent: 620,
    growth: 13,
    tag: "وسایل کار",
    gradient: "from-violet-100 via-blue-50 to-indigo-100",
    Icon: Lightbulb,
  },
  {
    id: 8,
    kind: "idea",
    title: "دفتر برنامه‌ریزی عادت",
    creator: "سارا زمانی",
    description: "دفتر ساده برای ثبت عادت‌ها، هدف‌ها و پیشرفت روزانه.",
    likes: 4982,
    views: 4400,
    comments: 112,
    buyIntent: 530,
    growth: 29,
    tag: "سبک زندگی",
    gradient: "from-emerald-100 via-white to-violet-100",
    Icon: Star,
  },
  {
    id: 9,
    kind: "campaign",
    title: "گرمای مهربانی",
    creator: "جمع‌آوری لباس زمستانی",
    description: "دعوت به همراهی برای آماده‌سازی بسته‌های گرم زمستانی.",
    likes: 4320,
    views: 3500,
    comments: 98,
    buyIntent: 0,
    growth: 21,
    tag: "خیرخواهانه",
    gradient: "from-rose-100 via-amber-50 to-orange-100",
    Icon: Heart,
  },
  {
    id: 10,
    kind: "product",
    title: "بطری هوشمند آب",
    creator: "هیدرویار",
    description: "بطری یادآور نوشیدن آب با نشانگر ساده مصرف روزانه.",
    likes: 3890,
    views: 4100,
    comments: 92,
    buyIntent: 440,
    growth: 16,
    tag: "سلامت",
    gradient: "from-blue-100 via-cyan-50 to-violet-100",
    Icon: Droplets,
  },
];

const filters: Array<{ key: FilterKind; label: string; Icon: LucideIcon }> = [
  { key: "all", label: "همه", Icon: Trophy },
  { key: "product", label: "محصول", Icon: Package },
  { key: "idea", label: "ایده", Icon: Lightbulb },
  { key: "campaign", label: "کمپین", Icon: Megaphone },
];

function cn(...classes: Array<string | false | undefined | null>) {
  return classes.filter(Boolean).join(" ");
}

function formatNumber(value: number) {
  if (value >= 1000) {
    return `${nf.format(Number((value / 1000).toFixed(1)))}K`;
  }

  return nf.format(value);
}

export default function WeeklyDiscoveryPage() {
  const [activeFilter, setActiveFilter] = useState<FilterKind>("all");

  const rankedItems = useMemo(() => {
    return [...weeklyItems]
      .filter((item) => activeFilter === "all" || item.kind === activeFilter)
      .sort((a, b) => b.likes - a.likes);
  }, [activeFilter]);

  const allRanked = useMemo(() => {
    return [...weeklyItems].sort((a, b) => b.likes - a.likes);
  }, []);

  const topThree = rankedItems.slice(0, 3);
  const restItems = rankedItems.slice(3);

  const totalLikes = weeklyItems.reduce((sum, item) => sum + item.likes, 0);
  const totalProducts = weeklyItems.filter((item) => item.kind === "product").length;
  const totalIdeas = weeklyItems.filter((item) => item.kind === "idea").length;
  const totalCampaigns = weeklyItems.filter((item) => item.kind === "campaign").length;
  const mostBuyIntent = weeklyItems.reduce((max, item) =>
    item.buyIntent > max.buyIntent ? item : max
  );

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#fbfaff] px-4 py-6 text-slate-950 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-5">
        <section className="overflow-hidden rounded-[2rem] border border-violet-100 bg-white shadow-[0_24px_80px_rgba(88,28,135,0.08)]">
          <div className="grid gap-6 p-5 [direction:ltr] lg:grid-cols-[0.95fr_1.1fr] lg:p-8">
            <div className="relative flex items-center justify-center rounded-[1.7rem] bg-gradient-to-br from-violet-50 via-white to-amber-50 p-6">
              <div className="absolute left-10 top-10 h-3 w-3 rounded-full bg-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.9)]" />
              <div className="absolute bottom-14 right-10 h-4 w-4 rounded-full bg-violet-500 shadow-[0_0_34px_rgba(139,92,246,0.75)]" />
              <Sparkles className="absolute right-20 top-20 h-7 w-7 text-amber-400" />
              <Sparkles className="absolute bottom-20 left-20 h-5 w-5 text-violet-400" />
              <Image
                src="/images/weekly-box.png"
                alt="جعبه کشف هفتگی رواج"
                width={520}
                height={420}
                priority
                className="relative z-10 h-auto w-full max-w-[430px] object-contain drop-shadow-2xl"
              />
            </div>

            <div dir="rtl" className="flex flex-col justify-center">
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50 px-4 py-2 text-sm font-bold text-violet-700">
                  <CalendarDays className="h-4 w-4" />
                  هفته ۲۰
                </span>
                <span className="rounded-full border border-slate-100 bg-white px-4 py-2 text-sm font-semibold text-slate-500 shadow-sm">
                  ۲۶ اردیبهشت تا ۱ خرداد ۱۴۰۴
                </span>
              </div>

              <h1 className="text-4xl font-black leading-tight tracking-[-0.04em] text-slate-950 sm:text-5xl lg:text-6xl">
                جعبه کشف{" "}
                <span className="bg-gradient-to-l from-violet-700 to-fuchsia-500 bg-clip-text text-transparent">
                  هفتگی
                </span>
              </h1>

              <p className="mt-5 max-w-2xl text-lg font-medium leading-9 text-slate-600">
                محصول‌ها، ایده‌ها و کمپین‌هایی که این هفته بیشترین لایک را گرفته‌اند،
                اینجا در یک میدان مشترک با هم رقابت می‌کنند.
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                <button className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-purple-600 px-6 py-3 text-sm font-black text-white shadow-[0_18px_35px_rgba(109,40,217,0.22)] transition hover:-translate-y-0.5">
                  <Rocket className="h-5 w-5" />
                  جعبه هفته رو رواج بده
                </button>
                <button className="inline-flex items-center gap-2 rounded-2xl border border-amber-300 bg-white px-6 py-3 text-sm font-black text-amber-700 transition hover:bg-amber-50">
                  <CreditCard className="h-5 w-5" />
                  ساخت کارت اشتراک
                </button>
              </div>

              <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatPill Icon={Heart} label="لایک کل هفته" value={formatNumber(totalLikes)} />
                <StatPill Icon={Package} label="محصول در رقابت" value={nf.format(totalProducts)} />
                <StatPill Icon={Lightbulb} label="ایده در رقابت" value={nf.format(totalIdeas)} />
                <StatPill Icon={Megaphone} label="کمپین در رقابت" value={nf.format(totalCampaigns)} />
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[2rem] border border-slate-100 bg-white p-4 shadow-[0_18px_60px_rgba(88,28,135,0.06)] sm:p-5">
          <div className="mb-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div>
              <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-1 text-xs font-black text-violet-700">
                <BarChart3 className="h-4 w-4" />
                رتبه‌بندی مستقیم با لایک
              </div>
              <h2 className="text-2xl font-black tracking-[-0.03em] text-slate-950">
                جدول رقابت هفتگی
              </h2>
              <p className="mt-2 text-sm font-medium text-slate-500">
                محصول، ایده و کمپین در یک میدان مشترک دیده می‌شوند؛ فقط محبوب‌ترین‌ها بالا می‌آیند.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {filters.map((filter) => {
                const isActive = activeFilter === filter.key;
                const FilterIcon = filter.Icon;

                return (
                  <button
                    key={filter.key}
                    onClick={() => setActiveFilter(filter.key)}
                    className={cn(
                      "inline-flex items-center gap-2 rounded-2xl border px-4 py-2 text-sm font-black transition",
                      isActive
                        ? "border-violet-600 bg-violet-600 text-white shadow-lg shadow-violet-200"
                        : "border-slate-100 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50"
                    )}
                  >
                    <FilterIcon className="h-4 w-4" />
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            {topThree.map((item, index) => (
              <PodiumCard
                key={item.id}
                item={item}
                rank={index + 1}
                featured={index === 0}
              />
            ))}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {restItems.map((item, index) => (
              <CompactRankCard key={item.id} item={item} rank={index + 4} />
            ))}
          </div>
        </section>

        <section className="grid gap-5 lg:grid-cols-[1fr_1fr_1fr]">
          <HighlightCard
            title="محصول با بیشترین «می‌خرم»"
            Icon={ShoppingCart}
            item={mostBuyIntent}
            footer={`${nf.format(mostBuyIntent.buyIntent)} نفر گفتن می‌خرمش`}
          />

          <CampaignProgressCard item={allRanked.find((item) => item.kind === "campaign")!} />

          <HotConversationCard />
        </section>

        <section className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <div className="rounded-[2rem] border border-violet-100 bg-white p-6 shadow-[0_18px_60px_rgba(88,28,135,0.06)]">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-2xl font-black tracking-[-0.03em]">کارت اشتراک هفتگی</h3>
                <p className="mt-2 text-sm font-medium leading-7 text-slate-500">
                  نتیجه این هفته را به یک کارت آماده برای اشتراک تبدیل کن.
                </p>
              </div>
              <span className="rounded-2xl bg-violet-50 p-3 text-violet-700">
                <WandSparkles className="h-7 w-7" />
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              <button className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-purple-600 px-5 py-3 text-sm font-black text-white shadow-lg shadow-violet-200">
                <Share2 className="h-5 w-5" />
                ساخت کارت هفته
              </button>
              <button className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-black text-violet-700">
                <Download className="h-5 w-5" />
                ذخیره تصویر
              </button>
            </div>
          </div>

          <SharePreview rankedItems={allRanked.slice(0, 3)} />
        </section>
      </div>
    </main>
  );
}

function StatPill({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white/85 px-4 py-3 shadow-sm">
      <Icon className="h-5 w-5 text-violet-600" />
      <div className="mt-2 text-lg font-black text-slate-950">{value}</div>
      <div className="mt-1 text-xs font-bold text-slate-400">{label}</div>
    </div>
  );
}

function PodiumCard({
  item,
  rank,
  featured,
}: {
  item: WeeklyItem;
  rank: number;
  featured?: boolean;
}) {
  const meta = kindMeta[item.kind];
  const MetaIcon = meta.Icon;
  const ItemIcon = item.Icon;

  return (
    <article
      className={cn(
        "relative overflow-hidden rounded-[1.7rem] border bg-white p-5 transition hover:-translate-y-1 hover:shadow-2xl",
        featured
          ? "border-amber-300 shadow-[0_18px_60px_rgba(245,158,11,0.18)] lg:-translate-y-3"
          : "border-slate-100 shadow-[0_12px_40px_rgba(88,28,135,0.06)]"
      )}
    >
      <div
        className={cn(
          "absolute right-5 top-5 flex h-11 w-11 items-center justify-center rounded-full text-lg font-black shadow-lg",
          rank === 1 && "bg-gradient-to-br from-amber-200 to-amber-500 text-white",
          rank === 2 && "bg-gradient-to-br from-slate-100 to-slate-300 text-slate-700",
          rank === 3 && "bg-gradient-to-br from-orange-200 to-orange-500 text-white"
        )}
      >
        {nf.format(rank)}
      </div>

      <div className="flex justify-end">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-black", meta.badge)}>
          <MetaIcon className="h-3.5 w-3.5" />
          {meta.label}
        </span>
      </div>

      <div
        className={cn(
          "mx-auto mt-6 flex h-36 w-36 items-center justify-center rounded-[2rem] bg-gradient-to-br shadow-inner",
          item.gradient
        )}
      >
        <ItemIcon className={cn("h-16 w-16", meta.text)} strokeWidth={1.8} />
      </div>

      <div className="mt-5 text-center">
        <h3 className="text-xl font-black tracking-[-0.03em] text-slate-950">{item.title}</h3>
        <p className="mt-1 text-sm font-bold text-slate-400">{item.creator}</p>
        <p className="mx-auto mt-3 max-w-xs text-sm font-medium leading-7 text-slate-500">
          {item.description}
        </p>
      </div>

      <div className="mt-5 flex items-center justify-center gap-2 text-2xl font-black text-rose-500">
        <Heart className="h-6 w-6 fill-current" />
        <span>{nf.format(item.likes)}</span>
      </div>

      <div className="mt-5 grid grid-cols-4 gap-2 rounded-2xl bg-slate-50 p-3 text-center">
        <MiniMetric label="دیدن" value={formatNumber(item.views)} Icon={Eye} />
        <MiniMetric label="گفت‌وگو" value={nf.format(item.comments)} Icon={MessageCircle} />
        <MiniMetric label="می‌خرم" value={nf.format(item.buyIntent)} Icon={ShoppingCart} />
        <MiniMetric label="رشد" value={`+${nf.format(item.growth)}٪`} Icon={TrendingUp} positive />
      </div>
    </article>
  );
}

function CompactRankCard({ item, rank }: { item: WeeklyItem; rank: number }) {
  const meta = kindMeta[item.kind];
  const MetaIcon = meta.Icon;
  const ItemIcon = item.Icon;

  return (
    <article className="rounded-[1.4rem] border border-slate-100 bg-white p-4 shadow-[0_10px_30px_rgba(88,28,135,0.05)] transition hover:-translate-y-1 hover:shadow-xl">
      <div className="mb-3 flex items-center justify-between">
        <span className="text-lg font-black text-slate-500">{nf.format(rank)}</span>
        <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-black", meta.badge)}>
          <MetaIcon className="h-3.5 w-3.5" />
          {meta.label}
        </span>
      </div>

      <div className={cn("flex h-24 items-center justify-center rounded-2xl bg-gradient-to-br", item.gradient)}>
        <ItemIcon className={cn("h-11 w-11", meta.text)} strokeWidth={1.9} />
      </div>

      <h3 className="mt-4 line-clamp-1 text-base font-black text-slate-950">{item.title}</h3>
      <p className="mt-1 text-xs font-bold text-slate-400">{item.creator}</p>

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2">
        <span className="inline-flex items-center gap-1 text-sm font-black text-rose-500">
          <Heart className="h-4 w-4 fill-current" />
          {nf.format(item.likes)}
        </span>
        <span className="inline-flex items-center gap-1 text-xs font-black text-emerald-600">
          <TrendingUp className="h-3.5 w-3.5" />
          +{nf.format(item.growth)}٪
        </span>
      </div>
    </article>
  );
}

function MiniMetric({
  Icon,
  label,
  value,
  positive,
}: {
  Icon: LucideIcon;
  label: string;
  value: string;
  positive?: boolean;
}) {
  return (
    <div>
      <div className={cn("flex items-center justify-center gap-1 text-sm font-black", positive ? "text-emerald-600" : "text-slate-700")}>
        <Icon className="h-3.5 w-3.5" />
        {value}
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-400">{label}</div>
    </div>
  );
}

function HighlightCard({
  title,
  Icon,
  item,
  footer,
}: {
  title: string;
  Icon: LucideIcon;
  item: WeeklyItem;
  footer: string;
}) {
  const meta = kindMeta[item.kind];
  const MetaIcon = meta.Icon;
  const ItemIcon = item.Icon;

  return (
    <article className="overflow-hidden rounded-[2rem] border border-violet-100 bg-white shadow-[0_18px_60px_rgba(88,28,135,0.06)]">
      <div className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-black text-violet-700">{title}</h3>
          <span className="rounded-2xl bg-violet-50 p-3 text-violet-700">
            <Icon className="h-6 w-6" />
          </span>
        </div>

        <div className="flex items-center gap-4">
          <div className={cn("flex h-24 w-24 shrink-0 items-center justify-center rounded-[1.5rem] bg-gradient-to-br", item.gradient)}>
            <ItemIcon className={cn("h-11 w-11", meta.text)} strokeWidth={1.9} />
          </div>

          <div>
            <span className={cn("inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-black", meta.badge)}>
              <MetaIcon className="h-3.5 w-3.5" />
              {meta.label}
            </span>
            <h4 className="mt-3 text-lg font-black">{item.title}</h4>
            <p className="mt-1 text-sm font-bold text-slate-400">{item.creator}</p>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-violet-50 px-4 py-3 text-center text-lg font-black text-violet-700">
          {footer}
        </div>
      </div>
    </article>
  );
}

function CampaignProgressCard({ item }: { item: WeeklyItem }) {
  const ItemIcon = item.Icon;

  return (
    <article className="rounded-[2rem] border border-amber-100 bg-white p-5 shadow-[0_18px_60px_rgba(88,28,135,0.06)]">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-black text-slate-950">کمپین منتخب هفته</h3>
        <span className="rounded-2xl bg-amber-50 p-3 text-amber-600">
          <Star className="h-6 w-6 fill-current" />
        </span>
      </div>

      <div className="flex items-center gap-4">
        <div className={cn("flex h-24 w-24 shrink-0 items-center justify-center rounded-[1.5rem] bg-gradient-to-br", item.gradient)}>
          <ItemIcon className="h-11 w-11 text-amber-700" strokeWidth={1.9} />
        </div>

        <div>
          <h4 className="text-lg font-black">{item.title}</h4>
          <p className="mt-1 text-sm font-bold text-slate-400">{item.creator}</p>
          <div className="mt-3 inline-flex items-center gap-1 text-sm font-black text-rose-500">
            <Heart className="h-4 w-4 fill-current" />
            {nf.format(item.likes)} لایک
          </div>
        </div>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs font-black text-slate-500">
          <span>پیشرفت محبوبیت</span>
          <span>۷۸٪ تا هدف ۲۰,۰۰۰ لایک</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full w-[78%] rounded-full bg-gradient-to-l from-emerald-500 to-violet-600" />
        </div>
      </div>
    </article>
  );
}

function HotConversationCard() {
  return (
    <article className="rounded-[2rem] border border-slate-100 bg-white p-5 shadow-[0_18px_60px_rgba(88,28,135,0.06)]">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-lg font-black text-slate-950">گفت‌وگوی داغ</h3>
        <span className="rounded-2xl bg-violet-50 p-3 text-violet-700">
          <MessageCircle className="h-6 w-6" />
        </span>
      </div>

      <div className="space-y-3">
        {[
          ["سارا محمدی", "به نظرم گلدون خودآبی می‌تونه برای آپارتمان‌ها خیلی کاربردی باشه."],
          ["علی رضایی", "ایرباد صدا اگر قیمت مناسب داشته باشه، قطعاً می‌خرمش."],
          ["نگار حسینی", "کمپین نهال امید ایده قشنگیه، مخصوصاً برای مدرسه‌ها."],
        ].map(([name, text]) => (
          <div key={name} className="rounded-2xl bg-slate-50 p-3">
            <div className="text-xs font-black text-violet-700">{name}</div>
            <p className="mt-1 text-sm font-medium leading-6 text-slate-600">{text}</p>
          </div>
        ))}
      </div>

      <button className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-violet-50 py-3 text-sm font-black text-violet-700">
        <Search className="h-4 w-4" />
        مشاهده همه گفت‌وگوها
      </button>
    </article>
  );
}

function SharePreview({ rankedItems }: { rankedItems: WeeklyItem[] }) {
  const totalLikes = weeklyItems.reduce((sum, item) => sum + item.likes, 0);

  return (
    <article className="relative overflow-hidden rounded-[2rem] border-4 border-violet-200 bg-white p-5 shadow-[0_18px_70px_rgba(109,40,217,0.16)]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(245,158,11,0.18),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(124,58,237,0.16),transparent_32%)]" />

      <div className="relative z-10 grid gap-5 md:grid-cols-[1fr_150px]">
        <div>
          <div className="text-center">
            <div className="text-xl font-black text-violet-700">رواج</div>
            <h3 className="mt-1 text-2xl font-black tracking-[-0.03em]">
              کشف‌های این هفته رواج
            </h3>
            <p className="mt-1 text-sm font-bold text-slate-400">هفته ۲۰</p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            {rankedItems.map((item, index) => {
              const ItemIcon = item.Icon;
              const meta = kindMeta[item.kind];

              return (
                <div key={item.id} className="text-center">
                  <div className="mx-auto mb-2 flex h-20 w-20 items-center justify-center rounded-3xl bg-white shadow-lg">
                    <ItemIcon className={cn("h-9 w-9", meta.text)} strokeWidth={1.9} />
                  </div>
                  <div className="mx-auto mb-2 flex h-7 w-7 items-center justify-center rounded-full bg-amber-400 text-sm font-black text-white">
                    {nf.format(index + 1)}
                  </div>
                  <div className="line-clamp-1 text-sm font-black">{item.title}</div>
                  <div className="mt-1 inline-flex items-center justify-center gap-1 text-xs font-black text-rose-500">
                    <Heart className="h-3.5 w-3.5 fill-current" />
                    {nf.format(item.likes)} لایک
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-[1.5rem] bg-white/85 p-4 shadow-inner">
          <div className="space-y-4 text-sm font-black text-slate-700">
            <ShareStat Icon={Package} label="محصول" value={nf.format(4)} />
            <ShareStat Icon={Lightbulb} label="ایده" value={nf.format(3)} />
            <ShareStat Icon={Megaphone} label="کمپین" value={nf.format(3)} />
            <div className="flex items-center justify-between border-t border-slate-100 pt-4 text-rose-500">
              <span className="inline-flex items-center gap-1.5">
                <Heart className="h-4 w-4 fill-current" />
                لایک کل
              </span>
              <span>{formatNumber(totalLikes)}</span>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function ShareStat({ Icon, label, value }: { Icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="inline-flex items-center gap-1.5">
        <Icon className="h-4 w-4 text-violet-600" />
        {label}
      </span>
      <span>{value}</span>
    </div>
  );
}
