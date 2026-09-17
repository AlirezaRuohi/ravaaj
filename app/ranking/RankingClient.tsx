"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Clock3,
  Crown,
  Flame,
  Heart,
  Medal,
  MessageCircle,
  Rocket,
  Search,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Trophy,
  Users,
  type LucideIcon,
} from "lucide-react";
import { ResilientImage } from "@/components/media/ResilientImage";

export type RankingProduct = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  kind: string;
  status: string;
  category: string;
  cover: string;
  icon: string;
  supportCount: number;
  discussionCount: number;
  followerCount: number;
  voteCount: number;
  rank: number;
  growthRank: number;
  growthScore: number;
  growthPercent: number;
  releasedAt: string;
  tags: string[];
};

type RankingMode = "overall" | "growth" | "support";
type KindFilter = "all" | "website" | "app" | "digital" | "physical";

type RankingClientProps = {
  initialProducts: RankingProduct[];
  totalProducts: number;
  loadError?: string;
  leaderboardLimit: number;
};

const kindFilters: Array<{ value: KindFilter; label: string }> = [
  { value: "all", label: "همه محصولات" },
  { value: "website", label: "وب‌سایت" },
  { value: "app", label: "اپلیکیشن" },
  { value: "digital", label: "ابزار دیجیتال" },
  { value: "physical", label: "محصول فیزیکی" },
];

const rankingModes: Array<{
  value: RankingMode;
  label: string;
  shortLabel: string;
  description: string;
  icon: LucideIcon;
}> = [
  {
    value: "overall",
    label: "رتبه کلی",
    shortLabel: "برترین‌ها",
    description: "ترکیب رأی، حمایت، گفت‌وگو، دنبال‌کردن و واکنش کاربران",
    icon: Trophy,
  },
  {
    value: "growth",
    label: "در حال رشد",
    shortLabel: "رو به رشد",
    description: "محصول‌هایی که در تعامل‌های اخیر شتاب بیشتری گرفته‌اند",
    icon: TrendingUp,
  },
  {
    value: "support",
    label: "بیشترین حمایت",
    shortLabel: "حمایت‌شده‌ها",
    description: "مرتب‌شده بر اساس تعداد حمایت ثبت‌شده در رواج",
    icon: Heart,
  },
];

function faNumber(value: number) {
  return new Intl.NumberFormat("fa-IR").format(Math.max(0, Number.isFinite(value) ? value : 0));
}

function compactNumber(value: number) {
  return new Intl.NumberFormat("fa-IR", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Math.max(0, Number.isFinite(value) ? value : 0));
}

function kindGroup(kind: string): Exclude<KindFilter, "all"> {
  const normalized = (kind || "").toLowerCase();
  if (["mobile", "app", "application"].includes(normalized)) return "app";
  if (["tool", "digital"].includes(normalized)) return "digital";
  if (["physical", "hardware"].includes(normalized)) return "physical";
  return "website";
}

function kindLabel(kind: string) {
  const group = kindGroup(kind);
  if (group === "app") return "اپلیکیشن";
  if (group === "digital") return "ابزار دیجیتال";
  if (group === "physical") return "محصول فیزیکی";
  return "وب‌سایت";
}

function statusLabel(status: string) {
  const normalized = (status || "").toLowerCase();
  if (normalized.includes("build") || normalized.includes("ساخت")) return "در حال ساخت";
  if (normalized.includes("beta") || normalized.includes("بتا")) return "بتا";
  if (normalized.includes("sale") || normalized.includes("فروش")) return "آماده فروش";
  if (normalized.includes("ready") || normalized.includes("استفاده")) return "آماده استفاده";
  return "فعال";
}

function releasedLabel(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
  }).format(date);
}

function initials(name: string) {
  return name.trim().slice(0, 2) || "ر";
}

function metricLabel(mode: RankingMode, product: RankingProduct) {
  if (mode === "growth") {
    return {
      title: "رشد",
      value: `${faNumber(Math.round(product.growthPercent))}٪`,
      hint: product.growthRank > 0 ? `رتبه رشد ${faNumber(product.growthRank)}` : "مومنتوم تازه",
    };
  }
  if (mode === "support") {
    return {
      title: "حمایت",
      value: compactNumber(product.supportCount),
      hint: `${faNumber(product.voteCount)} رأی`,
    };
  }
  return {
    title: "رتبه",
    value: product.rank > 0 ? `#${faNumber(product.rank)}` : "—",
    hint: `${faNumber(product.supportCount)} حمایت`,
  };
}

