"use client";

import { startHeaderNotificationPolling } from "@/lib/notifications/header-polling";
import { safeNotificationActionHref } from "@/lib/notifications/action-href";
import { recordNotificationActionClick } from "@/lib/notifications/observation-client";

import Image from "next/image";
import NextLink from "next/link";
import { navigateDashboardDestination, navigateDashboardTab } from "@/lib/dashboard/navigation";
import { useDashboardResource } from "@/lib/dashboard/resource-context";
import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react";
import {
  Award,
  BarChart3,
  Bell,
  Bookmark,
  Box,
  CalendarCheck,
  Check,
  CheckCheck,
  ChevronDown,
  CreditCard,
  Gift,
  Heart,
  Home,
  Inbox,
  LayoutGrid,
  LifeBuoy,
  LoaderCircle,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Rocket,
  Settings,
  Share2,
  UserRound,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { IdentityAvatar } from "@/components/identity/IdentityAvatar";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { clearHeaderUserSnapshot, primeHeaderUserSnapshot } from "@/lib/hooks/useHeaderUser";

function Link(props: ComponentProps<typeof NextLink>) {
  const href = props.href;
  const tabLink = typeof href === "string" && /^\/me(?:\?|$)/.test(href);
  return <NextLink {...props} prefetch={tabLink ? false : props.prefetch} onClick={event => {
    props.onClick?.(event);
    if (tabLink) navigateDashboardTab(event, href);
  }} />;
}

type DashboardNavItem = {
  label: string;
  href: string;
  view?: string;
  icon: LucideIcon;
  badgeKey?: string;
};

type DashboardNavGroup = {
  label: string;
  icon: LucideIcon;
  items: DashboardNavItem[];
};

type HeaderNotification = {
  id: string;
  title: string;
  body?: string | null;
  read?: boolean;
  targetHref?: string | null;
  createdAt?: string;
};

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function SidebarCountBadge({
  count,
  variant = "violet",
  className,
}: {
  count: number;
  variant?: "violet" | "active" | "rose" | "solid-violet";
  className?: string;
}) {
  if (count <= 0) return null;

  const label = count > 99 ? "۹۹+" : count.toLocaleString("fa-IR");
  const tone =
    variant === "active"
      ? "bg-white text-violet-700"
      : variant === "rose"
        ? "bg-rose-500 text-white"
        : variant === "solid-violet"
          ? "bg-violet-700 text-white"
          : "bg-violet-100 text-violet-700";

  return (
    <span
      className={cn(
        "dashboard-sidebar-badge relative isolate inline-grid place-items-center overflow-hidden rounded-full font-black tabular-nums",
        tone,
        className,
      )}
      aria-label={`${label} اعلان علامت‌نخورده`}
    >
      <span key={count} className="dashboard-sidebar-badge-value relative z-10">
        {label}
      </span>
    </span>
  );
}

const primaryItems: DashboardNavItem[] = [
  { label: "برای من", href: "/me?view=for-me", view: "for-me", icon: Home },
];

const mobilePrimaryItems: DashboardNavItem[] = [
  { label: "نمای کلی", href: "/me?view=for-me", view: "for-me", icon: Home },
  { label: "محصولات", href: "/me?view=products", view: "products", icon: Box, badgeKey: "products" },
  { label: "گفت‌وگوها", href: "/me?view=messages", view: "messages", icon: MessageCircle, badgeKey: "messages" },
];

const navGroups: DashboardNavGroup[] = [
  {
    label: "ساخت و مدیریت",
    icon: LayoutGrid,
    items: [
      { label: "محصولات من", href: "/me?view=products", view: "products", icon: Box, badgeKey: "products" },
      { label: "نیازهای من", href: "/me?view=needs", view: "needs", icon: Inbox, badgeKey: "needs" },
      { label: "همراهی‌های من", href: "/me?view=campaigns", view: "campaigns", icon: Rocket },
    ],
  },
  {
    label: "پیگیری‌های من",
    icon: Inbox,
    items: [
      { label: "حمایت‌های من", href: "/me?view=supports", view: "supports", icon: Heart },
      { label: "همراهی‌های حمایت‌شده", href: "/me?view=campaign-tracking", view: "campaign-tracking", icon: Rocket, badgeKey: "campaign-tracking" },
      { label: "گفت‌وگوهای من", href: "/me?view=messages", view: "messages", icon: MessageCircle, badgeKey: "messages" },
      { label: "ذخیره‌شده‌ها", href: "/me?view=saved", view: "saved", icon: Bookmark },
      { label: "دنبال‌شده‌ها", href: "/me?view=following", view: "following", icon: Bell },
      { label: "پروفایل‌های دنبال‌شده", href: "/me?view=followed-people", view: "followed-people", icon: UserRound },
      { label: "یادآوری‌های لانچ", href: "/me?view=reminders", view: "reminders", icon: CalendarCheck, badgeKey: "reminders" },
    ],
  },
  {
    label: "اعلان‌ها",
    icon: Bell,
    items: [
      { label: "تنظیمات اعلان", href: "/me?view=notification-settings", view: "notification-settings", icon: Settings },
      { label: "اعلان‌ها", href: "/me?view=notifications", view: "notifications", icon: Bell, badgeKey: "notifications" },
    ],
  },
  {
    label: "رشد",
    icon: BarChart3,
    items: [
      { label: "رشد و اعتبار", href: "/me?view=badges", view: "badges", icon: Award, badgeKey: "badges" },
    ],
  },
  {
    label: "هویت عمومی",
    icon: UserRound,
    items: [
      { label: "هویت و نمایش عمومی", href: "/me/workspaces?view=identity", icon: UserRound },
    ],
  },
  {
    label: "مالی و پاداش",
    icon: WalletCards,
    items: [
      { label: "کیف پول", href: "/me?view=wallet", view: "wallet", icon: WalletCards, badgeKey: "wallet" },
      { label: "پرداخت‌ها و رسیدها", href: "/me?view=payments", view: "payments", icon: CreditCard, badgeKey: "payments" },
      { label: "پاداش‌ها", href: "/me?view=rewards", view: "rewards", icon: Gift },
    ],
  },
];

function resolveDashboardHref(href: string, workspaceId: string) {
  if (!workspaceId) return href;
  const url = new URL(href, "https://rawag.ir");
  url.searchParams.set("workspace", workspaceId);
  return url.pathname + url.search;
}

function isActive(pathname: string, view: string, item: DashboardNavItem) {
  const url = new URL(item.href, "https://rawag.ir");
  if (url.pathname !== pathname) return false;
  if (pathname === "/me") return (item.view ?? "for-me") === (view || "for-me");
  const requested = url.searchParams.get("view");
  return requested ? requested === view : true;
}

function ClassicNavItem({
  item,
  pathname,
  view,
  badges,
  workspaceId,
  onNavigate,
}: {
  item: DashboardNavItem;
  pathname: string;
  view: string;
  badges: Record<string, number>;
  workspaceId: string;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const active = isActive(pathname, view, item);
  const count = item.badgeKey ? badges[item.badgeKey] ?? 0 : 0;

  return (
    <Link
      href={resolveDashboardHref(item.href, workspaceId)}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex h-[44px] w-full cursor-pointer items-center justify-between rounded-[16px] px-3 text-right text-[12.5px] font-black no-underline transition-all duration-300",
        active
          ? "bg-violet-700 text-white"
          : "text-slate-500 hover:-translate-x-0.5 hover:bg-violet-50 hover:text-violet-700",
      )}
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span
          className={cn(
            "grid h-8 w-8 shrink-0 place-items-center rounded-[13px] transition-all duration-300",
            active
              ? "bg-white/18 text-white"
              : "bg-slate-50 text-slate-500 group-hover:bg-white group-hover:text-violet-700",
          )}
        >
          <Icon className="h-4 w-4" strokeWidth={2.35} />
        </span>
        <span className="min-w-0 flex-1 truncate">{item.label}</span>
      </span>
      <SidebarCountBadge
        count={count}
        variant={active ? "active" : "violet"}
        className="min-w-5 px-1.5 py-0.5 text-[10px]"
      />
    </Link>
  );
}

