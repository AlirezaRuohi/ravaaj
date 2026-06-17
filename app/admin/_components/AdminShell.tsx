"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  Activity,
  Bell,
  ChevronDown,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  Sparkles,
  UserCircle,
  X,
} from "lucide-react";
import { adminRoutes, menuGroups } from "../_lib/admin-config";
import { cn } from "./AdminPrimitives";

const groupMeta: Record<string, { icon: ReactNode; hint: string }> = {
  عملیات: { icon: <Activity className="h-4 w-4" />, hint: "صف، SLA، تصمیم" },
  موجودیت‌ها: { icon: <LayoutDashboard className="h-4 w-4" />, hint: "کاربر، محصول، کمپین" },
  مالی: { icon: <ShieldCheck className="h-4 w-4" />, hint: "پرداخت، Refund، تسویه" },
  "اعتماد و پشتیبانی": { icon: <Bell className="h-4 w-4" />, hint: "شکایت، ریسک، Evidence" },
  رشد: { icon: <Sparkles className="h-4 w-4" />, hint: "لانچ، بنر، ارتباطات" },
  سیستم: { icon: <UserCircle className="h-4 w-4" />, hint: "Audit، RBAC، تنظیمات" },
};

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [compact, setCompact] = useState(false);

  const activeRoute = useMemo(() => {
    const match = adminRoutes.find((route) => pathname === `/admin/${route.slug}` || pathname.startsWith(`/admin/${route.slug}/`));
    return match;
  }, [pathname]);

  return (
    <div dir="rtl" className="admin-surface min-h-screen text-slate-900">
      <div className="lg:flex lg:min-h-screen">
        <DesktopSidebar compact={compact} pathname={pathname} onCompact={() => setCompact((value) => !value)} />

        <div className="min-w-0 flex-1 lg:border-r lg:border-slate-200/70">
          <Topbar activeTitle={activeRoute?.title ?? "داشبورد عملیات"} onMenu={() => setMobileOpen(true)} />
          <main className="mx-auto w-full max-w-[1540px] px-4 py-5 sm:px-5 lg:px-6 xl:px-8">
            {children}
          </main>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button aria-label="بستن منو" className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative mr-auto flex h-full w-[min(88vw,330px)] flex-col overflow-hidden border-r border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 p-4">
              <Brand compact={false} />
              <button onClick={() => setMobileOpen(false)} className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarNav pathname={pathname} compact={false} onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function Topbar({ activeTitle, onMenu }: { activeTitle: string; onMenu: () => void }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/75 bg-white/86 backdrop-blur-xl">
      <div className="flex min-h-[68px] items-center gap-3 px-4 sm:px-5 lg:px-6 xl:px-8">
        <button onClick={onMenu} className="grid h-10 w-10 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-700 shadow-sm lg:hidden">
          <Menu className="h-5 w-5" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-black text-violet-600">Ravaj Admin · Production Mock</p>
          <h1 className="truncate text-base font-black text-slate-950 sm:text-lg">{activeTitle}</h1>
        </div>

        <label className="relative hidden min-w-0 flex-[0_1_460px] md:block">
          <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="h-11 w-full rounded-2xl border border-slate-200 bg-slate-50 pr-10 pl-3 text-sm font-bold outline-none transition focus:border-violet-300 focus:bg-white focus:ring-4 focus:ring-violet-100" placeholder="جستجوی سراسری: user_id، product_id، campaign_id، tracking..." />
        </label>

        <div className="hidden items-center gap-2 xl:flex">
          <span className="inline-flex h-9 items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-black text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Mock API فعال
          </span>
          <span className="inline-flex h-9 items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-3 text-xs font-black text-amber-700">
            بدون DB واقعی
          </span>
        </div>

        <button className="grid h-10 w-10 place-items-center rounded-2xl border border-slate-200 bg-white text-slate-600 shadow-sm">
          <Bell className="h-5 w-5" />
        </button>
        <button className="hidden h-10 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-700 shadow-sm sm:flex">
          <UserCircle className="h-5 w-5 text-violet-700" /> Super Admin
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </button>
      </div>
    </header>
  );
}

