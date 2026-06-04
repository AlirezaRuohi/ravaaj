"use client";

// v16: mobile featured card spacing fixed; more breathing room between metrics and the reminder button.

import type { ElementType } from "react";
import {
  Bell,
  ChevronLeft,
  Clock3,
  Hourglass,
  Rocket,
  Sparkles,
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
  accent: Accent;
  badge: string;
  badgeIcon: ElementType;
  waiters: string;
  hours: string;
  tags?: string[];
  featured?: boolean;
};

const launches: LaunchItem[] = [
  {
    title: "میرو",
    description: "ابزار مدیریت و برنامه‌ریزی تیمی",
    href: "/launches/miro",
    icon: "miro",
    accent: "purple",
    badge: "لانچ بعدی",
    badgeIcon: Sparkles,
    waiters: "۱۲۴",
    hours: "۲",
    tags: ["ابزار", "بهره‌وری"],
    featured: true,
  },
  {
    title: "فلو",
    description: "نوتیفیکیشن هوشمند کاری",
    href: "/launches/flow",
    icon: "flow",
    accent: "green",
    badge: "به‌زودی در رواج",
    badgeIcon: Clock3,
    waiters: "۸۵",
    hours: "۵",
  },
  {
    title: "دی‌تال",
    description: "کارت دیجیتال و پروفایل آنلاین",
    href: "/launches/dtal",
    icon: "profile",
    accent: "blue",
    badge: "در صف معرفی",
    badgeIcon: Hourglass,
    waiters: "۶۸",
    hours: "۸",
  },
  {
    title: "راینو",
    description: "دستیار هوشمند برای یادداشت‌ها",
    href: "/launches/rhino",
    icon: "rhino",
    accent: "purple",
    badge: "لانچ امروز",
    badgeIcon: Zap,
    waiters: "۹۲",
    hours: "۱۲",
  },
];

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function UpcomingLaunchesSection() {
  const featured = launches.find((item) => item.featured) ?? launches[0];
  const normalLaunches = launches.filter((item) => item.title !== featured.title);

  return (
    <section
      dir="rtl"
      className="w-full overflow-hidden bg-[#fbfbff] px-4 py-9 sm:px-5 md:px-6 lg:px-8 xl:py-11"
    >
      <div className="mx-auto w-full max-w-[1900px]">
        <header className="relative mb-7 flex flex-col items-center gap-4 text-center lg:mb-9 lg:block lg:text-right">
          <div className="min-w-0 lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[920px]">
            <h2 className="flex items-center justify-center gap-2.5 text-[22px] font-black leading-tight tracking-tight text-slate-950 sm:text-[25px] md:text-[28px] lg:w-fit lg:justify-end lg:text-[27px] xl:text-[31px]">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-violet-600 drop-shadow-[0_12px_22px_rgba(109,40,217,0.20)] sm:h-11 sm:w-11">
                <Rocket className="h-8 w-8 stroke-[2.4] sm:h-9 sm:w-9 lg:h-8 lg:w-8 xl:h-9 xl:w-9" />
              </span>
              <span>لانچ‌های بعدی در رواج</span>
            </h2>

            <p className="mx-auto mt-2 max-w-[720px] text-[12px] font-semibold leading-6 text-slate-500 sm:text-[13px] md:text-[13.5px] lg:mr-0 lg:ml-auto lg:w-fit lg:max-w-[760px] lg:text-right xl:whitespace-nowrap">
              محصولاتی که به‌زودی معرفی می‌شوند و منتظر رأی و بازخورد کاربران هستند.
            </p>
          </div>

          <a
            href="/launches"
            className="group inline-flex w-fit items-center justify-center gap-2 self-center text-[13px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:text-violet-800 md:text-sm lg:absolute lg:left-0 lg:top-[52px] lg:text-[15px]"
          >
            <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
            <span>مشاهده همه لانچ‌ها</span>
          </a>
        </header>

        <div className="grid grid-cols-1 items-start gap-4 md:grid-cols-3 lg:grid-cols-[1.18fr_1fr_1fr_1fr] lg:gap-3 lg:items-start xl:grid-cols-[1.32fr_1fr_1fr_1fr] xl:gap-4">
          <FeaturedLaunchCard launch={featured} />

          {normalLaunches.map((launch) => (
            <LaunchCard key={launch.title} launch={launch} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturedLaunchCard({ launch }: { launch: LaunchItem }) {
  return (
    <article className="group relative overflow-hidden rounded-[28px] border border-violet-300 bg-white p-4 text-right shadow-[0_18px_58px_rgba(109,40,217,0.12)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-400 hover:shadow-[0_28px_78px_rgba(109,40,217,0.17)] md:col-span-3 md:p-5 lg:col-span-1 lg:p-3 xl:p-5">
      <DecorativeGlow accent="purple" />

      <div className="relative z-10 flex min-h-[276px] flex-col lg:min-h-[244px] xl:min-h-[286px]">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_126px] sm:items-start sm:[direction:ltr] lg:grid-cols-[minmax(0,1fr)_76px] lg:gap-2.5 xl:grid-cols-[minmax(0,1fr)_118px] xl:gap-4">
          <div className="min-w-0 text-center [direction:rtl] sm:pt-8 sm:text-right lg:pt-4 xl:pt-7">
            <h3 className="text-[25px] font-black leading-8 text-slate-950 md:text-[26px] lg:text-[20px] lg:leading-7 xl:text-[26px] xl:leading-8">
              {launch.title}
            </h3>

            <p className="mx-auto mt-1.5 max-w-[360px] text-[13px] font-semibold leading-6 text-slate-500 sm:mx-0 lg:text-[11px] lg:leading-5 xl:text-[13px] xl:leading-6">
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
            <LaunchVisual icon={launch.icon} accent={launch.accent} featured />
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
            value={`${launch.hours} ساعت`}
            label="تا لانچ"
            accent="purple"
            center
          />
        </div>

        <button
          type="button"
          className="mt-6 inline-flex h-10 w-full cursor-pointer flex-row-reverse items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-4 text-[12px] font-black text-white shadow-[0_14px_34px_rgba(109,40,217,0.24)] transition-all duration-500 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 active:translate-y-1 sm:mt-auto xl:h-11 xl:px-5 xl:text-[13px]"
        >
          <Bell className="h-4 w-4 xl:h-[18px] xl:w-[18px]" />
          <span>یادآوری لانچ</span>
        </button>
      </div>
    </article>
  );
}

function LaunchCard({ launch }: { launch: LaunchItem }) {
  return (
    <article className="group relative self-start overflow-hidden rounded-[26px] border border-slate-100 bg-white p-4 text-right shadow-[0_14px_48px_rgba(43,31,93,0.07)] transition-all duration-500 hover:-translate-y-1 hover:border-violet-300 hover:shadow-[0_22px_66px_rgba(109,40,217,0.12)] lg:p-3 xl:p-4">
      <DecorativeGlow accent={launch.accent} />

      <div className="relative z-10 flex min-h-[214px] flex-col lg:min-h-[204px] xl:min-h-[238px]">
        <div className="mb-3 flex items-start justify-between gap-3 lg:mb-2.5 lg:gap-2 xl:mb-3 xl:gap-3">
          <StatusBadge launch={launch} />
          <LaunchVisual icon={launch.icon} accent={launch.accent} />
        </div>

        <h3 className="text-[21px] font-black leading-8 text-slate-950 lg:text-[17px] lg:leading-6 xl:text-[21px] xl:leading-8">
          {launch.title}
        </h3>

        <p className="mt-1 line-clamp-2 text-[13px] font-semibold leading-[1.7] text-slate-500 lg:text-[11px] lg:leading-5 xl:text-[13px] xl:leading-[1.7]">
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
              value={`${launch.hours} ساعت`}
              label="تا لانچ"
              accent={launch.accent}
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

      <div className="min-w-0">
        <strong className="block text-[17px] font-black leading-6 text-slate-950 lg:text-sm lg:leading-5 xl:text-[17px] xl:leading-6">
          {value}
        </strong>
        <span className="block truncate text-[11px] font-bold leading-5 text-slate-500 lg:text-[9.5px] lg:leading-4 xl:text-[11px] xl:leading-5">
          {label}
        </span>
      </div>
    </div>
  );
}

function LaunchVisual({
  icon,
  accent,
  featured,
}: {
  icon: LaunchIcon;
  accent: Accent;
  featured?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative grid shrink-0 place-items-center overflow-hidden rounded-[24px] bg-gradient-to-br text-white shadow-xl transition-transform duration-500 group-hover:scale-105 group-hover:-rotate-2",
        featured ? "h-[112px] w-[112px] lg:h-[76px] lg:w-[76px] xl:h-[108px] xl:w-[108px]" : "h-[86px] w-[86px] lg:h-16 lg:w-16 xl:h-[86px] xl:w-[86px]",
        accent === "purple" &&
          "from-violet-700 to-violet-400 shadow-[0_16px_34px_rgba(109,40,217,0.22)]",
        accent === "green" &&
          "from-emerald-500 to-lime-300 shadow-[0_16px_34px_rgba(34,197,94,0.20)]",
        accent === "blue" &&
          "from-blue-700 to-sky-400 shadow-[0_16px_34px_rgba(37,99,235,0.20)]"
      )}
    >
      {icon === "miro" && <MiroIcon />}
      {icon === "flow" && <FlowIcon />}
      {icon === "profile" && <ProfileIcon />}
      {icon === "rhino" && <span className="text-[38px] leading-none lg:text-[30px] xl:text-[38px]">🦏</span>}
    </div>
  );
}

function MiroIcon() {
  return (
    <div className="relative h-full w-full">
      <span className="absolute left-[16%] top-[39%] h-[31%] w-[68%] -rotate-[28deg] rounded-[17px] bg-white/38 shadow-2xl ring-1 ring-white/25" />
      <span className="absolute left-[28%] top-[27%] h-[31%] w-[68%] -rotate-[28deg] rounded-[17px] bg-white/27 shadow-2xl ring-1 ring-white/20" />
      <span className="absolute left-[8%] top-[52%] h-[31%] w-[68%] -rotate-[28deg] rounded-[17px] bg-white/22 shadow-2xl ring-1 ring-white/15" />
      <Sparkles className="absolute right-3 top-3 h-5 w-5 text-white/80 lg:right-2 lg:top-2 lg:h-4 lg:w-4 xl:right-3 xl:top-3 xl:h-5 xl:w-5" />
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
