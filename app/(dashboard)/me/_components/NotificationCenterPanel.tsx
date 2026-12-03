"use client";

import { dashboardFetch as fetch } from "@/lib/dashboard/client-request";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import {
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  LoaderCircle,
  X,
  type LucideIcon,
} from "lucide-react";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";
import { NotificationSettingsV2Panel } from "@/components/notifications/NotificationSettingsV2Panel";
import { safeNotificationActionHref } from "@/lib/notifications/action-href";
import { recordNotificationActionClick } from "@/lib/notifications/observation-client";

type NotificationItem = {
  id: string;
  type: string;
  actorName: string | null;
  title: string;
  body: string | null;
  entityType: "product" | "need" | "campaign" | null;
  entitySlug: string | null;
  discussionId: string | null;
  targetHref: string | null;
  read: boolean;
  createdAt: string;
};

type NotificationPayload = {
  notifications?: NotificationItem[];
  unread?: number;
  loggedIn?: boolean;
};

type NotificationFilter = "all" | "unread" | "read";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function faDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("fa-IR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function publishNotificationState(items: NotificationItem[], unread: number) {
  const unreadItems = items.filter((item) => !item.read);
  window.dispatchEvent(new CustomEvent("ravaj:notifications-sync", {
    detail: { notifications: unreadItems, unread },
  }));
  window.dispatchEvent(new Event("ravaj:notifications-changed"));
}

function NotificationPageHeader({
  title,
  subtitle,
  icon: Icon,
}: {
  title: string;
  subtitle: string;
  icon: LucideIcon;
}) {
  return (
    <section className="dashboard-card dashboard-panel-enter overflow-hidden p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0 text-right">
          <p className="text-xs font-black text-violet-700">مرکز اعلان‌های رواج</p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">{title}</h1>
          <p className="mt-2 max-w-3xl text-sm font-bold leading-7 text-slate-500">{subtitle}</p>
        </div>
      </div>
    </section>
  );
}

