"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BookOpenText,
  ExternalLink,
  FilePlus2,
  LogOut,
  Menu,
  Newspaper,
  X,
} from "lucide-react";

type AdminIdentity = {
  name?: string;
  email: string;
  role: string;
};

const NAV_ITEMS = [
  { href: "/blog-admin", label: "مقاله‌ها", description: "فهرست و وضعیت انتشار", icon: BookOpenText, exact: true },
  { href: "/blog-admin/new", label: "مقاله جدید", description: "ساخت محتوای تازه", icon: FilePlus2, exact: false },
] as const;

function isActive(pathname: string, href: string, exact: boolean) {
  if (exact) return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function BlogAdminShell({ children, admin }: { children: ReactNode; admin: AdminIdentity }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const displayName = admin.name?.trim() || admin.email;
  const initials = displayName.slice(0, 2).toUpperCase();

  async function logout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      const response = await fetch("/api/admin/auth/logout", {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
      const body = (await response.json().catch(() => null)) as { redirectTo?: string } | null;
      if (!response.ok) throw new Error("BLOG_ADMIN_LOGOUT_FAILED");
      window.location.assign(body?.redirectTo ?? "/");
    } catch {
      setLogoutError("خروج انجام نشد؛ دوباره تلاش کنید.");
      setLoggingOut(false);
    }
  }

  const nav = (
    <nav aria-label="ناوبری مدیریت مجله" className="space-y-2">
      {NAV_ITEMS.map((item) => {
        const active = isActive(pathname, item.href, item.exact);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={() => setMobileOpen(false)}
            className={`group flex items-center gap-3 rounded-2xl border px-3 py-3 transition ${active ? "border-violet-200 bg-violet-50 text-violet-800 shadow-[0_12px_30px_rgba(109,40,217,0.08)]" : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-950"}`}
          >
            <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${active ? "bg-violet-700 text-white" : "bg-white text-slate-500 shadow-sm group-hover:text-violet-700"}`}>
              <Icon className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-black">{item.label}</span>
              <span className="mt-0.5 block text-[11px] font-bold text-slate-400">{item.description}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );

  const sidebarFooter = (
    <div className="space-y-3">
      <Link
        href="/blog"
        target="_blank"
        rel="noreferrer"
        className="flex h-11 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white text-xs font-black text-slate-600 transition hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
      >
        <ExternalLink className="h-4 w-4" /> مشاهده مجله
      </Link>
      <div className="rounded-2xl border border-slate-200 bg-white p-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-950 text-xs font-black text-white">{initials}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-black text-slate-800">{displayName}</p>
            <p className="mt-0.5 truncate text-[10px] font-bold text-slate-400">{admin.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={logout}
          disabled={loggingOut}
          className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-100 text-xs font-black text-slate-600 transition hover:bg-rose-50 hover:text-rose-700 disabled:cursor-wait disabled:opacity-60"
        >
          <LogOut className="h-4 w-4" /> {loggingOut ? "در حال خروج…" : "خروج از مدیریت"}
        </button>
        {logoutError ? <p className="mt-2 text-center text-[10px] font-bold text-rose-600">{logoutError}</p> : null}
      </div>
    </div>
  );

  return (
    <div dir="rtl" className="min-h-dvh bg-[radial-gradient(circle_at_top_right,rgba(124,58,237,0.10),transparent_34%),linear-gradient(180deg,#fbfaff_0%,#f8fafc_52%,#ffffff_100%)] text-slate-900">
      <div className="lg:flex lg:min-h-dvh">
        <aside className="sticky top-0 hidden h-dvh w-[270px] shrink-0 border-l border-violet-100/80 bg-white/90 p-4 backdrop-blur-xl lg:flex lg:flex-col">
          <Link href="/blog-admin" className="mb-6 flex items-center gap-3 rounded-2xl px-1 py-2" aria-label="مدیریت مجله رواج">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-violet-700 via-violet-600 to-amber-400 text-white shadow-[0_14px_35px_rgba(109,40,217,0.22)]">
              <Newspaper className="h-6 w-6" />
            </span>
            <span className="min-w-0">
              <strong className="block text-base font-black text-slate-950">مدیریت مجله رواج</strong>
              <span className="mt-1 block text-[10px] font-black text-violet-500">پنل مستقل محتوا</span>
            </span>
          </Link>
          {nav}
          <div className="mt-auto pt-5">{sidebarFooter}</div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-40 border-b border-violet-100/80 bg-white/90 backdrop-blur-xl">
            <div className="flex min-h-[68px] items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="grid h-11 w-11 place-items-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden"
                aria-label="باز کردن منوی مدیریت مجله"
              >
                <Menu className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-black text-violet-500">مجله رواج</p>
                <h1 className="truncate text-sm font-black text-slate-950 sm:text-base">مرکز مدیریت محتوا</h1>
              </div>
              <span className="mr-auto hidden rounded-full border border-violet-100 bg-violet-50 px-3 py-1.5 text-[10px] font-black text-violet-700 sm:inline-flex">مستقل از پنل اصلی</span>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1500px] px-4 py-5 sm:px-6 lg:px-8 lg:py-7">{children}</main>
        </div>
      </div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-[80] lg:hidden" role="dialog" aria-modal="true" aria-label="منوی مدیریت مجله">
          <button type="button" aria-label="بستن منو" onClick={() => setMobileOpen(false)} className="absolute inset-0 bg-slate-950/30 backdrop-blur-[2px]" />
          <aside className="absolute inset-y-0 right-0 flex w-[min(88vw,340px)] flex-col border-l border-violet-100 bg-[#fbfaff] p-4 shadow-[0_28px_80px_rgba(15,23,42,0.20)]">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-violet-700 text-white"><Newspaper className="h-5 w-5" /></span>
                <div><p className="text-sm font-black text-slate-950">مدیریت مجله</p><p className="text-[10px] font-bold text-slate-400">پنل مستقل محتوا</p></div>
              </div>
              <button type="button" onClick={() => setMobileOpen(false)} aria-label="بستن منو" className="grid h-10 w-10 place-items-center rounded-xl bg-white text-slate-500"><X className="h-5 w-5" /></button>
            </div>
            {nav}
            <div className="mt-auto pt-5">{sidebarFooter}</div>
          </aside>
        </div>
      ) : null}
    </div>
  );
}