function sortProducts(products: RankingProduct[], mode: RankingMode) {
  const copy = [...products];
  if (mode === "growth") {
    return copy.sort(
      (a, b) =>
        (a.growthRank || Number.MAX_SAFE_INTEGER) - (b.growthRank || Number.MAX_SAFE_INTEGER) ||
        b.growthScore - a.growthScore ||
        a.rank - b.rank,
    );
  }
  if (mode === "support") {
    return copy.sort(
      (a, b) =>
        b.supportCount - a.supportCount ||
        b.voteCount - a.voteCount ||
        a.rank - b.rank,
    );
  }
  return copy.sort(
    (a, b) =>
      (a.rank || Number.MAX_SAFE_INTEGER) - (b.rank || Number.MAX_SAFE_INTEGER),
  );
}

export default function RankingClient({
  initialProducts,
  totalProducts,
  loadError = "",
  leaderboardLimit,
}: RankingClientProps) {
  const [mode, setMode] = useState<RankingMode>("overall");
  const [kind, setKind] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");

  const sortedProducts = useMemo(
    () => sortProducts(initialProducts, mode),
    [initialProducts, mode],
  );

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase("fa-IR");
    return sortedProducts.filter((product) => {
      if (kind !== "all" && kindGroup(product.kind) !== kind) return false;
      if (!normalizedQuery) return true;
      return [
        product.name,
        product.tagline,
        product.description,
        product.category,
        ...product.tags,
      ]
        .join(" ")
        .toLocaleLowerCase("fa-IR")
        .includes(normalizedQuery);
    });
  }, [kind, query, sortedProducts]);

  const currentMode = rankingModes.find((item) => item.value === mode) || rankingModes[0];
  const podium = visibleProducts.slice(0, 3);
  const rest = visibleProducts.slice(3);
  const overallLeader = sortProducts(initialProducts, "overall")[0];

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#FBFAFF] text-[#111827]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[760px] bg-[radial-gradient(circle_at_10%_10%,rgba(139,92,246,0.22)_0%,rgba(255,255,255,0)_34%),radial-gradient(circle_at_88%_12%,rgba(251,191,36,0.16)_0%,rgba(255,255,255,0)_30%),linear-gradient(180deg,#F7F2FF_0%,#FCFBFF_62%,rgba(251,250,255,0)_100%)]"
      />

      <section className="relative mx-auto w-full max-w-[1500px] px-4 pb-8 pt-12 sm:px-6 sm:pt-16 lg:px-8 lg:pt-20 xl:px-10">
        <div className="grid items-center gap-10 lg:grid-cols-[1.03fr_0.97fr] lg:gap-14">
          <div className="order-2 lg:order-1">
            <LeaderboardPreview products={sortProducts(initialProducts, "overall").slice(0, 3)} />
          </div>

          <div className="order-1 text-center lg:order-2 lg:text-right">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full border border-violet-200/80 bg-white/80 px-4 py-2 text-[13px] font-black text-[#6426f3] shadow-[0_12px_35px_rgba(100,38,243,0.08)] backdrop-blur-xl lg:mx-0">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              رتبه‌بندی زنده رواج
            </div>

            <h1 className="mx-auto mt-6 max-w-[720px] text-[36px] font-black leading-[1.55] tracking-[-0.045em] text-[#171421] sm:text-[46px] lg:mx-0 lg:text-[54px] xl:text-[60px]">
              محصول‌هایی که
              <span className="relative mx-2 inline-block text-[#6426f3]">
                بیشتر رواج گرفته‌اند
                <span className="absolute inset-x-1 -bottom-1 h-2 -z-10 rounded-full bg-amber-300/55" />
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-[650px] text-[15px] font-medium leading-8 text-slate-600 sm:text-[17px] sm:leading-9 lg:mx-0">
              یک نمای شفاف از محصول‌هایی که جامعه رواج بیشتر به آن‌ها رأی داده، حمایت کرده و درباره‌شان گفت‌وگو کرده است؛ بدون امتیازهای ساختگی و با داده واقعی تعامل کاربران.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3 lg:justify-start">
              <Link
                href="/products"
                className="group inline-flex h-12 items-center justify-center gap-2 rounded-[14px] bg-[#6426f3] px-5 text-sm font-black text-white shadow-[0_14px_34px_rgba(100,38,243,0.24)] transition duration-300 hover:-translate-y-0.5 hover:bg-[#5520d3] hover:shadow-[0_18px_42px_rgba(100,38,243,0.30)]"
              >
                همه محصولات
                <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
              </Link>
              <Link
                href="/me?view=product-submit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-[14px] border border-violet-200 bg-white/80 px-5 text-sm font-black text-[#6426f3] shadow-[0_10px_28px_rgba(42,24,91,0.07)] transition duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/80"
              >
                <Rocket className="h-4 w-4" aria-hidden="true" />
                معرفی محصول
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-2 sm:max-w-[540px] sm:gap-3 lg:mr-0">
              <HeroStat value={faNumber(totalProducts)} label="محصول عمومی" />
              <HeroStat value="زنده" label="به‌روزرسانی رتبه" accent />
              <HeroStat value={overallLeader ? `#${faNumber(overallLeader.rank)}` : "—"} label="رتبه اول امروز" />
            </div>
          </div>
        </div>
      </section>

      <section className="relative mx-auto w-full max-w-[1500px] px-4 pb-20 sm:px-6 lg:px-8 xl:px-10">
        <div className="rounded-[28px] border border-violet-100/90 bg-white/82 p-3 shadow-[0_24px_80px_rgba(49,31,94,0.08)] backdrop-blur-xl sm:p-4">
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {rankingModes.map((item) => {
                const Icon = item.icon;
                const active = item.value === mode;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setMode(item.value)}
                    aria-pressed={active}
                    className={`inline-flex h-11 items-center gap-2 rounded-[13px] px-4 text-sm font-black transition duration-300 ${
                      active
                        ? "bg-[#6426f3] text-white shadow-[0_12px_28px_rgba(100,38,243,0.24)]"
                        : "bg-[#F7F4FC] text-slate-600 hover:bg-violet-50 hover:text-[#6426f3]"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full xl:max-w-[360px]">
              <Search className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                type="search"
                placeholder="جست‌وجو در رتبه‌بندی..."
                className="h-11 w-full rounded-[13px] border border-slate-200 bg-white pr-11 pl-4 text-sm font-semibold text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100/70"
              />
            </div>
          </div>

          <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {kindFilters.map((item) => {
              const active = item.value === kind;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => setKind(item.value)}
                  aria-pressed={active}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-black transition duration-300 ${
                    active
                      ? "border-violet-200 bg-violet-50 text-[#6426f3]"
                      : "border-slate-200 bg-white text-slate-500 hover:border-violet-200 hover:text-[#6426f3]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#6426f3]">
              <currentMode.icon className="h-5 w-5" aria-hidden="true" />
              <span className="text-sm font-black">{currentMode.shortLabel}</span>
            </div>
            <h2 className="mt-2 text-[26px] font-black tracking-[-0.035em] text-[#171421] sm:text-[32px]">
              سکوی سه محصول برتر
            </h2>
            <p className="mt-2 max-w-[760px] text-sm font-medium leading-7 text-slate-500">
              {currentMode.description}
            </p>
          </div>
          <div className="inline-flex items-center gap-2 self-start rounded-full bg-emerald-50 px-3 py-2 text-xs font-black text-emerald-700 ring-1 ring-emerald-100 sm:self-auto">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            داده واقعی رواج
          </div>
        </div>

        {loadError ? (
          <div className="mt-7 rounded-[24px] border border-rose-100 bg-rose-50/70 px-6 py-10 text-center text-sm font-bold text-rose-700">
            {loadError}
          </div>
        ) : visibleProducts.length === 0 ? (
          <EmptyState hasQuery={Boolean(query.trim()) || kind !== "all"} />
        ) : (
          <>
            <div className="mt-8 grid gap-5 md:grid-cols-3 md:items-end">
              {podium.map((product, index) => (
                <PodiumCard
                  key={product.slug}
                  product={product}
                  position={index + 1}
                  mode={mode}
                />
              ))}
            </div>

            {rest.length > 0 && (
              <div className="mt-12">
                <div className="mb-5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="text-[24px] font-black tracking-[-0.03em] text-[#171421] sm:text-[28px]">
                      ادامه رتبه‌بندی
                    </h2>
                    <p className="mt-1 text-sm font-medium text-slate-500">
                      {totalProducts > leaderboardLimit
                        ? `${faNumber(leaderboardLimit)} محصول برتر از ${faNumber(totalProducts)} محصول عمومی رواج`
                        : `${faNumber(visibleProducts.length)} محصول در این فیلتر`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                    <Clock3 className="h-4 w-4" aria-hidden="true" />
                    رتبه‌ها با تغییر تعامل کاربران جابه‌جا می‌شوند
                  </div>
                </div>

                <div className="space-y-3">
                  {rest.map((product, index) => (
                    <RankingRow
                      key={product.slug}
                      product={product}
                      position={index + 4}
                      mode={mode}
                    />
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <section className="mt-14 overflow-hidden rounded-[28px] border border-violet-100 bg-[linear-gradient(135deg,#ffffff_0%,#faf7ff_52%,#fffaf0_100%)] p-6 shadow-[0_24px_70px_rgba(73,47,126,0.07)] sm:p-8 lg:p-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_0.72fr] lg:items-center">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full bg-violet-100/70 px-3 py-1.5 text-xs font-black text-[#6426f3]">
                <BarChart3 className="h-4 w-4" aria-hidden="true" />
                رتبه‌بندی چطور کار می‌کند؟
              </div>
              <h2 className="mt-4 text-[25px] font-black tracking-[-0.03em] text-[#171421] sm:text-[30px]">
                رتبه فقط یک عدد خام نیست
              </h2>
              <p className="mt-3 max-w-[800px] text-sm font-medium leading-8 text-slate-600 sm:text-base">
                رتبه کلی از سیگنال‌های واقعی جامعه رواج ساخته می‌شود: رأی، حمایت، گفت‌وگو، دنبال‌کردن و واکنش. حالت «در حال رشد» هم به تعامل‌های تازه، شتاب حرکت و تازگی محصول وزن بیشتری می‌دهد تا محصول‌های رو به رشد زیر سایه نام‌های قدیمی نمانند.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <SignalCard icon={Trophy} title="رأی و حمایت" text="سیگنال‌های اصلی محبوبیت" />
              <SignalCard icon={MessageCircle} title="گفت‌وگو" text="تعامل واقعی پیرامون محصول" />
              <SignalCard icon={Users} title="دنبال‌کردن" text="علاقه پایدار کاربران" />
              <SignalCard icon={Flame} title="مومنتوم" text="رشد و شتاب روزهای اخیر" />
            </div>
          </div>
        </section>
      </section>
    </div>
  );
}

function HeroStat({ value, label, accent = false }: { value: string; label: string; accent?: boolean }) {
  return (
    <div className="rounded-[16px] border border-white/80 bg-white/75 px-3 py-3 text-center shadow-[0_12px_32px_rgba(49,31,94,0.06)] backdrop-blur-xl">
      <div className={`text-lg font-black ${accent ? "text-emerald-600" : "text-[#6426f3]"}`}>{value}</div>
      <div className="mt-1 text-[10px] font-bold text-slate-500 sm:text-xs">{label}</div>
    </div>
  );
}

function LeaderboardPreview({ products }: { products: RankingProduct[] }) {
  return (
    <div className="relative mx-auto max-w-[620px] lg:mx-0">
      <div aria-hidden="true" className="absolute -inset-8 rounded-[44px] bg-violet-300/20 blur-3xl" />
      <div className="relative overflow-hidden rounded-[30px] border border-white/90 bg-white/86 p-4 shadow-[0_30px_90px_rgba(74,45,145,0.16)] backdrop-blur-2xl sm:p-5">
        <div className="flex items-center justify-between border-b border-violet-100 pb-4">
          <div>
            <div className="text-sm font-black text-[#171421]">جدول برترین‌های رواج</div>
            <div className="mt-1 text-xs font-semibold text-slate-400">بر اساس تعامل واقعی جامعه</div>
          </div>
          <div className="grid h-11 w-11 place-items-center rounded-[14px] bg-[linear-gradient(135deg,#7c3aed,#5b21b6)] text-white shadow-[0_12px_30px_rgba(100,38,243,0.26)]">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="mt-3 space-y-2.5">
          {products.length ? (
            products.map((product, index) => (
              <div
                key={product.slug}
                className={`flex items-center gap-3 rounded-[18px] border px-3 py-3 ${
                  index === 0
                    ? "border-amber-200 bg-amber-50/65"
                    : "border-slate-100 bg-white"
                }`}
              >
                <div className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl text-sm font-black ${
                  index === 0
                    ? "bg-amber-400 text-white"
                    : index === 1
                      ? "bg-slate-200 text-slate-700"
                      : "bg-orange-100 text-orange-700"
                }`}>
                  {faNumber(index + 1)}
                </div>
                <ProductAvatar product={product} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-black text-[#171421]">{product.name}</div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-slate-400">{product.tagline || product.category}</div>
                </div>
                <div className="shrink-0 text-left">
                  <div className="text-sm font-black text-[#6426f3]">{faNumber(product.supportCount)}</div>
                  <div className="text-[10px] font-bold text-slate-400">حمایت</div>
                </div>
              </div>
            ))
          ) : (
            <div className="rounded-[18px] bg-violet-50/70 px-4 py-10 text-center text-sm font-bold text-violet-700">
              هنوز داده‌ای برای رتبه‌بندی منتشر نشده است.
            </div>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <div className="h-12 rounded-[14px] bg-slate-100" />
          <div className="h-16 -translate-y-1 rounded-[14px] bg-[linear-gradient(180deg,#F7CF65,#E9A92F)] shadow-[0_12px_28px_rgba(234,179,51,0.22)]" />
          <div className="h-10 translate-y-2 rounded-[14px] bg-orange-100" />
        </div>
      </div>
    </div>
  );
}

