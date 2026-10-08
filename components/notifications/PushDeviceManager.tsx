"use client";

import {
  BellRing,
  CheckCircle2,
  CircleOff,
  LoaderCircle,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";
import { showDashboardToast } from "@/components/dashboard/DashboardToast";

type Scope = "user" | "admin";
type Device = {
  id: string;
  deviceName: string;
  status: string;
  generation: number;
  lastSeenAt: string;
  revokedAt: string | null;
  createdAt: string;
  current: boolean;
};
type Payload = {
  configured: boolean;
  publicKey: string | null;
  maxDevices: number;
  devices: Device[];
};

const INSTALLATION_KEY = "rawag.push.installation.v1";

function installationId() {
  try {
    const existing = window.localStorage.getItem(INSTALLATION_KEY);
    if (existing) return existing;
    const value = crypto.randomUUID();
    window.localStorage.setItem(INSTALLATION_KEY, value);
    return value;
  } catch {
    return crypto.randomUUID();
  }
}

function base64Url(bytes: ArrayBuffer | null) {
  if (!bytes) return "";
  const view = new Uint8Array(bytes);
  let binary = "";
  for (const byte of view) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function applicationServerKey(value: string) {
  const padded = value.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((value.length + 3) % 4);
  const raw = atob(padded);
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

function sameApplicationServerKey(current: ArrayBuffer | null, expected: Uint8Array) {
  if (!current) return false;
  const actual = new Uint8Array(current);
  if (actual.length !== expected.length) return false;
  return actual.every((byte, index) => byte === expected[index]);
}

function browserLabel() {
  const ua = navigator.userAgent;
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Firefox\//i.test(ua)
      ? "Firefox"
      : /CriOS|Chrome\//i.test(ua)
        ? "Chrome"
        : /Safari\//i.test(ua)
          ? "Safari"
          : "مرورگر";
  const device = /iPad/i.test(ua)
    ? "iPad"
    : /iPhone/i.test(ua)
      ? "iPhone"
      : /Android.*Mobile|Mobile/i.test(ua)
        ? "موبایل"
        : /Android/i.test(ua)
          ? "تبلت Android"
          : /Macintosh/i.test(ua)
            ? "Mac"
            : /Windows/i.test(ua)
              ? "Windows"
              : "رایانه";
  return device + " · " + browser;
}

function iosDevice() {
  return /iPad|iPhone|iPod/i.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function standaloneMode() {
  const navigatorStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return navigatorStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function PushDeviceManager({ scope }: { scope: Scope }) {
  const base = scope === "admin" ? "/api/admin/push-subscriptions" : "/api/me/push-subscriptions";
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [permission, setPermission] = useState<NotificationPermission>(() => typeof Notification === "undefined" ? "default" : Notification.permission);
  const [supported, setSupported] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  function actionFeedback(tone: "ok" | "error" | "info", message: string) {
    setFeedback({ tone, text: message });
    showDashboardToast({
      type: tone === "ok" ? "success" : tone === "error" ? "error" : "info",
      title: tone === "ok" ? "عملیات دستگاه انجام شد" : tone === "error" ? "عملیات دستگاه انجام نشد" : "راهنمای اعلان دستگاه",
      description: message,
    });
  }
  const [clientInstallationId, setClientInstallationId] = useState("");

  const load = useCallback(async (id: string, options?: { refreshing?: boolean; initial?: boolean }) => {
    if (!id) return;
    if (options?.initial) setLoading(true);
    if (options?.refreshing) setBusy("refresh");
    try {
      const response = await fetch(base + "?installationId=" + encodeURIComponent(id), {
        credentials: "include",
        cache: "no-store",
      });
      const body = await response.json().catch(() => ({})) as Payload & { error?: string };
      if (!response.ok) throw new Error(body.error || "دریافت دستگاه‌های اعلان انجام نشد.");
      setPayload(body);
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "دریافت دستگاه‌های اعلان انجام نشد.",
      });
    } finally {
      setLoading(false);
      if (options?.refreshing) setBusy(null);
    }
  }, [base]);

  useEffect(() => scheduleEffectTask(() => {
    const id = installationId();
    setClientInstallationId(id);
    const pushSupported = window.isSecureContext
      && "serviceWorker" in navigator
      && "PushManager" in window
      && "Notification" in window;
    setSupported(pushSupported);
    setIsIos(iosDevice());
    setStandalone(standaloneMode());
    if (typeof Notification !== "undefined") setPermission(Notification.permission);
    return load(id, { initial: true });
  }), [load]);

  const activeDevices = useMemo(
    () => (payload?.devices ?? []).filter((device) => device.status === "active"),
    [payload?.devices],
  );
  const current = activeDevices.find((device) => device.current);

  async function activate() {
    if (!supported || !payload?.configured || !payload.publicKey || !clientInstallationId) return;
    if (isIos && !standalone) {
      setFeedback({
        tone: "info",
        text: "در iPhone و iPad ابتدا رواج را از Share → Add to Home Screen نصب کن و سپس از همان نسخه اعلان را فعال کن.",
      });
      return;
    }

    setBusy("activate");
    setFeedback(null);
    try {
      const nextPermission = Notification.permission === "granted"
        ? "granted"
        : await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== "granted") {
        throw new Error("اجازه اعلان داده نشد. از تنظیمات سایت در مرورگر، Notifications را روی Allow بگذار و دوباره تلاش کن.");
      }

      const registration = await navigator.serviceWorker.ready;
      const expectedKey = applicationServerKey(payload.publicKey);
      let subscription = await registration.pushManager.getSubscription();
      if (subscription && !sameApplicationServerKey(subscription.options.applicationServerKey, expectedKey)) {
        await subscription.unsubscribe().catch(() => false);
        subscription = null;
      }
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: expectedKey,
        });
      }

      const response = await fetch(base, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          installationId: clientInstallationId,
          endpoint: subscription.endpoint,
          p256dh: base64Url(subscription.getKey("p256dh")),
          auth: base64Url(subscription.getKey("auth")),
          deviceName: browserLabel(),
        }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || body.message || "فعال‌سازی اعلان دستگاه انجام نشد.");
      actionFeedback("ok", body.message || "اعلان این دستگاه فعال شد.");
      window.dispatchEvent(new CustomEvent("ravaj:notification-settings-refresh"));
      await load(clientInstallationId);
    } catch (error) {
      actionFeedback("error", error instanceof Error ? error.message : "فعال‌سازی اعلان دستگاه انجام نشد.");
    } finally {
      setBusy(null);
    }
  }

  async function revoke(device: Device) {
    // Do not call PushSubscription.unsubscribe() here. The browser owns one
    // subscription per service worker and the same endpoint can be linked to
    // more than one identity on this origin. Server-side revoke stays scoped
    // to the current USER or ADMIN account.
    setBusy("revoke:" + device.id);
    setFeedback(null);
    try {
      const response = await fetch(base, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: device.id }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || body.message || "قطع اعلان این دستگاه انجام نشد.");
      actionFeedback("ok", "اعلان این دستگاه قطع شد.");
      window.dispatchEvent(new CustomEvent("ravaj:notification-settings-refresh"));
      await load(clientInstallationId);
    } catch (error) {
      actionFeedback("error", error instanceof Error ? error.message : "قطع اعلان این دستگاه انجام نشد.");
    } finally {
      setBusy(null);
    }
  }

  async function test(device: Device) {
    setBusy("test:" + device.id);
    setFeedback(null);
    try {
      const response = await fetch(base + "/test", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: device.id }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || body.message || "ارسال آزمایشی انجام نشد.");
      actionFeedback("ok", body.message || "اعلان آزمایشی ارسال شد.");
    } catch (error) {
      actionFeedback("error", error instanceof Error ? error.message : "ارسال آزمایشی انجام نشد.");
      await load(clientInstallationId);
    } finally {
      setBusy(null);
    }
  }

  const currentState = loading
    ? {
        tone: "loading" as const,
        title: "در حال بررسی این دستگاه",
        description: "وضعیت مرورگر و اتصال Push بررسی می‌شود.",
      }
    : !supported
      ? {
          tone: "muted" as const,
          title: "این مرورگر پشتیبانی نمی‌کند",
          description: "مرورگر را به‌روز کن یا از مرورگر دیگری که اعلان وب را پشتیبانی می‌کند استفاده کن.",
        }
      : isIos && !standalone
        ? {
            tone: "warning" as const,
            title: "ابتدا رواج را روی صفحه اصلی نصب کن",
            description: "در iPhone و iPad، اعلان وب فقط از نسخه نصب‌شده روی Home Screen قابل فعال‌سازی است.",
          }
        : payload && !payload.configured
          ? {
              tone: "error" as const,
              title: "سرویس اعلان دستگاه آماده نیست",
              description: "در حال حاضر فعال‌سازی دستگاه از سمت رواج ممکن نیست. کمی بعد دوباره تلاش کن.",
            }
          : permission === "denied"
            ? {
                tone: "error" as const,
                title: "اجازه اعلان در مرورگر مسدود است",
                description: "در تنظیمات همین سایت، Notifications را روی Allow بگذار و سپس صفحه را تازه کن.",
              }
            : current
              ? {
                  tone: "success" as const,
                  title: "اعلان روی این دستگاه فعال است",
                  description: "این مرورگر آماده دریافت اعلان‌های این حساب است.",
                }
              : {
                  tone: "ready" as const,
                  title: "اعلان روی این دستگاه هنوز فعال نیست",
                  description: "برای وصل‌کردن این دستگاه، «فعال‌کردن اعلان» را بزن. مرورگر بعد از آن ازت اجازه می‌گیرد.",
                };

  const stateClasses = currentState.tone === "success"
    ? "border-emerald-200 bg-emerald-50"
    : currentState.tone === "error"
      ? "border-rose-200 bg-rose-50"
      : currentState.tone === "warning"
        ? "border-amber-200 bg-amber-50"
        : currentState.tone === "ready"
          ? "border-violet-200 bg-violet-50"
          : "border-slate-200 bg-slate-50";

  return (
    <section className="min-w-0" data-testid="push-device-manager">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h2 className="text-lg font-black text-slate-950">دستگاه‌ها</h2>
          <p className="mt-1 text-sm leading-7 text-slate-500">دستگاه‌هایی را که می‌توانند اعلان‌های این حساب را بگیرند، اینجا مدیریت کن.</p>
        </div>
        <button
          type="button"
          onClick={() => void load(clientInstallationId, { refreshing: true })}
          disabled={!clientInstallationId || Boolean(busy)}
          className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition-colors duration-200 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
        >
          <RefreshCw className={busy === "refresh" ? "h-4 w-4 animate-spin motion-reduce:animate-none" : "h-4 w-4"} />
          به‌روزرسانی
        </button>
      </div>

      {feedback ? (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live={feedback.tone === "error" ? "assertive" : "polite"}
          className={[
            "mt-3 rounded-xl border px-3 py-2.5 text-sm font-bold leading-6",
            feedback.tone === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : feedback.tone === "error"
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-amber-200 bg-amber-50 text-amber-800",
          ].join(" ")}
        >
          {feedback.text}
        </div>
      ) : null}

      <div className={["mt-5 rounded-2xl border p-4 sm:p-5", stateClasses].join(" ")} data-testid="current-device-card">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/80 text-violet-700 shadow-sm">
            {loading
              ? <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" />
              : current
                ? <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                : supported
                  ? <Smartphone className="h-5 w-5" />
                  : <CircleOff className="h-5 w-5 text-slate-500" />}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-black text-slate-900">{currentState.title}</p>
            <p className="mt-1 text-sm leading-7 text-slate-600">{currentState.description}</p>
          </div>

          {!loading && supported && payload?.configured && permission !== "denied" && (!isIos || standalone) ? (
            <button
              type="button"
              onClick={() => void activate()}
              disabled={Boolean(busy)}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-black text-white transition-colors duration-200 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:bg-slate-300 motion-reduce:transition-none"
            >
              {busy === "activate" ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <BellRing className="h-4 w-4" />}
              {current ? "به‌روزرسانی اتصال" : "فعال‌کردن اعلان"}
            </button>
          ) : null}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-black text-slate-900">دستگاه‌های متصل</h3>
        {payload ? (
          <span className="text-xs font-bold text-slate-400">
            {activeDevices.length.toLocaleString("fa-IR")} از {Number(payload.maxDevices ?? 10).toLocaleString("fa-IR")}
          </span>
        ) : null}
      </div>

      {loading ? (
        <div className="mt-3 space-y-2" aria-busy="true" aria-label="در حال دریافت دستگاه‌ها">
          {[0, 1].map((item) => <div key={item} className="h-20 animate-pulse rounded-xl bg-slate-100 motion-reduce:animate-none" />)}
        </div>
      ) : activeDevices.length === 0 ? (
        <div className="mt-3 rounded-xl border border-dashed border-slate-200 px-4 py-6 text-center" data-testid="devices-empty-state">
          <Smartphone className="mx-auto h-6 w-6 text-slate-300" aria-hidden="true" />
          <p className="mt-2 text-sm font-black text-slate-600">هنوز دستگاهی برای دریافت اعلان وصل نشده.</p>
          <p className="mt-1 text-sm leading-6 text-slate-400">برای وصل‌کردن همین دستگاه، از گزینه بالا «فعال‌کردن اعلان» را بزن.</p>
        </div>
      ) : (
        <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200" data-testid="devices-list">
          {activeDevices.map((device) => (
            <article key={device.id} className="flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-violet-700">
                <Smartphone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="break-words text-sm font-black leading-6 text-slate-800">{device.deviceName}</p>
                  {device.current ? (
                    <span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-black text-violet-700">این دستگاه</span>
                  ) : null}
                </div>
                <p className="mt-1 text-xs font-bold text-slate-400">آخرین اتصال: {formatDate(device.lastSeenAt)}</p>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                <button
                  type="button"
                  onClick={() => void test(device)}
                  disabled={Boolean(busy)}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 text-sm font-black text-violet-700 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                >
                  {busy === "test:" + device.id ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Send className="h-4 w-4" />}
                  ارسال آزمایشی
                </button>
                <button
                  type="button"
                  onClick={() => void revoke(device)}
                  disabled={Boolean(busy)}
                  className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-sm font-black text-rose-700 transition-colors duration-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                >
                  {busy === "revoke:" + device.id ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Trash2 className="h-4 w-4" />}
                  قطع اعلان
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