function DesktopSidebar({ compact, pathname, onCompact }: { compact: boolean; pathname: string; onCompact: () => void }) {
  return (
    <aside className={cn("sticky top-0 hidden h-screen shrink-0 overflow-hidden border-l border-slate-200/75 bg-white/94 shadow-[0_18px_60px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all lg:flex lg:flex-col", compact ? "w-[84px]" : "w-[284px]")}> 
      <div className="flex h-[78px] items-center justify-between border-b border-slate-100 px-4">
        <Brand compact={compact} />
        {!compact ? <button onClick={onCompact} className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-black text-slate-500">فشرده</button> : null}
      </div>
      <SidebarNav pathname={pathname} compact={compact} />
      <div className="mt-auto border-t border-slate-100 p-3">
        {compact ? (
          <button onClick={onCompact} className="grid h-11 w-full place-items-center rounded-2xl bg-violet-50 text-violet-700"><Menu className="h-5 w-5" /></button>
        ) : (
          <div className="rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-3">
            <p className="text-xs font-black text-violet-700">محیط Mock</p>
            <p className="mt-1 text-[11px] font-bold leading-5 text-slate-500">داده‌ها از Template DB و API mock می‌آیند؛ مسیر اتصال Backend تغییر نمی‌کند.</p>
          </div>
        )}
      </div>
    </aside>
  );
}

function Brand({ compact }: { compact: boolean }) {
  return (
    <Link href="/admin" className="flex min-w-0 items-center gap-3">
      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-700 to-fuchsia-500 text-lg font-black text-white shadow-lg shadow-violet-200">ر</div>
      {!compact ? (
        <div className="min-w-0">
          <p className="text-base font-black text-slate-950">رواج ادمین</p>
          <p className="text-[11px] font-bold text-slate-400">Command Center</p>
        </div>
      ) : null}
    </Link>
  );
}

function SidebarNav({ pathname, compact, onNavigate }: { pathname: string; compact: boolean; onNavigate?: () => void }) {
  return (
    <nav className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
      <Link onClick={onNavigate} href="/admin" className={cn("mb-2 flex h-11 items-center gap-3 rounded-2xl px-3 text-sm font-black transition", pathname === "/admin" ? "bg-violet-700 text-white shadow-lg shadow-violet-100" : "text-slate-700 hover:bg-slate-100")}> 
        <LayoutDashboard className="h-5 w-5 shrink-0" />
        {!compact ? <span>داشبورد عملیات</span> : null}
      </Link>
      {menuGroups.map((group) => {
        const routes = adminRoutes.filter((route) => route.group === group);
        const activeInGroup = routes.some((route) => pathname === `/admin/${route.slug}` || pathname.startsWith(`/admin/${route.slug}/`));
        return (
          <div key={group} className="mb-3">
            {!compact ? (
              <div className="mb-1 flex items-center justify-between px-2">
                <p className={cn("flex items-center gap-2 text-[11px] font-black", activeInGroup ? "text-violet-700" : "text-slate-400")}>{groupMeta[group]?.icon}{group}</p>
                <span className="text-[10px] font-black text-slate-300">{routes.length}</span>
              </div>
            ) : null}
            <div className="space-y-1">
              {routes.map((route) => {
                const href = `/admin/${route.slug}`;
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={route.slug}
                    href={href}
                    onClick={onNavigate}
                    title={route.title}
                    className={cn(
                      "group flex min-h-10 items-center gap-3 rounded-2xl px-3 py-2 text-sm font-black transition",
                      active ? "bg-violet-50 text-violet-800 ring-1 ring-violet-100" : "text-slate-600 hover:bg-slate-50 hover:text-slate-950",
                      compact && "justify-center px-2"
                    )}
                  >
                    <span className={cn("grid h-7 w-7 shrink-0 place-items-center rounded-xl text-[11px]", active ? "bg-violet-700 text-white" : "bg-slate-100 text-slate-500 group-hover:bg-white")}>{route.title.slice(0, 1)}</span>
                    {!compact ? (
                      <span className="min-w-0 flex-1 truncate">{route.title}</span>
                    ) : null}
                    {!compact && route.badge ? <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">{route.badge}</span> : null}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );
}
