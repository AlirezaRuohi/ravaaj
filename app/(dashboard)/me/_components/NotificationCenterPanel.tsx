"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import {
  Bell,
  Box,
  CalendarRange,
  Check,
  CheckCheck,
  ExternalLink,
  Heart,
  LoaderCircle,
  Mail,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import { ModalPortal } from "@/components/dashboard/ModalPortal";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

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

type NotificationSettings = {
  productUpdates: boolean;
  weeklyDigest: boolean;
  launchStatus: boolean;
  emailAlerts: boolean;
  publicProfile: boolean;
};

type NotificationCapabilities = {
  verifiedEmail: boolean;
  verifiedPhone: boolean;
};

const DEFAULT_SETTINGS: NotificationSettings = {
  productUpdates: true,
  weeklyDigest: true,
  launchStatus: true,
  emailAlerts: false,
  publicProfile: true,
};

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

function safeTargetHref(value: string | null | undefined) {
  const href = value?.trim();
  return href && href.startsWith("/") && !href.startsWith("//") ? href : null;
}

function publishNotificationState(items: NotificationItem[]) {
  const unreadItems = items.filter((item) => !item.read);
  window.dispatchEvent(new CustomEvent("ravaj:notifications-sync", {
    detail: { notifications: unreadItems, unread: unreadItems.length },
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

  const applyReadState = (ids?: string[]) => {
    const idSet = ids ? new Set(ids) : null;
    const next = items.map((item) => (
      !item.read && (!idSet || idSet.has(item.id))
        ? { ...item, read: true }
        : item
    ));
    setItems(next);
    setUnread(next.filter((item) => !item.read).length);
    publishNotificationState(next);
  };

  const markRead = async (id: string) => {
    const current = items.find((item) => item.id === id);
    if (!current || current.read || busyId === id) return;

    const previous = items;
    setBusyId(id);
    applyReadState([id]);
    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: [id] }),
      });
      if (!response.ok) throw new Error("mark read failed");
    } catch {
      setItems(previous);
      setUnread(previous.filter((item) => !item.read).length);
      publishNotificationState(previous);
      setError("ثبت وضعیت خوانده‌شدن انجام نشد. دوباره تلاش کن.");
    } finally {
      setBusyId(null);
    }
  };

  const openNotification = (item: NotificationItem) => {
    setSelected(item.read ? item : { ...item, read: true });
    if (!item.read) void markRead(item.id);
  };

  const markAllRead = async () => {
    if (markAllBusy || unread === 0) return;
    const previous = items;
    setMarkAllBusy(true);
    applyReadState();
    try {
      const response = await fetch("/api/me/notifications", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      if (!response.ok) throw new Error("mark all failed");
    } catch {
      setItems(previous);
      setUnread(previous.filter((item) => !item.read).length);
      publishNotificationState(previous);
      setError("خوانده‌کردن همه اعلان‌ها انجام نشد.");
    } finally {
      setMarkAllBusy(false);
    }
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
              ["unread", "نخوانده"],
              ["read", "خوانده‌شده"],
            ] as Array<[NotificationFilter, string]>).map(([value, label]) => (
              <button
                key={value}
                type="button"
                onClick={() => setFilter(value)}
                className={cn(
                  "h-10 rounded-2xl px-4 text-xs font-black transition",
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
              {unread.toLocaleString("fa-IR")} نخوانده
            </span>
            <button
              type="button"
              onClick={() => void markAllRead()}
              disabled={markAllBusy || unread === 0}
              className="inline-flex h-10 items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 text-xs font-black text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {markAllBusy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CheckCheck className="h-4 w-4" />}
              همه خوانده شد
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
              <div key={item} className="h-24 animate-pulse rounded-[22px] bg-slate-100" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-14 text-center">
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-3xl bg-violet-50 text-violet-500">
              <Bell className="h-6 w-6" />
            </span>
            <p className="mt-4 text-sm font-black text-slate-700">
              {filter === "unread" ? "اعلان نخوانده‌ای نداری." : filter === "read" ? "هنوز اعلان خوانده‌شده‌ای نداری." : "هنوز اعلانی برایت ثبت نشده."}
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
                  className="flex min-w-0 flex-1 items-start gap-3 text-right"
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
                    className="mt-1 inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-violet-100 bg-white px-2.5 text-[10px] font-black text-violet-700 transition hover:bg-violet-50 disabled:opacity-50"
                  >
                    {busyId === item.id ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
                    خوانده شد
                  </button>
                ) : (
                  <span className="mt-1 shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-black text-slate-500">
                    خوانده‌شده
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {selected ? (
        <ModalPortal>
          <div
            className="fixed inset-0 z-[130] grid place-items-center bg-slate-950/40 px-4 py-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notification-detail-title"
            onClick={() => setSelected(null)}
          >
            <section
              className="dashboard-panel-enter w-full max-w-[560px] rounded-[30px] border border-violet-100 bg-white p-5 text-right shadow-[0_30px_100px_rgba(30,20,70,.22)] sm:p-6"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-100 text-violet-700">
                    <Bell className="h-5 w-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[11px] font-black text-violet-700">اعلان رواج</p>
                    <h2 id="notification-detail-title" className="mt-1 text-xl font-black leading-8 text-slate-950">
                      {selected.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  aria-label="بستن جزئیات اعلان"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-slate-50 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {selected.body ? (
                <p className="mt-5 whitespace-pre-wrap rounded-2xl bg-slate-50 p-4 text-sm font-bold leading-8 text-slate-600">
                  {selected.body}
                </p>
              ) : null}

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-slate-400">
                <span>{faDate(selected.createdAt)}</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-600">
                  <CheckCheck className="h-4 w-4" />
                  خوانده‌شده
                </span>
              </div>

              {safeTargetHref(selected.targetHref) ? (
                <Link
                  href={safeTargetHref(selected.targetHref)!}
                  className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white no-underline transition hover:bg-violet-800"
                >
                  رفتن به بخش مرتبط
                  <ExternalLink className="h-4 w-4" />
                </Link>
              ) : null}
            </section>
          </div>
        </ModalPortal>
      ) : null}
    </div>
  );
}

export function NotificationSettingsDashboardPanel() {
  const [settings, setSettings] = useState<NotificationSettings>(DEFAULT_SETTINGS);
  const [capabilities, setCapabilities] = useState<NotificationCapabilities>({ verifiedEmail: false, verifiedPhone: false });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<keyof NotificationSettings | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => scheduleEffectTask(async () => {
    try {
      const response = await fetch("/api/me/notification-settings", {
        credentials: "include",
        cache: "no-store",
      });
      if (!response.ok) throw new Error("settings request failed");
      const data = await response.json() as {
        settings?: NotificationSettings;
        capabilities?: NotificationCapabilities;
      };
      setSettings(data.settings ?? DEFAULT_SETTINGS);
      setCapabilities(data.capabilities ?? { verifiedEmail: false, verifiedPhone: false });
    } catch {
      setFeedback({ type: "error", text: "دریافت تنظیمات اعلان انجام نشد." });
    } finally {
      setLoading(false);
    }
  }), []);

  const updateSetting = async (key: keyof NotificationSettings) => {
    if (busy || key === "publicProfile") return;
    const previous = settings;
    const next = { ...settings, [key]: !settings[key] };
    setSettings(next);
    setBusy(key);
    setFeedback(null);

    try {
      const response = await fetch("/api/me/notification-settings", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ [key]: next[key] }),
      });
      const data = await response.json().catch(() => ({})) as {
        settings?: NotificationSettings;
        message?: string;
      };
      if (!response.ok) throw new Error(data.message || "ذخیره تنظیمات انجام نشد.");
      setSettings(data.settings ?? next);
      setFeedback({ type: "success", text: data.message || "تنظیمات اعلان ذخیره شد." });
    } catch (error) {
      setSettings(previous);
      setFeedback({
        type: "error",
        text: error instanceof Error ? error.message : "ذخیره تنظیمات انجام نشد.",
      });
    } finally {
      setBusy(null);
    }
  };

  const rows: Array<{
    key: keyof NotificationSettings;
    title: string;
    description: string;
    icon: LucideIcon;
    disabled?: boolean;
  }> = [
    {
      key: "emailAlerts",
      title: "هشدار ایمیلی",
      description: capabilities.verifiedEmail
        ? "اعلان‌های امنیتی و مالی مهم را روی ایمیل تأییدشده دریافت کن."
        : "برای فعال‌کردن هشدار ایمیلی، ابتدا ایمیل حسابت را تأیید کن.",
      icon: Mail,
      disabled: !capabilities.verifiedEmail,
    },
    {
      key: "productUpdates",
      title: "آپدیت محصول‌ها و نیازها",
      description: "بازخوردها، تغییر وضعیت و اتفاق‌های مهم محصول‌ها و نیازها را دریافت کن.",
      icon: Box,
    },
    {
      key: "weeklyDigest",
      title: "خلاصه هفتگی",
      description: "هفته‌ای یک جمع‌بندی از اعلان‌ها و تعامل‌های مهم دریافت کن.",
      icon: CalendarRange,
    },
    {
      key: "launchStatus",
      title: "وضعیت همراهی‌ها",
      description: "گزارش پیشرفت همراهی‌ها، کمپین‌ها و پاداش‌ها را دریافت کن.",
      icon: Heart,
    },
  ];

  return (
    <div className="dashboard-panel-enter space-y-5">
      <NotificationPageHeader
        title="تنظیمات اعلان"
        subtitle="مشخص کن چه نوع اعلان‌هایی برایت ساخته شوند و هشدارهای مهم را از چه کانالی دریافت کنی."
        icon={Settings}
      />

      <section className="dashboard-card p-4 sm:p-5">
        {feedback ? (
          <div
            role="status"
            className={cn(
              "mb-4 rounded-2xl border px-4 py-3 text-xs font-bold",
              feedback.type === "success"
                ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                : "border-rose-100 bg-rose-50 text-rose-600",
            )}
          >
            {feedback.text}
          </div>
        ) : null}

        {loading ? (
          <div className="grid gap-3">
            {[0, 1, 2, 3].map((item) => <div key={item} className="h-24 animate-pulse rounded-[22px] bg-slate-100" />)}
          </div>
        ) : (
          <div className="grid gap-3">
            {rows.map((row) => {
              const Icon = row.icon;
              const checked = settings[row.key];
              const rowBusy = busy === row.key;
              return (
                <div
                  key={row.key}
                  className={cn(
                    "flex items-center gap-4 rounded-[22px] border p-4 transition",
                    row.disabled ? "border-slate-100 bg-slate-50/70" : "border-slate-100 bg-white hover:border-violet-100",
                  )}
                >
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-black text-slate-900">{row.title}</p>
                    <p className="mt-1 text-xs font-bold leading-6 text-slate-500">{row.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    aria-label={row.title}
                    disabled={row.disabled || Boolean(busy)}
                    onClick={() => void updateSetting(row.key)}
                    className={cn(
                      "relative h-8 w-14 shrink-0 rounded-full p-1 transition focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-45",
                      checked ? "bg-violet-700" : "bg-slate-200",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-6 w-6 place-items-center rounded-full bg-white shadow-sm transition-transform",
                        checked ? "-translate-x-6" : "translate-x-0",
                      )}
                    >
                      {rowBusy ? <LoaderCircle className="h-3.5 w-3.5 animate-spin text-violet-700" /> : null}
                    </span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
