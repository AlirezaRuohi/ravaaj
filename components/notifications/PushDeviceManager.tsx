"use client";

import {
  BellOff,
  CheckCircle2,
  CircleAlert,
  Laptop,
  LoaderCircle,
  RefreshCw,
  Send,
  Smartphone,
  Trash2,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { scheduleEffectTask } from "@/lib/hooks/scheduleEffectTask";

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
  return `${device} · ${browser}`;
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
  const [permission, setPermission] = useState<NotificationPermission>(
    () => typeof Notification === "undefined" ? "default" : Notification.permission,
  );
  const [supported, setSupported] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [clientInstallationId, setClientInstallationId] = useState("");

  const load = useCallback(async (id: string) => {
    setLoading(true);
    try {
      const response = await fetch(`${base}?installationId=${encodeURIComponent(id)}`, {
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
    return load(id);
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
        text: "در iPhone و iPad ابتدا رواج را از Share → Add to Home Screen نصب کن و از نسخه نصب‌شده دوباره این دکمه را بزن.",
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
        throw new Error("اجازه اعلان داده نشد. از تنظیمات همین سایت در مرورگر، Notifications را روی Allow بگذار.");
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

      setFeedback({ tone: "ok", text: body.message || "اعلان این دستگاه فعال شد." });
      window.dispatchEvent(new CustomEvent("ravaj:notification-settings-refresh"));
      await load(clientInstallationId);
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "فعال‌سازی اعلان دستگاه انجام نشد.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function revoke(device: Device) {
    // Do not call PushSubscription.unsubscribe() here. A browser subscription can
    // be linked to more than one identity on this origin; server revoke stays scoped.
    setBusy(`revoke:${device.id}`);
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
      setFeedback({ tone: "ok", text: "اعلان این دستگاه قطع شد." });
      window.dispatchEvent(new CustomEvent("ravaj:notification-settings-refresh"));
      await load(clientInstallationId);
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "قطع اعلان این دستگاه انجام نشد.",
      });
    } finally {
      setBusy(null);
    }
  }

  async function sendTest(device: Device) {
    setBusy(`test:${device.id}`);
    setFeedback(null);
    try {
      const response = await fetch(`${base}/test`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: device.id }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || body.message || "ارسال آزمایشی انجام نشد.");
      setFeedback({ tone: "ok", text: body.message || "اعلان آزمایشی ارسال شد." });
    } catch (error) {
      setFeedback({
        tone: "error",
        text: error instanceof Error ? error.message : "ارسال آزمایشی انجام نشد.",
      });
      await load(clientInstallationId);
    } finally {
      setBusy(null);
    }
  }

  const state = loading
    ? {
        tone: "neutral" as const,
        title: "درحال بررسی این دستگاه",
        description: "وضعیت اجازه مرورگر و اتصال حساب درحال دریافت است.",
        action: null,
      }
    : !supported
      ? {
          tone: "neutral" as const,
          title: "این مرورگر سازگار نیست",
          description: "برای اعلان دستگاه از مرورگر به‌روز و محیط امن استفاده کن.",
          action: null,
        }
      : isIos && !standalone
        ? {
            tone: "warning" as const,
            title: "ابتدا رواج را نصب کن",
            description: "در iPhone و iPad، رواج را از Share → Add to Home Screen نصب کن و از نسخه نصب‌شده برگرد.",
            action: null,
          }
        : payload && !payload.configured
          ? {
              tone: "warning" as const,
              title: "سرویس اعلان فعلاً آماده نیست",
              description: "تنظیم سمت رواج کامل نیست؛ کمی بعد دوباره وضعیت را بررسی کن.",
              action: null,
            }
          : permission === "denied"
            ? {
                tone: "danger" as const,
                title: "اجازه اعلان مسدود است",
                description: "در تنظیمات همین سایت در مرورگر، Notifications را روی Allow بگذار و دوباره برگرد.",
                action: null,
              }
            : current
              ? {
                  tone: "success" as const,
                  title: "اعلان روی این دستگاه فعال است",
                  description: "این مرورگر به حساب فعلی وصل است و می‌تواند اعلان‌های مجاز را دریافت کند.",
                  action: "activate" as const,
                }
              : {
                  tone: "neutral" as const,
                  title: "این دستگاه هنوز فعال نشده",
                  description: "فعال‌سازی فقط با کلیک تو شروع می‌شود و در صورت نیاز مرورگر اجازه اعلان را می‌پرسد.",
                  action: "activate" as const,
                };

  const toneClass = state.tone === "success"
    ? "border-emerald-200 bg-emerald-50/60"
    : state.tone === "danger"
      ? "border-rose-200 bg-rose-50/60"
      : state.tone === "warning"
        ? "border-amber-200 bg-amber-50/60"
        : "border-slate-200 bg-slate-50/60";
  const toneIcon = state.tone === "success"
    ? <CheckCircle2 className="h-5 w-5 text-emerald-700" />
    : state.tone === "danger"
      ? <BellOff className="h-5 w-5 text-rose-700" />
      : state.tone === "warning"
        ? <CircleAlert className="h-5 w-5 text-amber-700" />
        : <Laptop className="h-5 w-5 text-slate-600" />;

  return (
    <div className="min-w-0" data-testid="push-device-manager">
      {feedback ? (
        <div
          role={feedback.tone === "error" ? "alert" : "status"}
          aria-live={feedback.tone === "error" ? "assertive" : "polite"}
          aria-atomic="true"
          className={[
            "mb-3 rounded-xl border px-3 py-2.5 text-sm font-medium leading-6",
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

      <section className={`rounded-2xl border p-4 sm:p-5 ${toneClass}`} aria-labelledby="current-push-device-title">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white shadow-sm" aria-hidden="true">
            {loading ? <LoaderCircle className="h-5 w-5 animate-spin text-slate-500 motion-reduce:animate-none" /> : toneIcon}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-slate-500">این دستگاه</p>
            <h3 id="current-push-device-title" className="mt-1 text-base font-bold text-slate-900">{state.title}</h3>
            <p className="mt-1 text-sm font-normal leading-7 text-slate-600">{state.description}</p>
            {current ? (
              <p className="mt-1 break-words text-xs font-medium text-slate-500">{current.deviceName}</p>
            ) : null}
          </div>

          {state.action === "activate" ? (
            <button
              type="button"
              onClick={() => void activate()}
              disabled={
                loading
                || !supported
                || !payload?.configured
                || permission === "denied"
                || Boolean(busy)
                || (isIos && !standalone)
              }
              className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 text-sm font-bold text-white transition-colors duration-200 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 motion-reduce:transition-none sm:w-auto"
            >
              {busy === "activate" ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Smartphone className="h-4 w-4" />}
              {current ? "به‌روزرسانی اتصال" : "فعال‌کردن اعلان"}
            </button>
          ) : null}
        </div>
      </section>

      <section className="mt-5" aria-labelledby="push-device-list-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 id="push-device-list-title" className="text-base font-bold text-slate-900">دستگاه‌های متصل</h3>
            <p className="mt-1 text-sm font-normal leading-6 text-slate-500">
              {payload ? `حداکثر ${Number(payload.maxDevices ?? 10).toLocaleString("fa-IR")} دستگاه فعال برای این حساب` : "فهرست اتصال‌های فعال حساب"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void load(clientInstallationId)}
            disabled={!clientInstallationId || Boolean(busy) || loading}
            className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-600 transition-colors duration-200 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />
            به‌روزرسانی
          </button>
        </div>

        {loading && !payload ? (
          <div className="space-y-2 pt-3" aria-busy="true">
            {[0, 1].map((item) => (
              <div key={item} className="h-20 animate-pulse rounded-xl bg-slate-50 motion-reduce:animate-none" />
            ))}
          </div>
        ) : activeDevices.length === 0 ? (
          <div className="py-8 text-center">
            <Smartphone className="mx-auto h-7 w-7 text-slate-300" aria-hidden="true" />
            <p className="mt-2 text-sm font-semibold text-slate-600">هنوز دستگاه فعالی به این حساب وصل نیست.</p>
            <p className="mt-1 text-sm font-normal leading-6 text-slate-500">از بخش «این دستگاه» می‌توانی اتصال را شروع کنی.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {activeDevices.map((device) => (
              <article key={device.id} className="flex min-w-0 flex-col gap-3 py-4 sm:flex-row sm:items-center">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-slate-50 text-violet-700">
                  <Smartphone className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="break-words text-sm font-bold leading-6 text-slate-800">{device.deviceName}</p>
                    {device.current ? (
                      <span className="rounded-full bg-violet-50 px-2 py-1 text-[10px] font-bold text-violet-700">این دستگاه</span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-500">آخرین اتصال: {formatDate(device.lastSeenAt)}</p>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => void sendTest(device)}
                    disabled={Boolean(busy)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-violet-200 bg-white px-3 text-xs font-bold text-violet-700 transition-colors duration-200 hover:bg-violet-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {busy === `test:${device.id}` ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Send className="h-4 w-4" />}
                    ارسال آزمایشی
                  </button>
                  <button
                    type="button"
                    onClick={() => void revoke(device)}
                    disabled={Boolean(busy)}
                    className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 text-xs font-bold text-rose-700 transition-colors duration-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none"
                  >
                    {busy === `revoke:${device.id}` ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : <Trash2 className="h-4 w-4" />}
                    قطع اعلان
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
