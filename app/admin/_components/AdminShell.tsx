"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentType, ReactNode } from "react";
import { useEffect, useId, useMemo, useState } from "react";
import {
  Activity,
  Archive,
  BarChart3,
  CalendarDays,
  BookOpenText,
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FileText,
  Flag,
  Image,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  Lightbulb,
  LockKeyhole,
  LogOut,
  Megaphone,
  Menu,
  MessageSquare,
  Package,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Tags,
  TrendingUp,
  UserCog,
  Users,
  WalletCards,
  X,
} from "lucide-react";
import { adminRoutes, menuGroups, type AdminRouteConfig } from "../_lib/admin-config";
import { cn } from "./AdminPrimitives";
import { AdminNotificationBell } from "./AdminNotificationBell";

type IconComponent = ComponentType<{ className?: string }>;

const groupMeta: Record<string, { icon: IconComponent; hint: string }> = {
  عملیات: { icon: Activity, hint: "صف و تصمیم" },
  موجودیت‌ها: { icon: LayoutDashboard, hint: "محتوا و کاربران" },
  مالی: { icon: CreditCard, hint: "پرداخت و تسویه" },
  "اعتماد و پشتیبانی": { icon: ShieldAlert, hint: "ریسک و پشتیبانی" },
  رشد: { icon: TrendingUp, hint: "رشد و ارتباطات" },
  سیستم: { icon: Settings, hint: "دسترسی و Audit" },
};

const routeIcons: Record<string, IconComponent> = {
  "backups": Archive,
  "deletion-archive": Archive,
  monitoring: ShieldAlert,
  "system-status": Activity,
  queues: Activity,
  products: Package,
  articles: BookOpenText,
  "product-edits": FileText,
  media: Image,
  needs: Lightbulb,
  ideas: Lightbulb,
  campaigns: Megaphone,
  users: Users,
  organizations: Building2,
  "creator-verifications": ShieldCheck,
  comments: MessageSquare,
  signals: Activity,
  messages: MessageSquare,
  tickets: LifeBuoy,
  inbox: Inbox,
  services: CalendarDays,
  complaints: ShieldAlert,
  evidence: LockKeyhole,
  risks: Flag,
  payments: CreditCard,
  "payment-gateways": CreditCard,
  "rawag-plus": TrendingUp,
  "manual-payments": WalletCards,
  refunds: CreditCard,
  settlements: WalletCards,
  reconciliation: BarChart3,
  ledger: WalletCards,
  communications: Megaphone,
  badges: ShieldCheck,
  tags: Tags,
  banners: Image,
  today: LayoutDashboard,
  "weekly-discovery": TrendingUp,
  promotions: TrendingUp,
  "referral-links": Users,
  approvals: ShieldCheck,
  audit: FileText,
  "sensitive-logs": LockKeyhole,
  roles: Users,
  admins: UserCog,
  settings: Settings,
  reports: BarChart3,
  incidents: ShieldAlert,
};

function RouteGlyph({ route, className = "h-4 w-4" }: { route: AdminRouteConfig; className?: string }) {
  const Icon = routeIcons[route.slug] ?? FileText;
  return <Icon className={className} />;
}

