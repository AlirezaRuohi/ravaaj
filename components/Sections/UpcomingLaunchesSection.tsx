"use client";

import Link from "next/link";
import LaunchReminderButton from "./LaunchReminderButton";
import { ResilientImage } from "@/components/media/ResilientImage";
// v16: mobile featured card spacing fixed; more breathing room between metrics and the reminder button.

import { useEffect, useMemo, useState, type ElementType } from "react";
import {
  ChevronLeft,
  Clock3,
  Hourglass,
  Rocket,
  UsersRound,
  Zap,
} from "lucide-react";

type Accent = "purple" | "green" | "blue";
type LaunchIcon = "miro" | "flow" | "profile" | "rhino";

type LaunchItem = {
  title: string;
  description: string;
  href: string;
  icon: LaunchIcon;
  iconSrc?: string;
  iconAlt?: string;
  accent: Accent;
  badge: string;
  badgeIcon: ElementType;
  waiters: string;
  hours: string;
  tags?: string[];
  featured?: boolean;
  launchKey?: string; // slugِ محصول برای گره‌خوردنِ «یادآوری/منتظران» به همان لانچ.
};

const SECTION_TITLE_ID = "upcoming-launches-title";
const SECTION_DESCRIPTION_ID = "upcoming-launches-description";

const launches: LaunchItem[] = [
  {
    title: "میرو",
    description: "ابزار مدیریت و برنامه‌ریزی تیمی",
    href: "/launches/miro",
    icon: "miro",
    iconSrc: "/launches/icons/miro-icon.webp",
    iconAlt: "آیکون پروژه میرو؛ ابزار مدیریت و برنامه‌ریزی تیمی",
    accent: "purple",
    badge: "لانچ بعدی",
    badgeIcon: Rocket,
    waiters: "۱۲۴",
    hours: "۲ ساعت",
    tags: ["ابزار", "بهره‌وری"],
    featured: true,
  },
  {
    title: "فلو",
    description: "نوتیفیکیشن هوشمند کاری",
    href: "/launches/flow",
    icon: "flow",
    iconSrc: "/launches/icons/flow-icon.webp",
    iconAlt: "آیکون پروژه فلو؛ نوتیفیکیشن هوشمند کاری",
    accent: "green",
    badge: "به‌زودی در رواج",
    badgeIcon: Clock3,
    waiters: "۸۵",
    hours: "۵ ساعت",
  },
  {
    title: "دی‌تال",
    description: "کارت دیجیتال و پروفایل آنلاین",
    href: "/launches/dtal",
    icon: "profile",
    iconSrc: "/launches/icons/dtal-icon.webp",
    iconAlt: "آیکون پروژه دی‌تال؛ کارت دیجیتال و پروفایل آنلاین",
    accent: "blue",
    badge: "در صف معرفی",
    badgeIcon: Hourglass,
    waiters: "۶۸",
    hours: "۸ ساعت",
  },
  {
    title: "راینو",
    description: "دستیار هوشمند برای یادداشت‌ها",
    href: "/launches/rhino",
    icon: "rhino",
    iconSrc: "/launches/icons/rhino-icon.webp",
    iconAlt: "آیکون پروژه راینو؛ دستیار هوشمند یادداشت‌ها",
    accent: "purple",
    badge: "لانچ امروز",
    badgeIcon: Zap,
    waiters: "۹۲",
    hours: "۱۲ ساعت",
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

// لانچِ واقعیِ زمان‌بندی‌شده (با تاریخِ رونمایی و تعداد منتظران) از /api/launches.
type ApiLaunch = { slug: string; name: string; tagline: string; description: string; category: string; cover: string; launchAt: string; waiters: number; previewOnly?: boolean };

const faNum = (n: number) => new Intl.NumberFormat("fa-IR").format(n);

// شمارشِ معکوسِ واقعی تا لحظهٔ رونمایی.
function countdownLabel(iso: string, now: number): string {
  const diffMs = new Date(iso).getTime() - now;
  if (diffMs <= 0) return "همین حالا";
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 1) return "کمتر از ۱ ساعت";
  if (hours < 24) return `${faNum(hours)} ساعت`;
  return `${faNum(Math.floor(hours / 24))} روز`;
}

// لانچِ واقعی را روی یک اسلاتِ نمایشی می‌نشانیم (استایل/آیکن حفظ می‌شود، محتوا و شمارش واقعی).
function launchToItem(slot: LaunchItem, real: ApiLaunch, index: number, now: number): LaunchItem {
  return {
    ...slot,
    title: real.name,
    description: real.tagline || real.description || "به‌زودی در رواج",
    tags: real.category ? [real.category] : [],
    // An approved prelaunch is intentionally not a public product detail yet.
    href: real.previewOnly ? "" : `/products/${encodeURIComponent(real.slug)}`,
    iconSrc: real.cover || slot.iconSrc,
    iconAlt: real.name,
    waiters: faNum(real.waiters),
    hours: countdownLabel(real.launchAt, now),
    featured: index === 0,
    launchKey: real.slug,
  };
}

export default function UpcomingLaunchesSection() {
  const [realLaunches, setRealLaunches] = useState<ApiLaunch[]>([]);
  const [nowTick, setNowTick] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    fetch("/api/launches")
      .then((r) => r.json())
      .then((d) => { if (active && Array.isArray(d.launches)) setRealLaunches(d.launches as ApiLaunch[]); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // شمارشِ معکوس هر دقیقه به‌روز می‌شود (فقط وقتی لانچِ واقعی داریم).
  useEffect(() => {
    if (realLaunches.length === 0) return;
    const t = window.setInterval(() => setNowTick(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, [realLaunches.length]);

  const displayLaunches = useMemo(() => {
    if (realLaunches.length > 0) {
      // اسلات‌های نمایشی را به ترتیب به لانچ‌های واقعی می‌دهیم؛ اگر بیشتر بودند، چرخه‌ای استفاده می‌شود.
      return realLaunches.map((l, i) => launchToItem(launches[i % launches.length], l, i, nowTick));
    }
    return [];
  }, [realLaunches, nowTick]);

  const featured = displayLaunches.find((item) => item.featured) ?? displayLaunches[0];
  const normalLaunches = displayLaunches.filter((item) => item !== featured);

  if (displayLaunches.length === 0) return null;

  return (
    <section
      id="upcoming-launches"
      dir="rtl"
      aria-labelledby={SECTION_TITLE_ID}
      aria-describedby={SECTION_DESCRIPTION_ID}
      itemScope
      itemType="https://schema.org/WebPageElement"
      className="w-full overflow-visible bg-transparent px-4 py-9 sm:px-5 md:px-6 lg:px-8 xl:py-11"
    >
      <meta itemProp="name" content="لانچ‌های بعدی در رواج" />
      <meta
        itemProp="description"
        content="معرفی پروژه‌ها و محصولاتی که به‌زودی در رواج لانچ می‌شوند و منتظر رأی، همراهی و بازخورد کاربران هستند."
      />

      <style jsx global>{`
        @keyframes ravajLaunchBellSwing {
          0%,
          100% {
            transform: rotate(0deg);
          }
          18% {
            transform: rotate(-10deg);
          }
          36% {
            transform: rotate(9deg);
          }
          54% {
            transform: rotate(-6deg);
          }
          72% {
            transform: rotate(4deg);
          }
          88% {
            transform: rotate(-2deg);
          }
        }
      `}</style>


      <div className="mx-auto w-full max-w-[1900px]">
        <header className="relative mb-7 flex flex-col items-center gap-4 text-center lg:mb-9 lg:block lg:text-right">
          <div className="min-w-0 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[920px]">
            <h2 id={SECTION_TITLE_ID} itemProp="headline" className="flex items-center justify-center gap-2.5 text-[22px] font-black leading-tight tracking-tight text-slate-950 sm:text-[25px] md:text-[28px] lg:w-fit lg:justify-end lg:text-[27px] xl:text-[31px]">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.20)] sm:h-11 sm:w-11">
                <Rocket className="h-8 w-8 stroke-[2.4] sm:h-9 sm:w-9 lg:h-8 lg:w-8 xl:h-9 xl:w-9" />
              </span>
              <span>لانچ‌های بعدی در رواج</span>
            </h2>

            <p id={SECTION_DESCRIPTION_ID} itemProp="description" className="mx-auto mt-2 max-w-[720px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] md:text-[13.5px] lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[760px] lg:text-right xl:whitespace-nowrap">
              پروژه‌ها و محصولاتی که به‌زودی در رواج معرفی می‌شوند و منتظر رأی، همراهی و بازخورد کاربران هستند.
            </p>
          </div>

          <Link
            href="/hamrahi"
            aria-label="مشاهده همه لانچ‌های رواج"
            title="مشاهده همه لانچ‌های رواج"
            className="group inline-flex w-fit items-center justify-center gap-2 self-center text-[13px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:text-violet-800 md:text-sm lg:absolute lg:left-0 lg:top-[52px] lg:text-[15px]"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>مشاهده همه لانچ‌ها</span>
          </Link>
        </header>

        <div
          itemScope
          itemType="https://schema.org/ItemList"
          aria-label="فهرست لانچ‌های بعدی رواج"
          className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-3 lg:grid-cols-[1.18fr_1fr_1fr_1fr] lg:gap-3 lg:items-stretch xl:grid-cols-[1.32fr_1fr_1fr_1fr] xl:gap-4"
        >
          <meta itemProp="name" content="لانچ‌های بعدی رواج" />
          <meta itemProp="numberOfItems" content={String(launches.length)} />

          <FeaturedLaunchCard launch={featured} position={1} />

          {normalLaunches.map((launch, index) => (
            <LaunchCard key={launch.title} launch={launch} position={index + 2} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedLaunchCard({
  launch,
  position,
}: {
  launch: LaunchItem;
  position: number;
}) {
  return (
    <article
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-labelledby={`${launch.icon}-launch-title`}
      aria-describedby={`${launch.icon}-launch-description`}
      className="group relative overflow-hidden rounded-[28px] border border-violet-300 bg-white p-4 text-right shadow-[0_18px_58px_rgba(109,40,217,0.12)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-400 hover:shadow-[0_28px_78px_rgba(109,40,217,0.17)] md:col-span-3 md:p-5 lg:col-span-1 lg:p-3 xl:p-5"
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={launch.title} />
      <meta itemProp="description" content={launch.description} />
      {launch.href ? <meta itemProp="url" content={launch.href} /> : null}
      {launch.iconSrc ? <meta itemProp="image" content={launch.iconSrc} /> : null}
      <DecorativeGlow accent="purple" />

      <div className="relative z-10 flex h-full min-h-[280px] flex-col lg:min-h-[270px] xl:min-h-[300px]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_126px] sm:items-start sm:[direction:ltr] lg:grid-cols-[minmax(0,1fr)_76px] lg:gap-2.5 xl:grid-cols-[minmax(0,1fr)_118px] xl:gap-4">
          <div className="min-w-0 text-center [direction:rtl] sm:pt-8 sm:text-right lg:pt-4 xl:pt-7">
            <h3 id={`${launch.icon}-launch-title`} itemProp="name" className="text-[25px] font-black leading-8 text-slate-950 md:text-[26px] lg:text-[20px] lg:leading-7 xl:text-[26px] xl:leading-8">
              {launch.title}
            </h3>

            <p id={`${launch.icon}-launch-description`} itemProp="description" className="mx-auto mt-1.5 max-w-[360px] text-[13px] font-semibold leading-6 text-slate-500 sm:mx-0 lg:text-[11px] lg:leading-5 xl:text-[13px] xl:leading-6">
              {launch.description}
            </p>

            {launch.tags && (
              <div className="mt-3 flex flex-wrap items-center justify-center gap-2 sm:justify-start lg:mt-2 lg:gap-1.5 xl:mt-3 xl:gap-2">
                {launch.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-violet-50 px-3 py-1.5 text-[12px] font-black text-violet-600 lg:px-2 lg:py-1 lg:text-[10px] xl:px-3 xl:py-1.5 xl:text-[12px]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col items-center gap-3 [direction:rtl] sm:items-end lg:gap-2 xl:gap-3">
            <StatusBadge launch={launch} featured />
            <LaunchVisual launch={launch} featured />
          </div>
        </div>

        <div className="mt-3 h-px w-full bg-gradient-to-l from-transparent via-slate-200 to-transparent xl:mt-4" />

        <div className="mt-3 grid grid-cols-2 gap-2 [direction:rtl] xl:mt-4 xl:gap-3">
          <Metric
            icon={UsersRound}
            value={launch.waiters}
            label="نفر منتظرند"
            accent="purple"
            center
          />
          <Metric
            icon={Clock3}
            value={launch.hours}
            label="تا لانچ"
            accent="purple"
            center
          />
        </div>

        <LaunchReminderButton
          launchTitle={launch.title}
          launchKey={launch.launchKey}
          className="mt-6 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-4 text-[12px] font-black text-white shadow-[0_14px_34px_rgba(109,40,217,0.24)] transition-all duration-500 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 active:translate-y-1 sm:mt-auto xl:h-11 xl:px-5 xl:text-[13px] disabled:opacity-70"
        />
      </div>
    </article>
  );
}

function LaunchCard({
  launch,
  position,
}: {
  launch: LaunchItem;
  position: number;
}) {
  return (
    <article
      itemProp="itemListElement"
      itemScope
      itemType="https://schema.org/ListItem"
      aria-labelledby={`${launch.icon}-launch-title`}
      aria-describedby={`${launch.icon}-launch-description`}
      className="group relative h-full overflow-hidden rounded-[26px] border border-slate-100 bg-white p-4 text-right shadow-[0_14px_48px_rgba(43,31,93,0.07)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-300 hover:shadow-[0_22px_66px_rgba(109,40,217,0.12)] lg:p-3 xl:p-4"
    >
      <meta itemProp="position" content={String(position)} />
      <meta itemProp="name" content={launch.title} />
      <meta itemProp="description" content={launch.description} />
      {launch.href ? <meta itemProp="url" content={launch.href} /> : null}
      {launch.iconSrc ? <meta itemProp="image" content={launch.iconSrc} /> : null}
      <DecorativeGlow accent={launch.accent} />

      <div className="relative z-10 flex h-full min-h-[280px] flex-col lg:min-h-[270px] xl:min-h-[300px]">
        <div className="mb-3 flex items-start justify-between gap-3 lg:mb-2.5 lg:gap-2 xl:mb-3 xl:gap-3">
          <StatusBadge launch={launch} />
          <LaunchVisual launch={launch} />
        </div>

        <h3 id={`${launch.icon}-launch-title`} itemProp="name" className="text-[21px] font-black leading-8 text-slate-950 lg:text-[17px] lg:leading-6 xl:text-[21px] xl:leading-8">
          {launch.title}
        </h3>

        <p id={`${launch.icon}-launch-description`} itemProp="description" className="mt-1 line-clamp-2 text-[13px] font-semibold leading-[1.7] text-slate-500 lg:text-[11px] lg:leading-5 xl:text-[13px] xl:leading-[1.7]">
          {launch.description}
        </p>

        <div className="mt-auto pt-2.5 xl:pt-3.5">
          <div className="mb-2.5 h-px w-full bg-gradient-to-l from-transparent via-slate-200 to-transparent xl:mb-3" />

          <div className="grid grid-cols-2 gap-2 xl:gap-3">
            <Metric
              icon={UsersRound}
              value={launch.waiters}
              label="نفر منتظرند"
              accent={launch.accent}
            />
            <Metric
              icon={Clock3}
              value={launch.hours}
              label="تا لانچ"
              accent={launch.accent}
            />
          </div>

          {/* مثل نسخهٔ اولیه: روی دسکتاپ دکمهٔ یادآوری در حالت عادی جمع است و فقط با هاور
              باز می‌شود (کارت با هاور بازتر می‌شود)؛ روی موبایل/تبلت همیشه نمایان است. */}
          <div className="overflow-hidden transition-all duration-500 ease-out lg:max-h-0 lg:group-hover:max-h-24">
            <LaunchReminderButton
              launchTitle={launch.title}
              launchKey={launch.launchKey}
              className="mt-3 flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-4 text-[12px] font-black text-white shadow-[0_14px_34px_rgba(109,40,217,0.20)] transition-all duration-500 ease-out hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 active:translate-y-1 xl:text-[13px] disabled:opacity-70"
            />
          </div>
        </div>
      </div>
    </article>
  );
}

function StatusBadge({
  launch,
  featured,
}: {
  launch: LaunchItem;
  featured?: boolean;
}) {
  const Icon = launch.badgeIcon;

  return (
    <span
      className={cn(
        "inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-xl px-3 text-[11px] font-black shadow-sm lg:h-7 lg:gap-1 lg:px-2 lg:text-[10px] xl:h-8 xl:gap-1.5 xl:px-3 xl:text-[11px]",
        featured
          ? "bg-gradient-to-l from-violet-700 to-violet-500 text-white shadow-[0_10px_26px_rgba(109,40,217,0.20)]"
          : "bg-violet-50 text-violet-600"
      )}
    >
      <span>{launch.badge}</span>
      <Icon className="h-3.5 w-3.5 lg:h-3 lg:w-3 xl:h-3.5 xl:w-3.5" />
    </span>
  );
}

function Metric({
  icon: Icon,
  value,
  label,
  accent,
  center,
}: {
  icon: ElementType;
  value: string;
  label: string;
  accent: Accent;
  center?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex min-w-0 items-center gap-2.5 lg:gap-1.5 xl:gap-2.5",
        center && "justify-center px-2 lg:px-1 xl:px-2"
      )}
    >
      <span
        className={cn(
          "grid h-9 w-9 shrink-0 place-items-center rounded-2xl lg:h-7 lg:w-7 lg:rounded-xl xl:h-9 xl:w-9 xl:rounded-2xl",
          accent === "purple" && "bg-violet-50 text-violet-600",
          accent === "green" && "bg-emerald-50 text-emerald-600",
          accent === "blue" && "bg-blue-50 text-blue-600"
        )}
      >
        <Icon className="h-[18px] w-[18px] lg:h-4 lg:w-4 xl:h-[18px] xl:w-[18px]" />
      </span>

      <div className="min-w-0 text-center">
        <strong className="block text-center text-[17px] font-black leading-6 text-slate-950 lg:text-sm lg:leading-5 xl:text-[17px] xl:leading-6">
          {value}
        </strong>
        <span className="mx-auto block max-w-[64px] whitespace-normal break-words text-center text-[11px] font-bold leading-[17px] text-slate-500 lg:max-w-[58px] lg:text-[9.5px] lg:leading-[14px] xl:max-w-[64px] xl:text-[11px] xl:leading-[17px]">
          {label}
        </span>
      </div>
    </div>
  );
}

function LaunchVisual({
  launch,
  featured,
}: {
  launch: LaunchItem;
  featured?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-[24px] bg-transparent text-white transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2",
        featured ? "h-[112px] w-[112px] lg:h-[76px] lg:w-[76px] xl:h-[108px] xl:w-[108px]" : "h-[86px] w-[86px] lg:h-16 lg:w-16 xl:h-[86px] xl:w-[86px]"
      )}
    >
      {launch.iconSrc ? (
        <ResilientImage
          src={launch.iconSrc}
          alt={launch.iconAlt ?? `آیکون لانچ ${launch.title}`}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full rounded-[24px] object-cover"
          fallback={<LaunchFallbackIcon launch={launch} />}
        />
      ) : (
        <LaunchFallbackIcon launch={launch} />
      )}
    </div>
  );
}

function LaunchFallbackIcon({ launch }: { launch: LaunchItem }) {
  const { icon } = launch;
  return <>
    {icon === "miro" && <MiroIcon />}
    {icon === "flow" && <FlowIcon />}
    {icon === "profile" && <ProfileIcon />}
    {icon === "rhino" && <span className="text-[38px] leading-none lg:text-[30px] xl:text-[38px]">🦏</span>}
  </>;
}

function MiroIcon() {
  return (
    <div className="relative h-full w-full">
      <span className="absolute left-[16%] top-[39%] h-[31%] w-[68%] -rotate-[28deg] rounded-[17px] bg-white/38 shadow-2xl ring-1 ring-white/25" />
      <span className="absolute left-[28%] top-[27%] h-[31%] w-[68%] -rotate-[28deg] rounded-[17px] bg-white/27 shadow-2xl ring-1 ring-white/20" />
      <span className="absolute left-[8%] top-[52%] h-[31%] w-[68%] -rotate-[28deg] rounded-[17px] bg-white/22 shadow-2xl ring-1 ring-white/15" />
      <Rocket className="absolute right-3 top-3 h-5 w-5 text-white/80 lg:right-2 lg:top-2 lg:h-4 lg:w-4 xl:right-3 xl:top-3 xl:h-5 xl:w-5" />
      <span className="absolute bottom-3 left-4 h-2 w-2 rounded-full bg-white/80 lg:bottom-2 lg:left-3 lg:h-1.5 lg:w-1.5 xl:bottom-3 xl:left-4 xl:h-2 xl:w-2" />
    </div>
  );
}

function FlowIcon() {
  return (
    <div className="grid h-full w-full place-items-center">
      <div className="grid grid-cols-2 gap-2">
        {[1, 2, 3, 4].map((item) => (
          <span
            key={item}
            className={cn(
              "h-6 w-6 rounded-lg bg-white/34 shadow-sm lg:h-5 lg:w-5 xl:h-6 xl:w-6",
              item === 2 && "translate-y-1.5",
              item === 3 && "-translate-y-1"
            )}
          />
        ))}
      </div>
    </div>
  );
}

function ProfileIcon() {
  return (
    <div className="relative h-full w-full">
      <span className="absolute left-[24%] top-[25%] h-[42%] w-[58%] -rotate-6 rounded-2xl bg-white/86 shadow-xl" />
      <span className="absolute left-[14%] top-[36%] h-[42%] w-[58%] rotate-6 rounded-2xl bg-white/55 shadow-xl" />
      <span className="absolute left-[45%] top-[36%] h-6 w-6 rounded-full bg-current opacity-70" />
      <span className="absolute left-[38%] top-[58%] h-2 w-11 rounded-full bg-current opacity-60" />
    </div>
  );
}

function DecorativeGlow({ accent }: { accent: Accent }) {
  return (
    <span
      className={cn(
        "pointer-events-none absolute -left-20 -top-24 h-44 w-44 rounded-full blur-3xl transition-opacity duration-500 group-hover:opacity-90",
        accent === "purple" && "bg-violet-100/70",
        accent === "green" && "bg-emerald-100/70",
        accent === "blue" && "bg-blue-100/70"
      )}
    />
  );
}