function PodiumCard({
  product,
  position,
  mode,
}: {
  product: RankingProduct;
  position: number;
  mode: RankingMode;
}) {
  const metric = metricLabel(mode, product);
  const orderClass = position === 1 ? "md:order-2 md:-translate-y-5" : position === 2 ? "md:order-1" : "md:order-3";
  const frameClass = position === 1
    ? "border-amber-200 shadow-[0_28px_75px_rgba(175,119,16,0.14)]"
    : "border-violet-100 shadow-[0_22px_62px_rgba(62,42,113,0.08)]";

  return (
    <article className={`${orderClass} group relative overflow-hidden rounded-[26px] border bg-white ${frameClass} transition duration-500 hover:-translate-y-2 hover:shadow-[0_30px_80px_rgba(74,45,145,0.15)]`}>
      {position === 1 && <div className="absolute inset-x-0 top-0 z-20 h-1 bg-[linear-gradient(90deg,#F5C451,#F0A92A,#7C3AED)]" />}
      <div className="relative h-[190px] overflow-hidden bg-[linear-gradient(135deg,#EEE7FF,#FAF7FF_52%,#FFF8E9)] sm:h-[210px]">
        {product.cover ? (
          <ResilientImage
            src={product.cover}
            alt={`تصویر ${product.name}`}
            className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.045]"
            fallback={<FallbackArtwork name={product.name} />}
          />
        ) : (
          <FallbackArtwork name={product.name} />
        )}
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0)_40%,rgba(22,16,38,0.16)_100%)]" />
        <div className={`absolute right-4 top-4 inline-flex h-10 min-w-10 items-center justify-center gap-1 rounded-[13px] px-3 text-sm font-black shadow-lg ${
          position === 1
            ? "bg-amber-400 text-white"
            : position === 2
              ? "bg-slate-700 text-white"
              : "bg-orange-500 text-white"
        }`}>
          {position === 1 ? <Crown className="h-4 w-4" aria-hidden="true" /> : <Medal className="h-4 w-4" aria-hidden="true" />}
          {faNumber(position)}
        </div>
        <div className="absolute -bottom-6 right-5">
          <ProductAvatar product={product} size="lg" />
        </div>
      </div>

      <div className="px-5 pb-5 pt-10 sm:px-6 sm:pb-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href={`/products/${encodeURIComponent(product.slug)}`} className="block truncate text-[20px] font-black tracking-[-0.025em] text-[#171421] transition hover:text-[#6426f3] sm:text-[22px]">
              {product.name}
            </Link>
            <p className="mt-1 line-clamp-2 text-sm font-semibold leading-6 text-slate-500">
              {product.tagline || product.description || product.category}
            </p>
          </div>
          <div className="shrink-0 rounded-[14px] bg-violet-50 px-3 py-2 text-left">
            <div className="text-[10px] font-black text-violet-400">{metric.title}</div>
            <div className="mt-0.5 text-lg font-black text-[#6426f3]">{metric.value}</div>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] font-black">
          <span className="rounded-full bg-violet-50 px-3 py-1.5 text-[#6426f3]">{kindLabel(product.kind)}</span>
          {product.category && <span className="rounded-full bg-slate-100 px-3 py-1.5 text-slate-600">{product.category}</span>}
          <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-emerald-700">{statusLabel(product.status)}</span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2 border-y border-slate-100 py-4">
          <MiniMetric icon={Heart} value={product.supportCount} label="حمایت" />
          <MiniMetric icon={Trophy} value={product.voteCount} label="رأی" />
          <MiniMetric icon={MessageCircle} value={product.discussionCount} label="گفت‌وگو" />
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="text-xs font-bold text-slate-400">{metric.hint}</div>
          <Link
            href={`/products/${encodeURIComponent(product.slug)}`}
            className="group/link inline-flex items-center gap-1.5 text-sm font-black text-[#6426f3]"
          >
            مشاهده محصول
            <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover/link:-translate-x-1" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function RankingRow({
  product,
  position,
  mode,
}: {
  product: RankingProduct;
  position: number;
  mode: RankingMode;
}) {
  const metric = metricLabel(mode, product);
  return (
    <article className="group relative grid gap-4 overflow-hidden rounded-[22px] border border-slate-100 bg-white px-4 py-4 shadow-[0_14px_38px_rgba(38,28,68,0.045)] transition duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_20px_50px_rgba(82,52,145,0.10)] sm:grid-cols-[58px_64px_minmax(0,1fr)_auto] sm:items-center sm:gap-4 sm:px-5">
      <div className="absolute inset-y-0 right-0 w-1 scale-y-0 bg-[#6426f3] transition-transform duration-300 group-hover:scale-y-100" />
      <div className="flex items-center justify-between sm:block">
        <div className="grid h-11 w-11 place-items-center rounded-[14px] bg-[#F6F2FC] text-sm font-black text-slate-600 transition group-hover:bg-violet-100 group-hover:text-[#6426f3]">
          {faNumber(position)}
        </div>
        <div className="sm:hidden rounded-full bg-violet-50 px-3 py-1.5 text-xs font-black text-[#6426f3]">
          {metric.value}
        </div>
      </div>

      <ProductAvatar product={product} size="md" />

      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Link href={`/products/${encodeURIComponent(product.slug)}`} className="truncate text-[16px] font-black text-[#171421] transition hover:text-[#6426f3] sm:text-[17px]">
            {product.name}
          </Link>
          <span className="rounded-full bg-violet-50 px-2.5 py-1 text-[10px] font-black text-[#6426f3]">{kindLabel(product.kind)}</span>
          {product.category && <span className="text-[11px] font-bold text-slate-400">{product.category}</span>}
        </div>
        <p className="mt-1.5 line-clamp-1 text-sm font-medium text-slate-500">
          {product.tagline || product.description}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-400">
          <span className="inline-flex items-center gap-1"><Heart className="h-3.5 w-3.5" /> {faNumber(product.supportCount)} حمایت</span>
          <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5" /> {faNumber(product.discussionCount)} گفت‌وگو</span>
          <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {faNumber(product.followerCount)} دنبال‌کننده</span>
          {releasedLabel(product.releasedAt) && <span>{releasedLabel(product.releasedAt)}</span>}
        </div>
      </div>

      <div className="hidden items-center gap-4 sm:flex">
        <div className="min-w-[86px] text-center">
          <div className="text-[10px] font-black text-slate-400">{metric.title}</div>
          <div className="mt-1 text-[18px] font-black text-[#6426f3]">{metric.value}</div>
          <div className="mt-0.5 text-[10px] font-bold text-slate-400">{metric.hint}</div>
        </div>
        <Link
          href={`/products/${encodeURIComponent(product.slug)}`}
          aria-label={`مشاهده ${product.name}`}
          className="grid h-10 w-10 place-items-center rounded-[13px] border border-violet-100 bg-white text-[#6426f3] transition duration-300 hover:border-violet-200 hover:bg-violet-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function ProductAvatar({ product, size }: { product: RankingProduct; size: "sm" | "md" | "lg" }) {
  const className = size === "sm"
    ? "h-10 w-10 rounded-xl"
    : size === "md"
      ? "h-14 w-14 rounded-[16px]"
      : "h-16 w-16 rounded-[18px]";
  const source = product.icon || product.cover;
  const fallback = (
    <div className={`${className} grid shrink-0 place-items-center bg-[linear-gradient(135deg,#7C3AED,#9F67FF)] text-sm font-black text-white shadow-[0_10px_24px_rgba(100,38,243,0.22)] ring-4 ring-white`}>
      {initials(product.name)}
    </div>
  );

  if (!source) return fallback;
  return (
    <ResilientImage
      src={source}
      alt={`لوگوی ${product.name}`}
      className={`${className} shrink-0 object-cover shadow-[0_10px_24px_rgba(38,26,74,0.12)] ring-4 ring-white`}
      fallback={fallback}
    />
  );
}

function FallbackArtwork({ name }: { name: string }) {
  return (
    <div className="grid h-full w-full place-items-center bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.7),transparent_24%),linear-gradient(135deg,#E9DFFF_0%,#C9B4FF_48%,#F7DE9A_100%)]">
      <div className="grid h-24 w-24 place-items-center rounded-[26px] bg-white/75 text-2xl font-black text-[#6426f3] shadow-[0_20px_45px_rgba(91,39,220,0.18)] backdrop-blur-md">
        {initials(name)}
      </div>
    </div>
  );
}

function MiniMetric({ icon: Icon, value, label }: { icon: LucideIcon; value: number; label: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex items-center justify-center gap-1 text-sm font-black text-slate-700">
        <Icon className="h-3.5 w-3.5 text-violet-500" aria-hidden="true" />
        {compactNumber(value)}
      </div>
      <div className="mt-1 text-[10px] font-bold text-slate-400">{label}</div>
    </div>
  );
}

function SignalCard({ icon: Icon, title, text }: { icon: LucideIcon; title: string; text: string }) {
  return (
    <div className="rounded-[18px] border border-white bg-white/80 p-4 shadow-[0_12px_34px_rgba(60,40,101,0.06)]">
      <div className="grid h-9 w-9 place-items-center rounded-xl bg-violet-100 text-[#6426f3]">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="mt-3 text-sm font-black text-[#171421]">{title}</div>
      <div className="mt-1 text-[11px] font-semibold leading-5 text-slate-400">{text}</div>
    </div>
  );
}

function EmptyState({ hasQuery }: { hasQuery: boolean }) {
  return (
    <div className="mt-8 rounded-[26px] border border-violet-100 bg-white px-6 py-14 text-center shadow-[0_18px_55px_rgba(52,35,93,0.06)]">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-[18px] bg-violet-100 text-[#6426f3]">
        <Search className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-lg font-black text-[#171421]">
        {hasQuery ? "محصولی با این فیلتر پیدا نشد" : "هنوز محصولی برای رتبه‌بندی نداریم"}
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm font-medium leading-7 text-slate-500">
        {hasQuery ? "عبارت جست‌وجو یا نوع محصول را تغییر بده." : "با انتشار محصول‌ها، رتبه‌بندی این بخش به‌صورت خودکار شکل می‌گیرد."}
      </p>
    </div>
  );
}