function ClassicSidebarGroup({
  group,
  pathname,
  view,
  badges,
  workspaceId,
  onNavigate,
}: {
  group: DashboardNavGroup;
  pathname: string;
  view: string;
  badges: Record<string, number>;
  workspaceId: string;
  onNavigate?: () => void;
}) {
  const GroupIcon = group.icon;
  const active = group.items.some((item) => isActive(pathname, view, item));
  const routeKey = `${pathname}:${view}:${workspaceId}`;
  const [expansionOverride, setExpansionOverride] = useState<{ routeKey: string; expanded: boolean } | null>(null);
  const expanded = expansionOverride?.routeKey === routeKey ? expansionOverride.expanded : active;

  const count = group.items.reduce((sum, item) => (
    sum + (item.badgeKey ? badges[item.badgeKey] ?? 0 : 0)
  ), 0);

  return (
    <section>
      <button
        type="button"
        onClick={() => setExpansionOverride({ routeKey, expanded: !expanded })}
        className={cn(
          "group relative flex h-[54px] w-full cursor-pointer items-center justify-between gap-1 overflow-visible rounded-[18px] px-2 text-right transition-all duration-300 ease-out",
          "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:transition-all before:duration-300",
          active
            ? "border border-violet-200 bg-violet-100 text-violet-700 shadow-[0_12px_30px_rgba(124,58,237,0.14)] before:bg-violet-600"
            : "border border-transparent text-slate-500 before:bg-transparent hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400",
        )}
        aria-expanded={expanded}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <span className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-[14px] transition-all duration-300 ease-out",
            active
              ? "bg-white text-violet-700 shadow-sm"
              : "bg-slate-50 text-slate-500 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
          )}>
            <GroupIcon className="h-5 w-5" strokeWidth={2.35} />
          </span>
          <span className="truncate text-[14px] font-black">{group.label}</span>
        </span>

        <span className="flex shrink-0 items-center gap-1.5">
          <SidebarCountBadge
            count={count}
            variant={active ? "active" : "violet"}
            className="min-w-6 px-1.5 py-1 text-[10px]"
          />
          <span className={cn(
            "grid h-8 w-8 place-items-center rounded-xl transition-all duration-300",
            expanded
              ? "bg-white text-violet-700 shadow-sm"
              : "text-slate-500 hover:bg-white hover:text-violet-700 hover:shadow-sm",
          )}>
            <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
          </span>
        </span>
      </button>

      <div
        aria-hidden={!expanded}
        inert={!expanded}
        className={cn(
          "grid transition-all duration-300",
          expanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        )}
      >
        <div className="overflow-hidden">
          <div className="mr-5 mt-2 space-y-1.5 border-r border-violet-100 pr-2.5 pl-1">
            {group.items.map((item) => (
              <ClassicNavItem
                key={item.href + item.label}
                item={item}
                pathname={pathname}
                view={view}
                badges={badges}
                workspaceId={workspaceId}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

type UtilityTone = "violet" | "emerald" | "amber";

type UtilityAction = {
  label: string;
  href: string;
  view: string;
  icon: LucideIcon;
  badgeKey?: string;
  tone: UtilityTone;
};

const utilityActions: UtilityAction[] = [
  {
    label: "تنظیمات",
    href: "/me?view=account",
    view: "account",
    icon: Settings,
    tone: "violet",
  },
  {
    label: "پشتیبانی",
    href: "/me?view=support",
    view: "support",
    icon: LifeBuoy,
    badgeKey: "support",
    tone: "emerald",
  },
  {
    label: "دعوت دوستان",
    href: "/me?view=invite",
    view: "invite",
    icon: Share2,
    badgeKey: "invite",
    tone: "amber",
  },
];

const utilityTones: Record<UtilityTone, {
  baseText: string;
  hoverText: string;
  hoverBg: string;
  activeBg: string;
  activeSurface: string;
  activeBorder: string;
  iconBg: string;
  iconText: string;
  wave: string;
  corner: string;
  cornerSoft: string;
  dot: string;
}> = {
  violet: {
    baseText: "text-slate-500",
    hoverText: "hover:text-violet-700",
    hoverBg: "hover:border-violet-200 hover:bg-violet-100/90",
    activeBg: "is-active border-violet-200 bg-violet-100 text-violet-800 shadow-[0_10px_24px_rgba(124,58,237,0.08)]",
    activeSurface: "#ede9fe",
    activeBorder: "#ddd6fe",
    iconBg: "bg-slate-100 group-hover:bg-violet-100/80 group-[.is-active]:bg-violet-200/70",
    iconText: "text-slate-600 group-hover:text-violet-600 group-[.is-active]:text-violet-600",
    wave: "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(139,92,246,0)_43%,rgba(139,92,246,0.22)_49%,rgba(255,255,255,0.50)_52%,rgba(139,92,246,0.16)_56%,transparent_64%,transparent_100%)]",
    corner: "border-violet-400",
    cornerSoft: "before:border-violet-300",
    dot: "bg-violet-500",
  },
  emerald: {
    baseText: "text-slate-500",
    hoverText: "hover:text-emerald-700",
    hoverBg: "hover:border-emerald-200 hover:bg-emerald-100/90",
    activeBg: "is-active border-emerald-100 bg-emerald-50 text-emerald-800 shadow-[0_10px_24px_rgba(16,185,129,0.08)]",
    activeSurface: "#ecfdf5",
    activeBorder: "#d1fae5",
    iconBg: "bg-slate-100 group-hover:bg-emerald-100/80 group-[.is-active]:bg-emerald-200/70",
    iconText: "text-slate-600 group-hover:text-emerald-600 group-[.is-active]:text-emerald-600",
    wave: "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(16,185,129,0)_43%,rgba(16,185,129,0.20)_49%,rgba(255,255,255,0.50)_52%,rgba(16,185,129,0.15)_56%,transparent_64%,transparent_100%)]",
    corner: "border-emerald-400",
    cornerSoft: "before:border-emerald-300",
    dot: "bg-emerald-500",
  },
  amber: {
    baseText: "text-slate-500",
    hoverText: "hover:text-amber-700",
    hoverBg: "hover:border-amber-200 hover:bg-amber-100/90",
    activeBg: "is-active border-amber-100 bg-amber-50 text-amber-800 shadow-[0_10px_24px_rgba(245,158,11,0.09)]",
    activeSurface: "#fffbeb",
    activeBorder: "#fef3c7",
    iconBg: "bg-slate-100 group-hover:bg-amber-100/85 group-[.is-active]:bg-amber-200/75",
    iconText: "text-slate-600 group-hover:text-amber-600 group-[.is-active]:text-amber-600",
    wave: "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(245,158,11,0)_43%,rgba(245,158,11,0.21)_49%,rgba(255,255,255,0.52)_52%,rgba(245,158,11,0.16)_56%,transparent_64%,transparent_100%)]",
    corner: "border-amber-400",
    cornerSoft: "before:border-amber-300",
    dot: "bg-amber-500",
  },
};

function UtilityMotionLayers({
  tone,
  danger = false,
}: {
  tone?: UtilityTone;
  danger?: boolean;
}) {
  const current = tone ? utilityTones[tone] : utilityTones.violet;

  return (
    <>
      <span
        className={cn(
          "pointer-events-none absolute inset-[-22px] z-0 bg-[length:230%_100%] bg-[position:130%_0] opacity-0 transition-opacity duration-300 group-hover:animate-[dashboardUtilityWave_1.65s_linear_infinite] group-hover:opacity-100 group-[.is-active]:animate-[dashboardUtilityWave_1.65s_linear_infinite] group-[.is-active]:opacity-100",
          danger
            ? "bg-[linear-gradient(115deg,transparent_0%,transparent_38%,rgba(244,63,94,0)_43%,rgba(244,63,94,0.23)_49%,rgba(255,255,255,0.48)_52%,rgba(244,63,94,0.18)_56%,transparent_64%,transparent_100%)]"
            : current.wave,
        )}
      />
      <span
        className={cn(
          "pointer-events-none absolute left-3 top-3 z-[3] h-4 w-4 -translate-x-1.5 -translate-y-1.5 scale-75 rotate-[-12deg] rounded-tl-[8px] border-l-[3px] border-t-[3px] opacity-0 transition-all duration-300 ease-out before:absolute before:inset-[-7px] before:rounded-tl-xl before:border-l before:border-t before:opacity-0 before:transition-all before:duration-300 group-hover:animate-[dashboardUtilityCornerQuiver_1.4s_ease-in-out_infinite] group-hover:translate-x-0 group-hover:translate-y-0 group-hover:scale-100 group-hover:rotate-0 group-hover:opacity-100 group-hover:before:opacity-30 group-[.is-active]:animate-[dashboardUtilityCornerQuiver_1.4s_ease-in-out_infinite] group-[.is-active]:translate-x-0 group-[.is-active]:translate-y-0 group-[.is-active]:scale-100 group-[.is-active]:rotate-0 group-[.is-active]:opacity-100 group-[.is-active]:before:opacity-30",
          danger
            ? "border-rose-400 before:border-rose-300"
            : cn(current.corner, current.cornerSoft),
        )}
      />
      <span
        className={cn(
          "pointer-events-none absolute bottom-3 left-3 z-[3] h-2 w-2 scale-25 rounded-full opacity-0 transition-all duration-300 ease-out group-hover:animate-[dashboardUtilityDotPulse_1.45s_ease-in-out_infinite] group-hover:scale-100 group-hover:opacity-100 group-[.is-active]:animate-[dashboardUtilityDotPulse_1.45s_ease-in-out_infinite] group-[.is-active]:scale-100 group-[.is-active]:opacity-100",
          danger ? "bg-rose-500" : current.dot,
        )}
      />
    </>
  );
}

function SidebarUtilityGrid({
  pathname,
  view,
  workspaceId,
  badges,
  onNavigate,
  onLogout,
}: {
  pathname: string;
  view: string;
  workspaceId: string;
  badges: Record<string, number>;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="grid w-full grid-cols-2 gap-3">
      {utilityActions.map((item) => {
        const Icon = item.icon;
        const count = item.badgeKey ? badges[item.badgeKey] ?? 0 : 0;
        const active = pathname === "/me" && view === item.view;
        const tone = utilityTones[item.tone];

        return (
          <Link
            key={item.label}
            href={resolveDashboardHref(item.href, workspaceId)}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            style={active ? { backgroundColor: tone.activeSurface, borderColor: tone.activeBorder } : undefined}
            className={cn(
              "dashboard-utility-tile group relative flex h-[96px] cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[22px] border border-transparent bg-transparent p-3 text-right no-underline transition-all duration-300 ease-out active:scale-[0.98]",
              tone.baseText,
              tone.hoverBg,
              tone.hoverText,
              "hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(15,23,42,0.045)]",
              active && tone.activeBg,
            )}
          >
            {count > 0 ? (
              <span className="absolute left-2.5 top-2.5 z-20 transition-all duration-300 ease-out group-hover:translate-x-2.5 group-hover:translate-y-2.5 group-hover:scale-110 group-[.is-active]:translate-x-2.5 group-[.is-active]:translate-y-2.5 group-[.is-active]:scale-110">
                <SidebarCountBadge
                  count={count}
                  variant="rose"
                  className="min-w-5 px-1 py-0.5 text-[10px]"
                />
              </span>
            ) : null}

            <UtilityMotionLayers tone={item.tone} />

            <span
              className={cn(
                "relative z-10 grid h-[37px] w-[37px] place-items-center rounded-[15px] transition-all duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.07] group-hover:-rotate-3 group-hover:shadow-[0_10px_20px_rgba(15,23,42,0.06)] group-[.is-active]:-translate-y-0.5 group-[.is-active]:scale-[1.07] group-[.is-active]:-rotate-3 group-[.is-active]:shadow-[0_10px_20px_rgba(15,23,42,0.06)]",
                tone.iconBg,
                tone.iconText,
              )}
            >
              <Icon className="h-5 w-5" strokeWidth={2.35} />
            </span>

            <span className="relative z-10 max-w-full text-[12px] font-black leading-[1.45]">
              {item.label}
            </span>
          </Link>
        );
      })}

      <button
        type="button"
        onClick={onLogout}
        className="dashboard-utility-tile group relative flex h-[96px] w-full cursor-pointer flex-col items-start justify-between overflow-hidden rounded-[22px] border border-rose-100/70 bg-rose-50/65 p-3 text-right text-rose-600 shadow-[0_7px_18px_rgba(225,29,72,0.035)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-rose-200 hover:bg-rose-100/85 hover:text-rose-700 hover:shadow-[0_12px_26px_rgba(225,29,72,0.09)] active:scale-[0.98]"
      >
        <UtilityMotionLayers danger />
        <span className="relative z-10 grid h-[37px] w-[37px] place-items-center rounded-[15px] bg-rose-100/80 text-rose-600 transition-all duration-300 ease-out group-hover:-translate-y-0.5 group-hover:scale-[1.07] group-hover:-rotate-3 group-hover:bg-rose-200/75 group-hover:text-rose-700 group-hover:shadow-[0_10px_20px_rgba(225,29,72,0.10)]">
          <LogOut className="h-5 w-5" strokeWidth={2.35} />
        </span>
        <span className="relative z-10 text-[12px] font-black">خروج</span>
      </button>
    </div>
  );
}

function SidebarContent({
  pathname,
  view,
  badges,
  workspaceId,
  onNavigate,
  onLogout,
}: {
  pathname: string;
  view: string;
  badges: Record<string, number>;
  workspaceId: string;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <aside
      dir="rtl"
      className="flex h-full min-h-0 max-h-full w-full flex-col overflow-hidden rounded-[30px] border border-violet-100/80 bg-white shadow-[0_24px_80px_rgba(76,29,149,0.10)]"
    >
      <div className="shrink-0 px-5 pb-4 pt-5">
        <Link href="/" className="flex cursor-pointer items-center gap-3 px-1 no-underline" aria-label="رفتن به صفحه اصلی رواج">
          <span className="grid h-[54px] w-[54px] shrink-0 place-items-center overflow-hidden rounded-[20px] bg-white shadow-[0_14px_34px_rgba(124,58,237,0.16)] ring-1 ring-violet-100">
            <Image
              src="/images/brand/pwa-512.png"
              alt="نشان رواج"
              width={54}
              height={54}
              priority
              className="h-full w-full object-contain"
            />
          </span>
          <span className="min-w-0 text-right">
            <strong className="block text-[28px] font-black leading-none tracking-tight text-slate-950">رواج</strong>
            <small className="mt-2 block whitespace-nowrap text-[12px] font-extrabold text-slate-500">پنل من</small>
          </span>
        </Link>
      </div>

      <div className="ravaj-sidebar-scroll flex min-h-0 flex-1 flex-col overflow-y-auto px-3.5 pb-4">
        <nav className="space-y-2 pt-1" aria-label="ناوبری داشبورد">
          {primaryItems.map((item) => {
            const active = isActive(pathname, view, item);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={resolveDashboardHref(item.href, workspaceId)}
                onClick={onNavigate}
                className={cn(
                  "group relative flex h-[54px] w-full cursor-pointer items-center gap-2.5 overflow-visible rounded-[18px] px-3 text-right no-underline transition-all duration-300 ease-out",
                  "before:absolute before:inset-y-3 before:right-0 before:w-1 before:rounded-full before:transition-all before:duration-300",
                  active
                    ? "border border-violet-200 bg-violet-100 text-violet-700 shadow-[0_12px_30px_rgba(124,58,237,0.14)] before:bg-violet-600"
                    : "border border-transparent text-slate-500 before:bg-transparent hover:-translate-x-1 hover:border-violet-100 hover:bg-violet-50 hover:text-violet-700 hover:shadow-[0_10px_26px_rgba(124,58,237,0.08)] hover:before:bg-violet-400",
                )}
              >
                <span className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-[14px] transition-all duration-300 ease-out",
                  active
                    ? "bg-white text-violet-700 shadow-sm"
                    : "bg-slate-50 text-slate-500 group-hover:scale-105 group-hover:bg-white group-hover:text-violet-700",
                )}>
                  <Icon className="h-5 w-5" strokeWidth={2.35} />
                </span>
                <span className="text-[14px] font-black">{item.label}</span>
              </Link>
            );
          })}

          {navGroups.map((group) => (
            <ClassicSidebarGroup
              key={group.label}
              group={group}
              pathname={pathname}
              view={view}
              badges={badges}
              workspaceId={workspaceId}
              onNavigate={onNavigate}
            />
          ))}
        </nav>

        <div className="my-3 h-px shrink-0 bg-violet-100/80" />

        <SidebarUtilityGrid
          pathname={pathname}
          view={view}
          workspaceId={workspaceId}
          badges={badges}
          onNavigate={onNavigate}
          onLogout={onLogout}
        />
      </div>
    </aside>
  );
}

