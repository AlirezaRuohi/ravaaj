"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  Award,
  BarChart3,
  Bell,
  Bookmark,
  Box,
  CalendarCheck,
  CreditCard,
  Gift,
  Heart,
  Home,
  Inbox,
  LayoutGrid,
  LifeBuoy,
  Menu,
  MessageCircle,
  Rocket,
  Settings,
  Sparkles,
  UserRound,
  UsersRound,
  WalletCards,
  X,
  LogOut,
} from "lucide-react";
import WorkspaceSwitcher from "@/components/workspaces/WorkspaceSwitcher";

type DashboardNavItem = {
  label: string;
  href: string;
  view?: string;
  icon: typeof Home;
  badgeKey?: string;
};

type DashboardNavGroup = {
  label: string;
  icon: typeof Home;
  items: DashboardNavItem[];
};

const primaryItems: DashboardNavItem[] = [
  { label: "نمای کلی", href: "/me?view=for-me", view: "for-me", icon: Home },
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
      { label: "همراهی‌های ساخته‌شده", href: "/me?view=campaigns", view: "campaigns", icon: Rocket },
    ],
  },
  {
    label: "پیگیری‌ها",
    icon: Inbox,
    items: [
      { label: "حمایت‌های من", href: "/me?view=supports", view: "supports", icon: Heart },
      { label: "همراهی‌های حمایت‌شده", href: "/me?view=campaign-tracking", view: "campaign-tracking", icon: Rocket, badgeKey: "campaign-tracking" },
      { label: "گفت‌وگوها", href: "/me?view=messages", view: "messages", icon: MessageCircle, badgeKey: "messages" },
      { label: "ذخیره‌شده‌ها", href: "/me?view=saved", view: "saved", icon: Bookmark },
      { label: "دنبال‌شده‌ها", href: "/me?view=following", view: "following", icon: Bell },
      { label: "یادآوری‌ها", href: "/me?view=reminders", view: "reminders", icon: CalendarCheck, badgeKey: "reminders" },
    ],
  },
  {
    label: "رشد",
    icon: BarChart3,
    items: [
      { label: "تحلیل محصولات", href: "/me?view=products", view: "products", icon: BarChart3 },
      { label: "ابزارهای رشد", href: "/me/revenue?view=promotions", icon: Rocket },
      { label: "نشان‌ها و اعتبار", href: "/me?view=badges", view: "badges", icon: Award, badgeKey: "badges" },
    ],
  },
  {
    label: "رواج پلاس",
    icon: Sparkles,
    items: [
      { label: "رواج پلاس و اشتراک", href: "/me/revenue?view=pro", icon: Sparkles },
    ],
  },
  {
    label: "هویت عمومی",
    icon: UserRound,
    items: [
      { label: "هویت و نمایش عمومی", href: "/me/workspaces?view=identity", icon: UserRound },
      { label: "همکاران و دسترسی‌ها", href: "/me/workspaces?view=members", icon: UsersRound },
    ],
  },
  {
    label: "مالی",
    icon: WalletCards,
    items: [
      { label: "کیف پول", href: "/me?view=wallet", view: "wallet", icon: WalletCards, badgeKey: "wallet" },
      { label: "پرداخت‌ها و رسیدها", href: "/me?view=payments", view: "payments", icon: CreditCard, badgeKey: "payments" },
      { label: "پاداش‌ها", href: "/me?view=rewards", view: "rewards", icon: Gift },
    ],
  },
  {
    label: "حساب",
    icon: Settings,
    items: [
      { label: "تنظیمات حساب", href: "/me?view=account", view: "account", icon: Settings },
      { label: "پشتیبانی", href: "/me?view=support", view: "support", icon: LifeBuoy, badgeKey: "support" },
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

function NavItem({
  item,
  pathname,
  view,
  badges,
  onNavigate,
}: {
  item: DashboardNavItem;
  pathname: string;
  view: string;
  badges: Record<string, number>;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;
  const active = isActive(pathname, view, item);
  const count = item.badgeKey ? badges[item.badgeKey] ?? 0 : 0;
  const searchParams = useSearchParams();
  const workspaceId = searchParams.get("workspace")?.trim() || "";
  const resolvedHref = useMemo(
    () => resolveDashboardHref(item.href, workspaceId),
    [item.href, workspaceId],
  );
  return (
    <Link
      href={resolvedHref}
      onClick={onNavigate}
      className={[
        "group flex min-h-11 items-center gap-2.5 rounded-2xl px-3 py-2 text-right text-[13px] font-black no-underline transition",
        active
          ? "bg-violet-100 text-violet-800 shadow-[0_10px_26px_rgba(124,58,237,0.10)]"
          : "text-slate-500 hover:bg-violet-50 hover:text-violet-700",
      ].join(" ")}
    >
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${active ? "bg-white text-violet-700" : "bg-slate-50 text-slate-500 group-hover:bg-white group-hover:text-violet-700"}`}>
        <Icon className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {count > 0 ? <span className="grid min-w-5 place-items-center rounded-full bg-violet-600 px-1.5 py-0.5 text-[10px] text-white">{count.toLocaleString("fa-IR")}</span> : null}
    </Link>
  );
}

function SidebarContent({
  pathname,
  view,
  badges,
  onNavigate,
  onLogout,
}: {
  pathname: string;
  view: string;
  badges: Record<string, number>;
  onNavigate?: () => void;
  onLogout: () => void;
}) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="shrink-0 border-b border-violet-100 px-4 pb-4 pt-5">
        <Link href="/" className="flex items-center gap-3 no-underline">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-700 text-lg font-black text-white shadow-[0_12px_28px_rgba(124,58,237,.2)]">ر</span>
          <span><strong className="block text-lg font-black text-slate-950">رواج</strong><small className="text-[11px] font-bold text-slate-400">داشبورد کاربری</small></span>
        </Link>
        <div className="mt-4"><WorkspaceSwitcher /></div>
      </div>

      <nav className="min-h-0 flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="ناوبری داشبورد">
        <div className="space-y-1">
          {primaryItems.map((item) => <NavItem key={item.href} item={item} pathname={pathname} view={view} badges={badges} onNavigate={onNavigate} />)}
        </div>
        {navGroups.map((group) => {
          const GroupIcon = group.icon;
          return (
            <section key={group.label}>
              <div className="mb-1.5 flex items-center gap-2 px-3 text-[10px] font-black text-slate-400">
                <GroupIcon className="h-3.5 w-3.5" /><span>{group.label}</span>
              </div>
              <div className="space-y-1">
                {group.items.map((item) => <NavItem key={item.href + item.label} item={item} pathname={pathname} view={view} badges={badges} onNavigate={onNavigate} />)}
              </div>
            </section>
          );
        })}
      </nav>

      <div className="shrink-0 border-t border-violet-100 p-3">
        <button type="button" onClick={onLogout} className="flex h-11 w-full items-center gap-2.5 rounded-2xl px-3 text-right text-xs font-black text-rose-600 transition hover:bg-rose-50">
          <LogOut className="h-4 w-4" /> خروج از حساب
        </button>
      </div>
    </div>
  );
}

export function DashboardShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const view = searchParams.get("view") ?? (pathname === "/me" ? "for-me" : "");
  const workspaceId = searchParams.get("workspace")?.trim() || "";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [badges, setBadges] = useState<Record<string, number>>({});
  const mobileCloseRef = useRef<HTMLButtonElement | null>(null);
  const lastMobileTriggerRef = useRef<HTMLButtonElement | null>(null);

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

  const refreshBadges = useMemo(() => {
    return () => {
      fetch("/api/me/nav-badges", { credentials: "include", cache: "no-store" })
        .then(async (response) => response.ok ? response.json() : { badges: {} })
        .then((data: { badges?: Record<string, number> }) => setBadges(data.badges ?? {}))
        .catch(() => setBadges({}));
    };
  }, []);

  useEffect(() => {
    refreshBadges();
    window.addEventListener("ravaj:notifications-changed", refreshBadges);
    window.addEventListener("ravaj:notifications-sync", refreshBadges);
    return () => {
      window.removeEventListener("ravaj:notifications-changed", refreshBadges);
      window.removeEventListener("ravaj:notifications-sync", refreshBadges);
    };
  }, [refreshBadges, pathname, view]);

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

  const mobileMoreActive = !mobilePrimaryItems.some((item) => isActive(pathname, view, item));

  async function logout() {
    try { await fetch("/api/auth/logout", { method: "POST", credentials: "include" }); }
    finally { window.location.href = "/"; }
  }

  // The main /me page already ships the original Rawag dashboard chrome
  // (classic topbar + classic sidebar). Do not wrap it in the newer shell,
  // otherwise users see the duplicate "Dashboard Rawag / overview" header
  // and the workspace switcher instead of the classic dashboard header.
  if (pathname === "/me") return <>{children}</>;

  return (
    <div dir="rtl" className="dashboard-shell min-h-screen overflow-x-hidden bg-[#fbf9ff] text-slate-950 [font-family:var(--font-vazirmatn),var(--font-iransans),Tahoma,sans-serif]">
      <aside className="fixed inset-y-3 right-3 z-40 hidden w-[286px] overflow-hidden rounded-[30px] border border-violet-100 bg-white/95 shadow-[0_24px_80px_rgba(76,29,149,0.10)] backdrop-blur-xl lg:block xl:w-[302px]">
        <SidebarContent pathname={pathname} view={view} badges={badges} onLogout={() => void logout()} />
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden">
          <button
            type="button"
            aria-label="بستن منوی بیشتر"
            onClick={() => closeMobileMenu()}
            className="absolute inset-0 bg-slate-950/30 backdrop-blur-sm"
          />
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="منوی بیشتر داشبورد"
            className="absolute inset-y-0 right-0 w-[min(92vw,340px)] overflow-hidden bg-white pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] shadow-2xl"
          >
            <button
              ref={mobileCloseRef}
              type="button"
              onClick={() => closeMobileMenu()}
              aria-label="بستن منو"
              className="absolute left-3 top-[calc(.75rem+env(safe-area-inset-top))] z-10 grid h-11 w-11 place-items-center rounded-2xl bg-slate-50 text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent
              pathname={pathname}
              view={view}
              badges={badges}
              onNavigate={() => closeMobileMenu(false)}
              onLogout={() => void logout()}
            />
          </aside>
        </div>
      ) : null}

      <div className="lg:pr-[304px] xl:pr-[320px]">
        <header className="sticky top-0 z-30 border-b border-violet-100/80 bg-[#fbf9ff]/90 px-3 py-3 backdrop-blur-xl sm:px-5 lg:px-7">
          <div className="mx-auto flex w-full max-w-[1560px] items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={(event) => openMobileMenu(event.currentTarget)}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700 outline-none focus-visible:ring-2 focus-visible:ring-violet-400 lg:hidden"
                aria-label="باز کردن منوی داشبورد"
                aria-haspopup="dialog"
                aria-expanded={mobileOpen}
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0"><p className="text-[10px] font-black text-violet-500">داشبورد رواج</p><p className="truncate text-sm font-black text-slate-800">{navGroups.flatMap((group) => group.items).concat(primaryItems).find((item) => isActive(pathname, view, item))?.label ?? "داشبورد"}</p></div>
            </div>
            <div className="max-w-[min(62vw,340px)]"><WorkspaceSwitcher compact /></div>
          </div>
        </header>

        <div className="mx-auto w-full max-w-[1560px] min-w-0 px-3 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-4 sm:px-5 md:px-6 lg:pb-8 xl:px-8">
          {children}
        </div>
      </div>

      <nav
        aria-label="ناوبری اصلی موبایل"
        className="fixed inset-x-0 bottom-0 z-[60] border-t border-violet-100 bg-white/95 px-2 pb-[max(.4rem,env(safe-area-inset-bottom))] pt-1.5 shadow-[0_-12px_36px_rgba(76,29,149,.10)] backdrop-blur-xl lg:hidden"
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
                className={[
                  "relative flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-black no-underline outline-none transition focus-visible:ring-2 focus-visible:ring-violet-400",
                  active ? "bg-violet-50 text-violet-800" : "text-slate-500",
                ].join(" ")}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
                {count > 0 ? (
                  <span className="absolute left-2 top-1 grid min-w-4 place-items-center rounded-full bg-violet-700 px-1 text-[9px] leading-4 text-white">
                    {count > 99 ? "۹۹+" : count.toLocaleString("fa-IR")}
                  </span>
                ) : null}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={(event) => openMobileMenu(event.currentTarget)}
            aria-haspopup="dialog"
            aria-expanded={mobileOpen}
            className={[
              "flex min-h-12 flex-col items-center justify-center gap-1 rounded-2xl px-1 text-[10px] font-black outline-none transition focus-visible:ring-2 focus-visible:ring-violet-400",
              mobileMoreActive || mobileOpen ? "bg-violet-50 text-violet-800" : "text-slate-500",
            ].join(" ")}
          >
            <Menu className="h-5 w-5" />
            <span>بیشتر</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