export function AdminShell({ children, admin, allowedSlugs }: { children: ReactNode; admin: { name?: string; email: string; role: string }; allowedSlugs: string[] }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [inboxUnread, setInboxUnread] = useState(0);

  useEffect(() => {
    if (!allowedSlugs.includes("inbox")) return;
    const controller = new AbortController();
    fetch("/api/admin/inbox/summary", { credentials: "include", headers: { Accept: "application/json" }, signal: controller.signal })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { unread?: unknown } | null) => {
        if (payload && typeof payload.unread === "number" && Number.isFinite(payload.unread)) {
          setInboxUnread(Math.max(0, Math.floor(payload.unread)));
        }
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [allowedSlugs, pathname]);

  const visibleRoutes = useMemo(() => {
    const base = adminRoutes.filter((route) => allowedSlugs.includes(route.slug));
    if (allowedSlugs.includes("users") || allowedSlugs.includes("promotions") || allowedSlugs.includes("communications")) {
      base.push({ slug: "referral-links", entity: "users", title: "لینک‌های دعوت", singular: "لینک دعوت", description: "ساخت لینک استاندارد، آمار بازدید و ثبت‌نام و دعوت‌نامه شخصی سازندگان", group: "رشد" });
    }
    if (allowedSlugs.includes("inbox")) {
      base.push({
        slug: "inbox",
        entity: "tickets",
        title: "صندوق پیام‌ها",
        singular: "پیام",
        description: "پیام‌های فرم تماس کاربران، وضعیت پیگیری، یادداشت داخلی و پاسخ ایمیلی با تأیید مدیر",
        group: "اعتماد و پشتیبانی",
        badge: inboxUnread > 0 ? inboxUnread.toLocaleString("fa-IR") : undefined,
      });
    }
    return base;
  }, [allowedSlugs, inboxUnread]);
  const activeRoute = useMemo(
    () => visibleRoutes.find((route) => pathname === `/admin/${route.slug}` || pathname.startsWith(`/admin/${route.slug}/`)),
    [pathname, visibleRoutes],
  );

  useEffect(() => {
    if (!mobileOpen) return;
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen]);

  return (
    <div dir="rtl" className="admin-surface min-h-dvh text-slate-900">
      <a href="#admin-main" className="admin-skip-link">پرش به محتوای اصلی</a>
      <div className="lg:flex lg:min-h-dvh">
        <DesktopSidebar compact={compact} pathname={pathname} routes={visibleRoutes} onCompact={() => setCompact((value) => !value)} />

        <div className="min-w-0 flex-1">
          <Topbar activeRoute={activeRoute} admin={admin} routes={visibleRoutes} onMenu={() => setMobileOpen(true)} />
          <main id="admin-main" tabIndex={-1} className="mx-auto w-full min-w-0 max-w-[1520px] px-3 py-5 sm:px-5 lg:px-7 lg:py-6 2xl:px-8">
            {children}
          </main>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true" aria-label="منوی مدیریت">
          <button aria-label="بستن منو" className="absolute inset-0 bg-slate-950/[0.28] backdrop-blur-[3px]" onClick={() => setMobileOpen(false)} />
          <aside className="admin-mobile-drawer admin-mobile-sidebar absolute inset-y-0 right-0 flex w-[min(88vw,340px)] flex-col overflow-hidden border-l border-violet-100 bg-white text-slate-900 shadow-[0_28px_80px_rgba(76,29,149,0.18)]">
            <div className="flex min-h-[72px] items-center justify-between border-b border-violet-100/80 px-4">
              <Brand compact={false} />
              <button type="button" aria-label="بستن منو" onClick={() => setMobileOpen(false)} className="grid h-11 w-11 place-items-center rounded-xl text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-700">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="border-b border-violet-100/80 p-3"><AdminQuickSearch routes={visibleRoutes} /></div>
            <SidebarNav pathname={pathname} compact={false} routes={visibleRoutes} onNavigate={() => setMobileOpen(false)} />
            <div className="mt-auto border-t border-white/10 p-3">
              <AdminLogoutButton />
            </div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function Topbar({ activeRoute, admin, routes, onMenu }: { activeRoute?: AdminRouteConfig; admin: { name?: string; email: string; role: string }; routes: AdminRouteConfig[]; onMenu: () => void }) {
  const activeGroup = activeRoute?.group ?? "عملیات";
  const displayName = admin.name?.trim() || admin.email;
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <header className="admin-topbar sticky top-0 z-40 border-b border-violet-100/80 bg-white">
      <div className="flex min-h-[64px] items-center gap-3 px-4 sm:px-5 lg:px-7 2xl:px-8">
        <button type="button" aria-label="باز کردن منوی مدیریت" onClick={onMenu} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 transition-colors hover:bg-slate-50 lg:hidden">
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 shrink-0 sm:min-w-[180px]">
          <p className="text-[11px] font-bold text-slate-400">{activeGroup}</p>
          <p className="truncate text-sm font-black text-slate-950 sm:text-base">{activeRoute?.title ?? "مرکز عملیات"}</p>
        </div>

        <div className="hidden min-w-0 flex-1 justify-center md:flex">
          <AdminQuickSearch routes={routes} />
        </div>

        <AdminNotificationBell />

        <Link href="/admin/account" className="admin-user-chip flex min-w-0 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-2 py-1.5 shadow-[0_10px_28px_rgba(109,40,217,0.07)] transition hover:border-violet-200 hover:bg-violet-50/40" aria-label="حساب ادمین و تغییر رمز">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-violet-700 to-violet-500 text-xs font-black text-white shadow-[0_8px_20px_rgba(109,40,217,0.22)]" aria-hidden="true">{initials}</span>
          <div className="hidden min-w-0 sm:block">
            <p className="max-w-[160px] truncate text-xs font-black text-slate-800">{displayName}</p>
            <p className="mt-0.5 text-[10px] font-bold text-slate-400">{admin.role}</p>
          </div>
        </Link>
      </div>
    </header>
  );
}

function AdminQuickSearch({ routes }: { routes: AdminRouteConfig[] }) {
  const resultListId = useId();
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const normalized = query.trim().toLocaleLowerCase("fa");
  const matches = useMemo(() => {
    if (!normalized) return [];
    return routes.filter((route) => [route.title, route.description, route.group, route.badge ?? ""].join(" ").toLocaleLowerCase("fa").includes(normalized)).slice(0, 6);
  }, [normalized, routes]);

  function goToFirst() {
    const first = matches[0];
    if (first) window.location.assign(`/admin/${first.slug}`);
  }

  return (
    <div className="relative w-full max-w-[520px]" onFocus={() => setFocused(true)} onBlur={() => window.setTimeout(() => setFocused(false), 120)}>
      <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        type="search"
        role="combobox"
        autoComplete="off"
        onKeyDown={(event) => { if (event.key === "Enter") goToFirst(); if (event.key === "Escape") setQuery(""); }}
        className="admin-nav-search"
        placeholder="جستجو در بخش‌های پنل…"
        aria-label="جستجو در بخش‌های پنل ادمین"
        aria-controls={resultListId}
        aria-expanded={focused && Boolean(normalized)}
      />
      {focused && normalized ? (
        <div id={resultListId} className="admin-scrollbar absolute inset-x-0 top-[calc(100%+8px)] z-50 max-h-[min(24rem,calc(100dvh-10rem))] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-[0_24px_70px_rgba(15,23,42,0.16)]">
          {matches.length ? matches.map((route) => (
            <Link key={route.slug} href={`/admin/${route.slug}`} onClick={() => setQuery("")} className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-2.5 text-right transition-colors hover:bg-slate-50">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 transition-colors group-hover:bg-violet-100 group-hover:text-violet-700"><RouteGlyph route={route} /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-black text-slate-800">{route.title}</span>
                <span className="mt-0.5 block truncate text-[11px] font-bold text-slate-400">{route.group}</span>
              </span>
              <ChevronLeft className="h-4 w-4 shrink-0 text-slate-300" />
            </Link>
          )) : (
            <div className="px-3 py-5 text-center text-xs font-bold text-slate-500">بخشی با این عبارت پیدا نشد.</div>
          )}
        </div>
      ) : null}
    </div>
  );
}

function DesktopSidebar({ compact, pathname, routes, onCompact }: { compact: boolean; pathname: string; routes: AdminRouteConfig[]; onCompact: () => void }) {
  return (
    <aside className={cn("admin-sidebar sticky top-0 hidden h-dvh shrink-0 overflow-hidden border-l border-violet-100 bg-white text-slate-900 lg:flex lg:flex-col", compact ? "w-[76px]" : "w-[272px]")}> 
      <div className={cn("flex min-h-[72px] items-center border-b border-violet-100/80", compact ? "justify-center px-2" : "justify-between px-4")}>
        <Brand compact={compact} />
        {!compact ? (
          <button type="button" onClick={onCompact} aria-label="فشرده کردن منو" data-tooltip="فشرده کردن منو" data-tooltip-instant="true" className="grid h-11 w-11 place-items-center rounded-xl text-slate-400 transition-colors hover:bg-violet-50 hover:text-violet-700">
            <ChevronRight className="h-5 w-5" />
          </button>
        ) : null}
      </div>
      <SidebarNav pathname={pathname} compact={compact} routes={routes} />
      <div className="mt-auto space-y-2 border-t border-violet-100/80 p-3">
        {compact ? (
          <button type="button" onClick={onCompact} aria-label="باز کردن منو" data-tooltip="باز کردن منو" data-tooltip-instant="true" className="grid h-11 w-full place-items-center rounded-xl text-slate-500 transition-colors hover:bg-violet-50 hover:text-violet-700"><ChevronLeft className="h-5 w-5" /></button>
        ) : null}
        <AdminLogoutButton compact={compact} />
      </div>
    </aside>
  );
}

function Brand({ compact }: { compact: boolean }) {
  return (
    <Link href="/admin" aria-label="صفحه اصلی پنل ادمین" className={cn("flex min-w-0 items-center", compact ? "justify-center" : "gap-3")}>
      <span className="admin-brand-mark grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[#6D28D9] via-[#7A2CF1] to-[#F2B52A] text-base font-black text-white shadow-[0_12px_28px_rgba(109,40,217,0.22)]">ر</span>
      {!compact ? (
        <span className="min-w-0">
          <span className="block text-sm font-black text-slate-950">مدیریت رواج</span>
          <span className="mt-0.5 block text-[10px] font-bold text-slate-400">پنل عملیات و کنترل</span>
        </span>
      ) : null}
    </Link>
  );
}

function SidebarNav({ pathname, compact, routes, onNavigate }: { pathname: string; compact: boolean; routes: AdminRouteConfig[]; onNavigate?: () => void }) {
  const [groupOverrides, setGroupOverrides] = useState<Record<string, boolean>>({});

  return (
    <nav className="admin-sidebar-nav min-h-0 flex-1 overflow-y-auto px-2.5 py-3" aria-label="ناوبری پنل مدیریت">
      <Link
        onClick={onNavigate}
        href="/admin"
        aria-current={pathname === "/admin" ? "page" : undefined}
        data-tooltip={compact ? "مرکز عملیات" : undefined}
        data-tooltip-instant={compact ? "true" : undefined}
        aria-label={compact ? "مرکز عملیات" : undefined}
        className={cn("mb-3 flex min-h-11 items-center rounded-xl text-sm font-black transition-colors", compact ? "justify-center px-2" : "gap-3 px-3", pathname === "/admin" ? "bg-gradient-to-l from-violet-700 to-violet-600 text-white shadow-[0_12px_28px_rgba(109,40,217,0.20)]" : "text-slate-600 hover:bg-violet-50 hover:text-violet-800")}
      >
        <LayoutDashboard className="h-5 w-5 shrink-0" />
        {!compact ? <span>مرکز عملیات</span> : null}
      </Link>

      {menuGroups.map((group, groupIndex) => {
        const groupRoutes = routes.filter((route) => route.group === group);
        if (!groupRoutes.length) return null;
        const MetaIcon = groupMeta[group]?.icon ?? FileText;
        const activeInGroup = groupRoutes.some((route) => pathname === `/admin/${route.slug}` || pathname.startsWith(`/admin/${route.slug}/`));
        const expanded = compact || activeInGroup || (groupOverrides[group] ?? group === "عملیات");
        return (
          <div key={group} className={cn("pb-2", groupIndex > 0 && "border-t border-violet-100/70 pt-2")}>
            {!compact ? (
              <button
                type="button"
                aria-expanded={expanded}
                disabled={activeInGroup}
                onClick={() => setGroupOverrides((current) => ({ ...current, [group]: !expanded }))}
                className={cn("mb-1 flex min-h-11 w-full items-center gap-2 rounded-xl px-2.5 text-right transition-colors hover:bg-violet-50 disabled:cursor-default", activeInGroup ? "text-violet-700" : "text-slate-400 hover:text-slate-600")}
              >
                <MetaIcon className="h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 flex-1 text-[10px] font-black uppercase tracking-wide">{group}</span>
                <span className="text-[10px] font-bold text-slate-400">{groupRoutes.length}</span>
                <ChevronDown className={cn("h-3.5 w-3.5 shrink-0 transition-transform duration-150", expanded && "rotate-180")} />
              </button>
            ) : null}
            {expanded ? (
              <div className="space-y-1">
                {groupRoutes.map((route) => {
                  const href = `/admin/${route.slug}`;
                  const active = pathname === href || pathname.startsWith(`${href}/`);
                  return (
                    <Link
                      key={route.slug}
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      data-tooltip={compact ? route.title : undefined}
                      data-tooltip-instant={compact ? "true" : undefined}
                      aria-label={compact ? route.title : undefined}
                      className={cn(
                        "group relative flex min-h-11 items-center rounded-xl text-sm font-bold transition-colors",
                        compact ? "justify-center px-2" : "gap-3 px-3",
                        active ? "bg-violet-50/70 text-violet-800" : "text-slate-600 hover:bg-[#FBFAFF] hover:text-violet-800",
                      )}
                    >
                      <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-lg transition-colors", active ? "bg-white text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-400 group-hover:text-violet-600")}><RouteGlyph route={route} /></span>
                      {!compact ? <span className="min-w-0 flex-1 truncate">{route.title}</span> : null}
                      {!compact && route.badge ? <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-black text-amber-700 ring-1 ring-amber-100">{route.badge}</span> : null}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </nav>
  );
}

function AdminLogoutButton({ compact = false }: { compact?: boolean }) {
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");

  async function handleLogout() {
    if (status === "loading") return;
    setStatus("loading");
    try {
      const response = await fetch("/api/admin/auth/logout", { method: "POST", credentials: "include", headers: { Accept: "application/json" } });
      const payload = (await response.json().catch(() => null)) as { redirectTo?: string } | null;
      if (!response.ok) throw new Error("ADMIN_LOGOUT_FAILED");
      window.location.assign(payload?.redirectTo ?? "/");
    } catch {
      setStatus("error");
    }
  }

  const label = status === "loading" ? "در حال خروج…" : status === "error" ? "تلاش دوباره" : "خروج از حساب";
  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={status === "loading"}
      data-tooltip={compact ? label : undefined}
      data-tooltip-instant={compact ? "true" : undefined}
      aria-label={label}
      className={cn("flex h-11 w-full items-center rounded-xl text-sm font-black text-rose-600 transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 disabled:cursor-wait disabled:opacity-60", compact ? "justify-center px-2" : "gap-3 px-3")}
    >
      <LogOut className="h-5 w-5 shrink-0" />
      {!compact ? <span className="min-w-0 flex-1 truncate text-right">{label}</span> : null}
    </button>
  );
}