function DashboardTopbar({
  pathname,
  view,
  workspaceId,
  onOpenNav,
  onLogout,
}: {
  pathname: string;
  view: string;
  workspaceId: string;
  onOpenNav: (trigger: HTMLButtonElement) => void;
  onLogout: () => void;
}) {
  const router = useRouter();
  const { user } = useCurrentUser();
  const userName = user?.name?.trim() || "رواجی";

  useEffect(() => {
    if (!user) return;
    primeHeaderUserSnapshot({ name: user.name, avatar: user.avatar, plusBadge: user.plusBadge === true });
  }, [user]);
  const [openPanel, setOpenPanel] = useState<"notifications" | "profile" | null>(null);
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);
  const [unreadTotal, setUnreadTotal] = useState(0);
  const [notificationBusyId, setNotificationBusyId] = useState<string | null>(null);
  const [notificationMarkAllBusy, setNotificationMarkAllBusy] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const notificationSignature = useRef<string | null>(null);
  const rootRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = (signal: AbortSignal) => {
      return fetch("/api/me/notifications", { credentials: "include", cache: "no-store", signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("دریافت اعلان‌ها ناموفق بود.");
          return response.json() as Promise<{ notifications?: HeaderNotification[]; unread?: number }>;
        })
        .then((data) => {
          if (!active) return;
          const unreadItems = (data.notifications ?? []).filter((item) => !item.read);
          const count = typeof data.unread === "number" ? data.unread : unreadItems.length;
          const signature = JSON.stringify([count, unreadItems]);
          const previous = notificationSignature.current;
          notificationSignature.current = signature;
          if (previous !== signature) {
            setNotifications(unreadItems);
            setUnreadTotal(count);
            if (previous !== null) window.dispatchEvent(new CustomEvent("ravaj:notifications-sync", { detail: { notifications: unreadItems, unread: count } }));
          }
          setNotificationError("");
        })
        .catch(() => {
          if (active) setNotificationError("دریافت اعلان‌ها ناموفق بود. دوباره تلاش کن.");
        });
    };
    const stop = startHeaderNotificationPolling({ enabled: true, load });
    return () => {
      active = false;
      stop();
    };
  }, []);

  useEffect(() => {
    if (!openPanel) return;
    const close = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (target && rootRef.current?.contains(target)) return;
      setOpenPanel(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenPanel(null);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [openPanel]);

  const unread = unreadTotal;
  const messagesActive = pathname === "/me" && view === "messages";

  const publishNotificationReadState = (items: HeaderNotification[], count: number) => {
    notificationSignature.current = JSON.stringify([count, items]);
    setNotifications(items);
    setUnreadTotal(count);
    window.dispatchEvent(new CustomEvent("ravaj:notifications-sync", {
      detail: { notifications: items, unread: count },
    }));
    window.dispatchEvent(new Event("ravaj:notifications-changed"));
  };

  const markNotificationRead = async (id: string): Promise<boolean> => {
    if (notificationBusyId !== null || notificationMarkAllBusy) return false;
    setNotificationBusyId(id);
    setNotificationError("");
    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ ids: [id] }),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; unread?: number; error?: string; message?: string };
      if (!response.ok || result.ok !== true) throw new Error(result.message || result.error || "خوانده‌کردن اعلان انجام نشد.");
      const next = notifications.filter((item) => item.id !== id);
      publishNotificationReadState(next, typeof result.unread === "number" ? result.unread : Math.max(0, unread - 1));
      return true;
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : "خوانده‌کردن اعلان انجام نشد. دوباره تلاش کن.");
      return false;
    } finally {
      setNotificationBusyId(null);
    }
  };

  const markAllNotificationsRead = async () => {
    if (notificationMarkAllBusy || notificationBusyId !== null || unread === 0) return;
    setNotificationMarkAllBusy(true);
    setNotificationError("");
    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ all: true }),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; unread?: number; error?: string; message?: string };
      if (!response.ok || result.ok !== true) throw new Error(result.message || result.error || "خوانده‌کردن همه اعلان‌ها انجام نشد.");
      publishNotificationReadState([], typeof result.unread === "number" ? result.unread : 0);
    } catch (error) {
      setNotificationError(error instanceof Error ? error.message : "خوانده‌کردن همه اعلان‌ها انجام نشد. دوباره تلاش کن.");
    } finally {
      setNotificationMarkAllBusy(false);
    }
  };

  const openNotification = (item: HeaderNotification) => {
    setOpenPanel(null);
    const href = safeNotificationActionHref(item.targetHref);
    if (href) {
      recordNotificationActionClick(item.id);
      navigateDashboardDestination(href, router.push);
      return;
    }
    navigateDashboardDestination(resolveDashboardHref("/me?view=for-me", workspaceId), router.push);
  };

  return (
    <header ref={rootRef} data-dashboard-topbar className="sticky top-2 z-40 mx-auto w-full max-w-[1560px] px-2 sm:top-4 sm:px-5 md:px-6 xl:px-8">
      <div className="relative rounded-[24px] border border-violet-100/80 bg-white p-2 shadow-[0_14px_46px_rgba(76,29,149,0.07)] sm:rounded-[30px] sm:p-3 sm:shadow-[0_18px_70px_rgba(76,29,149,0.08)]">
        <div className="flex items-center justify-between gap-2 sm:gap-3" dir="rtl">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href={resolveDashboardHref("/me?view=products", workspaceId)}
              className="group relative hidden h-[56px] items-center gap-2.5 overflow-hidden rounded-[22px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] pl-2 pr-4 text-[15px] font-black text-white no-underline shadow-[0_18px_40px_rgba(124,58,237,0.28)] transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_24px_50px_rgba(124,58,237,0.35)] lg:flex"
            >
              <span className="relative z-10">ساخت جدید</span>
              <span className="relative z-10 grid h-10 w-10 place-items-center rounded-[16px] bg-white/20 transition-transform duration-300 group-hover:rotate-90">
                <Plus className="h-5 w-5" strokeWidth={2.7} />
              </span>
            </Link>

            <button
              type="button"
              onClick={(event) => onOpenNav(event.currentTarget)}
              className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 transition hover:bg-violet-100 sm:h-12 sm:w-12 lg:hidden"
              aria-label="باز کردن منو"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>

          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Link
              href={resolveDashboardHref("/me?view=messages", workspaceId)}
              aria-label="گفت‌وگوهای من"
              className={cn(
                "grid h-11 w-11 shrink-0 place-items-center rounded-2xl border shadow-sm transition-all duration-200 no-underline hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 sm:h-12 sm:w-12",
                messagesActive
                  ? "border-violet-200 bg-violet-50 text-violet-700 ring-4 ring-violet-100"
                  : "border-slate-100 bg-slate-50 text-slate-700",
              )}
            >
              <Inbox className="h-5 w-5" />
            </Link>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === "notifications" ? null : "notifications")}
                className={cn(
                  "relative grid h-11 w-11 shrink-0 place-items-center rounded-2xl border shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 sm:h-12 sm:w-12",
                  openPanel === "notifications"
                    ? "border-violet-200 bg-violet-50 text-violet-700 ring-4 ring-violet-100"
                    : "border-slate-100 bg-slate-50 text-slate-700",
                )}
                aria-label="مشاهده اعلان‌ها"
                aria-expanded={openPanel === "notifications"}
              >
                <Bell className="h-5 w-5" />
                {unread > 0 ? (
                  <span className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-black text-white ring-2 ring-white">
                    {unread > 99 ? "۹۹+" : unread.toLocaleString("fa-IR")}
                  </span>
                ) : null}
              </button>

              {openPanel === "notifications" ? (
                <div className="absolute left-0 top-[calc(100%+10px)] z-[9991] w-[min(330px,calc(100vw-24px))] rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)]">
                  <div className="mb-2 flex items-center justify-between gap-2 rounded-[20px] bg-violet-50 p-3">
                    <div className="min-w-0">
                      <p className="text-sm font-black text-slate-800">اعلان‌ها</p>
                      <p className="mt-1 text-[11px] font-bold text-slate-500">
                        {unread > 0 ? `${unread.toLocaleString("fa-IR")} اعلان علامت‌نخورده` : "اعلان علامت‌نخورده‌ای نداری"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void markAllNotificationsRead()}
                      aria-label="علامت‌گذاری همه اعلان‌ها به‌عنوان خوانده‌شده"
                      disabled={notificationMarkAllBusy || notificationBusyId !== null || unread === 0}
                      className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 text-[11px] font-black text-violet-700 transition hover:bg-white focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {notificationMarkAllBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <CheckCheck className="h-3.5 w-3.5" />}
                      علامت‌گذاری همه
                    </button>
                  </div>
                  {notificationError ? <p role="alert" className="mb-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{notificationError}</p> : null}
                  {notifications.length === 0 ? (
                    <p className="rounded-[18px] border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs font-bold text-slate-400">
                      فعلاً اعلان تازه‌ای نداری.
                    </p>
                  ) : (
                    <div className="ravaj-connection-scroll max-h-[360px] space-y-1 overflow-y-auto overscroll-contain">
                      {notifications.slice(0, 8).map((item) => (
                        <div key={item.id} className="group flex items-start gap-2 rounded-[16px] bg-violet-50/50 p-2 transition hover:bg-violet-50">
                          <button
                            type="button"
                            onClick={() => void openNotification(item)}
                            disabled={notificationBusyId === item.id || notificationMarkAllBusy}
                            className="flex min-w-0 flex-1 cursor-pointer items-start gap-2 rounded-xl p-1 text-right focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-600"><Bell className="h-4 w-4" /></span>
                            <span className="min-w-0 flex-1">
                              <span className="line-clamp-1 block text-[13px] font-black text-slate-800">{item.title}</span>
                              {item.body ? <span className="mt-1 line-clamp-2 block text-[11px] font-bold text-slate-500">{item.body}</span> : null}
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void markNotificationRead(item.id)}
                            disabled={notificationBusyId !== null || notificationMarkAllBusy}
                            aria-label={`علامت‌گذاری «${item.title}» به‌عنوان خوانده‌شده`}
                            className="inline-flex min-h-10 shrink-0 cursor-pointer items-center gap-1 self-center rounded-xl border border-violet-100 bg-white px-2 text-[10px] font-black text-violet-700 transition hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            {notificationBusyId === item.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Check className="h-3.5 w-3.5" />}
                            خوانده شد
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <Link
                    href={resolveDashboardHref("/me?view=notifications", workspaceId)}
                    onClick={() => setOpenPanel(null)}
                    className="mt-2 flex min-h-10 items-center justify-center rounded-xl px-3 text-xs font-black text-violet-700 no-underline transition hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100"
                  >
                    مشاهده همه اعلان‌ها
                  </Link>
                </div>
              ) : null}
            </div>

            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenPanel(openPanel === "profile" ? null : "profile")}
                className={cn(
                  "flex h-11 shrink-0 items-center gap-2 rounded-2xl border bg-white px-2 shadow-sm transition-all duration-200 hover:border-violet-200 hover:shadow-[0_14px_30px_rgba(124,58,237,0.10)] sm:h-auto sm:gap-3 sm:rounded-[24px] sm:px-3 sm:py-2",
                  openPanel === "profile" ? "border-violet-200 ring-4 ring-violet-100" : "border-slate-100",
                )}
                aria-label="منوی پروفایل"
                aria-expanded={openPanel === "profile"}
              >
                <ChevronDown className={cn("hidden h-4 w-4 text-slate-400 transition-transform sm:block", openPanel === "profile" && "rotate-180 text-violet-700")} />
                <span className="hidden text-right sm:block">
                  <span className="block max-w-[150px] truncate text-sm font-extrabold text-slate-800">سلام، {userName}</span>
                  <span className="block text-xs font-bold text-slate-400">حساب من</span>
                </span>
                <IdentityAvatar
                  avatar={user?.avatar}
                  name={userName}
                  plusBadge={user?.plusBadge === true}
                  className="h-9 w-9 sm:h-10 sm:w-10"
                  avatarClassName="rounded-2xl text-xs shadow-[0_10px_25px_rgba(124,58,237,0.18)] sm:text-sm"
                />
              </button>

              {openPanel === "profile" ? (
                <div className="absolute left-0 top-[calc(100%+10px)] z-[9991] w-[280px] rounded-[24px] border border-violet-100 bg-white p-2 text-right shadow-[0_24px_70px_rgba(76,29,149,0.18)]">
                  <div className="mb-2 rounded-[20px] bg-violet-50 p-3">
                    <p className="text-sm font-black text-slate-800">{userName}</p>
                    <p className="mt-1 text-xs font-bold text-slate-500">حساب رواج</p>
                  </div>
                  {[
                    { label: "حساب و تنظیمات", href: "/me?view=account", icon: Settings },
                    { label: "هویت و نمایش عمومی", href: "/me/workspaces?view=identity", icon: UserRound },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        href={resolveDashboardHref(item.href, workspaceId)}
                        onClick={() => setOpenPanel(null)}
                        className="flex items-center gap-3 rounded-[18px] px-3 py-3 text-right text-sm font-extrabold text-slate-700 no-underline transition hover:bg-violet-50 hover:text-violet-700"
                      >
                        <span className="grid h-9 w-9 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                          <Icon className="h-4 w-4" />
                        </span>
                        {item.label}
                      </Link>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel(null);
                      onLogout();
                    }}
                    className="mt-2 flex w-full items-center gap-3 rounded-[18px] px-3 py-3 text-right text-sm font-extrabold text-rose-600 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <span className="grid h-9 w-9 place-items-center rounded-2xl bg-rose-50 text-rose-600">
                      <LogOut className="h-4 w-4" />
                    </span>
                    خروج از حساب
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>

        <div className="mt-2 lg:hidden">
          <Link
            href={resolveDashboardHref("/me?view=products", workspaceId)}
            className="flex h-[50px] w-full items-center justify-center gap-3 rounded-[20px] bg-gradient-to-l from-[#6D28D9] via-[#7C3AED] to-[#A855F7] px-5 text-[14px] font-black text-white no-underline shadow-[0_14px_32px_rgba(124,58,237,0.22)]"
          >
            <span>ساخت جدید</span>
            <span className="grid h-9 w-9 place-items-center rounded-[14px] bg-white/20">
              <Plus className="h-5 w-5" strokeWidth={2.7} />
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? (pathname === "/me" ? "for-me" : "");
  const workspaceId = searchParams.get("workspace")?.trim() || "";
  const [mobileOpen, setMobileOpen] = useState(false);
  const resource = useDashboardResource<{ badges?: Record<string, number> }>("/api/me/nav-badges");
  const badges = resource.data?.badges ?? {};
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);
  const lastMobileTriggerRef = useRef<HTMLButtonElement | null>(null);
  const navigationKey = `${pathname}::${view}`;
  const lastNavigationKeyRef = useRef(navigationKey);

  const openMobileMenu = (trigger: HTMLButtonElement) => {
    lastMobileTriggerRef.current = trigger;
    setMobileOpen(true);
  };

  const closeMobileMenu = (restoreFocus = true) => {
    setMobileOpen(false);
    if (restoreFocus) {
      window.requestAnimationFrame(() => lastMobileTriggerRef.current?.focus());
    }
  };

  useLayoutEffect(() => {
    if (lastNavigationKeyRef.current === navigationKey) return;
    lastNavigationKeyRef.current = navigationKey;
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [navigationKey]);

  const refreshBadges = resource.reload;
  useEffect(() => {
    const refresh = () => { void refreshBadges(); };
    window.addEventListener("ravaj:notifications-changed", refresh);
    window.addEventListener("ravaj:notifications-sync", refresh);
    return () => {
      window.removeEventListener("ravaj:notifications-changed", refresh);
      window.removeEventListener("ravaj:notifications-sync", refresh);
    };
  }, [refreshBadges]);

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileMenu();
    };
    window.addEventListener("keydown", onKeyDown);
    window.requestAnimationFrame(() => mobileCloseRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [mobileOpen]);

  async function logout() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
    } finally {
      clearHeaderUserSnapshot();
      window.location.href = "/";
    }
  }

  const mobileMoreActive = !mobilePrimaryItems.some((item) => isActive(pathname, view, item));

  return (
    <div dir="rtl" className="dashboard-shell min-h-screen overflow-x-hidden bg-[#fbf9ff] text-slate-950 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
      <aside className="fixed bottom-0 right-0 top-0 z-50 hidden w-[304px] p-3 lg:block xl:w-[320px]">
        <div className="h-[100dvh] min-h-0 max-h-full">
          <SidebarContent
            pathname={pathname}
            view={view}
            badges={badges}
            workspaceId={workspaceId}
            onLogout={() => void logout()}
          />
        </div>
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="بستن منوی داشبورد"
            onClick={() => closeMobileMenu()}
            className="absolute inset-0 bg-slate-950/30"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="منوی داشبورد"
            className="absolute bottom-0 right-0 top-0 w-[88vw] max-w-[340px] p-3"
          >
            <button
              ref={mobileCloseRef}
              type="button"
              onClick={() => closeMobileMenu()}
              aria-label="بستن منو"
              className="absolute left-6 top-6 z-20 grid h-9 w-9 place-items-center rounded-2xl bg-slate-50 text-slate-600 hover:bg-rose-50 hover:text-rose-500"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent
              pathname={pathname}
              view={view}
              badges={badges}
              workspaceId={workspaceId}
              onNavigate={() => closeMobileMenu(false)}
              onLogout={() => void logout()}
            />
          </aside>
        </div>
      ) : null}

      <div className="lg:pr-[304px] xl:pr-[320px]">
        <DashboardTopbar
          pathname={pathname}
          view={view}
          workspaceId={workspaceId}
          onOpenNav={openMobileMenu}
          onLogout={() => void logout()}
        />

        <div data-navigation-content className="dashboard-content-surface mx-auto w-full max-w-[1560px] min-w-0 px-3 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-8 sm:px-5 sm:pt-10 md:px-6 lg:pb-8 xl:px-8">
          {children}
        </div>
      </div>

      <nav
        aria-label="ناوبری اصلی موبایل"
        className="fixed inset-x-0 bottom-0 z-[60] border-t border-violet-100 bg-white/95 px-2 pb-[max(.4rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-12px_36px_rgba(76,29,149,.10)] lg:hidden"
      >
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, view, item);
            const count = item.badgeKey ? badges[item.badgeKey] ?? 0 : 0;
            return (
              <Link
                key={item.href}
                href={resolveDashboardHref(item.href, workspaceId)}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-black no-underline transition",
                  active ? "bg-violet-50 text-violet-800" : "text-slate-500",
                )}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
                <SidebarCountBadge
                  count={count}
                  variant="solid-violet"
                  className="absolute left-2 top-1 min-w-4 px-1 text-[9px] leading-4"
                />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={(event) => openMobileMenu(event.currentTarget)}
            className={cn(
              "flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-black transition",
              mobileMoreActive || mobileOpen ? "bg-violet-50 text-violet-800" : "text-slate-500",
            )}
          >
            <Menu className="h-5 w-5" />
            <span>بیشتر</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
