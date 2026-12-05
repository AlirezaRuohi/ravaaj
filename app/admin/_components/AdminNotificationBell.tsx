"use client";

import Link from "next/link";
import { Bell, CheckCheck, LoaderCircle, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

type AdminNotification = { id: string; type: string; title: string; body: string; targetHref: string; read: boolean; createdAt: string };

function safeHref(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/admin";
}
function faDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "short", timeStyle: "short" }).format(date);
}

export function AdminNotificationBell() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<AdminNotification[]>([]);
  const [unread, setUnread] = useState(0);
  const [fraudAlerts, setFraudAlerts] = useState(0);
  const pending = unread + fraudAlerts;
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const response = await fetch("/api/admin/notifications?limit=12", { cache: "no-store", credentials: "include" });
      if (!response.ok) return;
      const payload = await response.json() as { notifications?: AdminNotification[]; unread?: number; fraudAlerts?: number };
      setItems(Array.isArray(payload.notifications) ? payload.notifications : []);
      setUnread(typeof payload.unread === "number" ? payload.unread : 0);
      setFraudAlerts(typeof payload.fraudAlerts === "number" ? payload.fraudAlerts : 0);
    } catch {
      // Keep the last known state until the next successful refresh.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [load]);
  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent) => { if (!rootRef.current?.contains(event.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const mark = async (ids?: string[]) => {
    const selected = ids ? new Set(ids) : null;
    setItems((current) => current.map((item) => (!selected || selected.has(item.id)) ? { ...item, read: true } : item));
    if (!selected) setUnread(0);
    else setUnread((current) => Math.max(0, current - items.filter((item) => selected.has(item.id) && !item.read).length));
    const response = await fetch("/api/admin/notifications", {
      method: "POST", credentials: "include", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(selected ? { ids } : { all: true }),
    });
    if (!response.ok) void load();
  };

  return (
    <div ref={rootRef} className="relative mr-auto">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-label={pending ? `اعلان‌های مدیریتی · ${pending.toLocaleString("fa-IR")} مورد در انتظار` : "اعلان‌های مدیریتی"} aria-expanded={open} className="relative grid h-11 w-11 place-items-center rounded-xl border border-violet-100 bg-white text-slate-600 transition hover:bg-violet-50 hover:text-violet-700">
        <Bell className="h-5 w-5" />
        {pending > 0 ? <span className="absolute -left-1 -top-1 min-w-5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-black text-white">{Math.min(pending, 99).toLocaleString("fa-IR")}</span> : null}
      </button>
      {open ? (
        <div className="absolute left-0 top-[calc(100%+10px)] z-50 w-[min(92vw,390px)] overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-[0_24px_70px_rgba(30,20,70,.18)]">
          <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3">
            <div className="min-w-0 flex-1"><p className="text-sm font-black text-slate-900">اعلان‌های مدیریتی</p><p className="mt-0.5 text-[10px] font-bold text-slate-400">{unread.toLocaleString("fa-IR")} نخوانده</p></div>
            {unread ? <button type="button" onClick={() => void mark()} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-violet-50 px-2.5 text-[10px] font-black text-violet-700"><CheckCheck className="h-3.5 w-3.5" /> همه خوانده شد</button> : null}
            <button type="button" onClick={() => setOpen(false)} aria-label="بستن اعلان‌ها" className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-50 hover:text-slate-700"><X className="h-4 w-4" /></button>
          </div>
          <div className="max-h-[min(28rem,70dvh)] overflow-y-auto p-2">
            {loading ? <div className="grid place-items-center py-10 text-violet-600"><LoaderCircle className="h-5 w-5 animate-spin" /></div> : null}
            {fraudAlerts ? (
              <Link href="/admin/monitoring?tab=alerts" onClick={() => setOpen(false)}
                className="mb-1 block rounded-xl border border-amber-200 bg-amber-50 px-3 py-3 text-xs font-black text-amber-900">
                {fraudAlerts.toLocaleString("fa-IR")} هشدار رأی‌گیری در انتظار بررسی
              </Link>
            ) : null}
            {!loading && !items.length && !fraudAlerts ? <p className="px-3 py-10 text-center text-xs font-bold text-slate-400">فعلاً اعلان مدیریتی تازه‌ای نداری.</p> : null}
            {items.map((item) => (
              <Link key={item.id} href={safeHref(item.targetHref)} onClick={() => { setOpen(false); if (!item.read) void mark([item.id]); }} className={`mb-1 block rounded-xl border px-3 py-3 text-right transition ${item.read ? "border-transparent bg-white hover:bg-slate-50" : "border-violet-100 bg-violet-50/60 hover:bg-violet-50"}`}>
                <span className="flex items-start gap-2">
                  {!item.read ? <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-rose-500" /> : null}
                  <span className="min-w-0"><span className="block text-xs font-black leading-6 text-slate-900">{item.title}</span><span className="mt-1 line-clamp-2 block text-[11px] font-bold leading-5 text-slate-500">{item.body}</span><span className="mt-1.5 block text-[9px] font-bold text-slate-400">{faDate(item.createdAt)}</span></span>
                </span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