export function NotificationsDashboardPanel() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [filter, setFilter] = useState<NotificationFilter>("all");
  const [selected, setSelected] = useState<NotificationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [markAllBusy, setMarkAllBusy] = useState(false);
  const [detailHeading, setDetailHeading] = useState<HTMLHeadingElement | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      const response = await fetch("/api/me/notifications?scope=all", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("notification list request failed");
      const data = await response.json() as NotificationPayload;
      const nextItems = Array.isArray(data.notifications) ? data.notifications : [];
      setItems(nextItems);
      setUnread(typeof data.unread === "number" ? data.unread : nextItems.filter((item) => !item.read).length);
    } catch {
      setError("دریافت اعلان‌ها انجام نشد. دوباره تلاش کن.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => scheduleEffectTask(load), [load]);

  const filteredItems = useMemo(() => {
    if (filter === "unread") return items.filter((item) => !item.read);
    if (filter === "read") return items.filter((item) => item.read);
    return items;
  }, [filter, items]);

  const detailId = selected?.id;
  const selectedRead = detailId ? items.find((item) => item.id === detailId)?.read ?? selected?.read : false;
  const actionHref = safeNotificationActionHref(selected?.targetHref);
  useEffect(() => {
    if (!detailId || !detailHeading || typeof IntersectionObserver === "undefined") return;
    let visible = false;
    let sent = false;
    let timeout: number | undefined;
    const update = () => {
      window.clearTimeout(timeout);
      if (sent || !visible || document.visibilityState !== "visible") return;
      timeout = window.setTimeout(() => {
        if (document.visibilityState !== "visible" || !visible || !detailHeading.isConnected) return;
        sent = true;
        void globalThis.fetch("/api/me/notifications", {
          method: "POST",
          credentials: "include",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "detail-opened", notificationId: detailId }),
        }).catch(() => {});
      }, 750);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = Boolean(entry?.isIntersecting && entry.intersectionRatio >= 0.5);
      update();
    }, { threshold: 0.5 });
    observer.observe(detailHeading);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearTimeout(timeout);
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
    };
  }, [detailId, detailHeading]);

  const applyReadState = (ids: string[] | undefined, unreadCount: number | undefined) => {
    const idSet = ids ? new Set(ids) : null;
    const next = items.map((item) => (
      !item.read && (!idSet || idSet.has(item.id))
        ? { ...item, read: true }
        : item
    ));
    setItems(next);
    const count = typeof unreadCount === "number" ? unreadCount : next.filter((item) => !item.read).length;
    setUnread(count);
    publishNotificationState(next, count);
  };

  const markRead = async (id: string) => {
    const current = items.find((item) => item.id === id);
    if (!current || current.read || busyId !== null || markAllBusy) return;
    setBusyId(id);
    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; unread?: number; message?: string; error?: string };
      if (!response.ok || result.ok !== true) throw new Error(result.message || result.error || "ثبت خوانده‌شدن انجام نشد.");
      applyReadState([id], result.unread);
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "ثبت وضعیت خوانده‌شدن انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "علامت‌گذاری اعلان انجام نشد", description: reason });
    } finally { setBusyId(null); }
  };

  const openNotification = (item: NotificationItem) => {
    setSelected(item);
  };

  const markAllRead = async () => {
    if (markAllBusy || busyId !== null || unread === 0) return;
    setMarkAllBusy(true);
    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST", credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      const result = await response.json().catch(() => ({})) as { ok?: boolean; unread?: number; message?: string; error?: string };
      if (!response.ok || result.ok !== true) throw new Error(result.message || result.error || "خوانده‌کردن همه اعلان‌ها انجام نشد.");
      applyReadState(undefined, result.unread);
      showDashboardToast({ type: "success", title: "همه اعلان‌ها به‌عنوان خوانده‌شده علامت خوردند" });
    } catch (cause) {
      const reason = cause instanceof Error ? cause.message : "خوانده‌کردن همه اعلان‌ها انجام نشد.";
      setError(reason);
      showDashboardToast({ type: "error", title: "خوانده‌کردن اعلان‌ها ناموفق بود", description: reason });
    } finally { setMarkAllBusy(false); }
  };

  const handleInlineRead = (event: MouseEvent<HTMLButtonElement>, item: NotificationItem) => {
    event.stopPropagation();
    void markRead(item.id);
  };

  return (
    <div className="dashboard-panel-enter space-y-5">
      <NotificationPageHeader
        title="اعلان‌ها"
        subtitle="همه پیام‌های مهم حساب، پرداخت‌ها، گفت‌وگوها و فعالیت‌های رواج را یک‌جا ببین."
        icon={Bell}
      />

      <section className="dashboard-card overflow-hidden p-4 sm:p-5">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            {([
              ["all", "همه"],
              ["unread", "علامت‌نخورده"],
              ["read", "علامت‌خورده"],
            ] as Array<[NotificationFilter, string]>).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  "min-h-11 cursor-pointer rounded-2xl px-4 text-xs font-black transition-all duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none",
                  filter === value
                    ? "bg-violet-700 text-white shadow-[0_10px_24px_rgba(124,58,237,.18)]"
                    : "bg-slate-50 text-slate-600 hover:bg-violet-50 hover:text-violet-700",
                )}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-rose-50 px-3 py-1.5 text-[11px] font-black text-rose-600">
              {unread.toLocaleString("fa-IR")} علامت‌نخورده
            </span>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={markAllBusy || unread === 0}
              className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 text-xs font-black text-violet-700 transition-all duration-200 hover:border-violet-200 hover:bg-violet-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-45 motion-reduce:transition-none motion-reduce:active:scale-100"
            >
              {markAllBusy ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <CheckCheck className="h-4 w-4" />}
              علامت‌گذاری همه به‌عنوان خوانده‌شده
            </button>
          </div>
        </div>

        {error ? (
          <div role="alert" className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600">
            {error}
          </div>
        ) : null}

        {loading ? (
          <div className="grid gap-3 py-5">
            {[0, 1, 2, 3].map((item) => (
              <div key={item} className="h-24 animate-pulse motion-reduce:animate-none rounded-[22px] bg-slate-100" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-3xl bg-violet-50 text-violet-500">
              <Bell className="h-6 w-6" />
            </span>
            <p className="mt-4 text-sm font-black text-slate-700">
              {filter === "unread" ? "اعلان علامت‌نخورده‌ای نداری." : filter === "read" ? "هنوز اعلانی به‌عنوان خوانده‌شده علامت نخورده." : "فعلاً اعلانی نداری."}
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-3">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                className={cn(
                  "group flex items-start gap-3 rounded-[24px] border px-3 py-4 shadow-[0_3px_12px_rgba(76,29,149,.025)] transition-all duration-200 sm:px-4",
                  item.read
                    ? "border-slate-100 bg-white hover:-translate-y-px hover:border-violet-100 hover:bg-violet-50/20"
                    : "border-violet-100 bg-violet-50/55 hover:-translate-y-px hover:border-violet-200 hover:bg-violet-50/75",
                )}
              >
                <button
                  type="button"
                  onClick={() => openNotification(item)}
                  className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-start gap-3 rounded-2xl text-right transition-colors duration-200 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
                >
                  <span className={cn(
                    "mt-0.5 grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition",
                    item.read ? "bg-slate-100 text-slate-500" : "bg-violet-100 text-violet-700",
                  )}>
                    <Bell className="h-5 w-5" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      {!item.read ? <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-rose-500" /> : null}
                      <span className="text-sm font-black text-slate-900 group-hover:text-violet-700">{item.title}</span>
                    </span>
                    {item.body ? <span className="mt-1 line-clamp-2 block text-xs font-bold leading-6 text-slate-500">{item.body}</span> : null}
                    <span className="mt-2 block text-[10px] font-bold text-slate-400">{faDate(item.createdAt)}</span>
                  </span>
                </button>

                {!item.read ? (
                  <button
                    type="button"
                    onClick={(event) => handleInlineRead(event, item)}
                    disabled={busyId === item.id}
                    className="mt-1 inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-100 bg-white px-3 text-[10px] font-black text-violet-700 transition-all duration-200 hover:border-violet-200 hover:bg-violet-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100"
                  >
                    {busyId === item.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Check className="h-3.5 w-3.5" />}
                    علامت‌گذاری به‌عنوان خوانده‌شده
                  </button>
                ) : (
                  <span className="mt-1 shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">
                    علامت‌خورده به‌عنوان خوانده‌شده
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {selected ? (
        <ModalPortal onClose={() => setSelected(null)}>
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="notification-detail-title"
              className="dashboard-panel-enter flex max-h-[calc(100dvh-2rem)] min-h-0 w-full max-w-[560px] flex-col overflow-hidden rounded-[30px] border border-violet-100 bg-white p-5 text-right shadow-[0_30px_100px_rgba(30,20,70,.22)] sm:p-6"
              onClick={(event) => event.stopPropagation()}
              onKeyDown={(event) => { if (event.key === "Escape") setSelected(null); }}
            >
              <div className="flex shrink-0 items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
                    <Bell className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-violet-700">اعلان رواج</p>
                    <h2 ref={setDetailHeading} id="notification-detail-title" className="mt-1 text-xl font-black leading-8 text-slate-950">
                      {selected.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="بستن جزئیات اعلان"
                  className="grid h-11 w-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-slate-50 text-slate-500 transition-colors duration-200 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 motion-reduce:transition-none"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div data-testid="notification-detail-scroll" className="mt-5 min-h-0 overflow-y-auto overscroll-contain touch-pan-y">
              {selected.body ? (
                <p className="whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-sm font-bold leading-8 text-slate-600 [overflow-wrap:anywhere]">
                  {selected.body}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-400">
                <span>{faDate(selected.createdAt)}</span>
                {selectedRead ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700">
                    <CheckCheck className="h-4 w-4" aria-hidden="true" />
                    علامت‌خورده به‌عنوان خوانده‌شده
                  </span>
                ) : (
                  <button type="button" onClick={() => void markRead(selected.id)} disabled={busyId !== null || markAllBusy}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-violet-700 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:opacity-50">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    علامت‌گذاری به‌عنوان خوانده‌شده
                  </button>
                )}
              </div>

              {actionHref ? (
                <Link
                  href={actionHref}
                  onClick={() => recordNotificationActionClick(selected.id)}
                  onAuxClick={(event) => { if (event.button === 1) recordNotificationActionClick(selected.id); }}
                  className="mt-5 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white no-underline transition-colors duration-200 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 motion-reduce:transition-none"
                >
                  رفتن به بخش مرتبط
                  <ExternalLink className="h-4 w-4" />
                </Link>
              ) : null}
              </div>
            </section>
        </ModalPortal>
      ) : null}
    </div>
  );
}

export function NotificationSettingsDashboardPanel() {
  return (
    <div className="dashboard-panel-enter min-w-0 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <NotificationSettingsV2Panel />
    </div>
  );
}
