"use client";

import { BellRing, CheckCircle2, LoaderCircle, RefreshCw, Send, Smartphone, Trash2 } from "lucide-react";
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
  const browser = /Edg\//i.test(ua) ? "Edge" : /Firefox\//i.test(ua) ? "Firefox" : /CriOS|Chrome\//i.test(ua) ? "Chrome" : /Safari\//i.test(ua) ? "Safari" : "مرورگر";
  const device = /iPad/i.test(ua) ? "iPad" : /iPhone/i.test(ua) ? "iPhone" : /Android.*Mobile|Mobile/i.test(ua) ? "موبایل" : /Android/i.test(ua) ? "تبلت Android" : /Macintosh/i.test(ua) ? "Mac" : /Windows/i.test(ua) ? "Windows" : "رایانه";
  return `${device} · ${browser}`;
}

function iosDevice() {
  return /iPad|iPhone|iPod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

function standaloneMode() {
  const navigatorStandalone = (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return navigatorStandalone || window.matchMedia("(display-mode: standalone)").matches;
}

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : new Intl.DateTimeFormat("fa-IR", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function PushDeviceManager({ scope }: { scope: Scope }) {
  const base = scope === "admin" ? "/api/admin/push-subscriptions" : "/api/me/push-subscriptions";
  const [payload, setPayload] = useState<Payload | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>(() => typeof Notification === "undefined" ? "default" : Notification.permission);
  const [supported, setSupported] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "ok" | "error" | "info"; text: string } | null>(null);
  const [clientInstallationId, setClientInstallationId] = useState("");

  const load = useCallback(async (id: string) => {
    try {
      const response = await fetch(`${base}?installationId=${encodeURIComponent(id)}`, { credentials: "include", cache: "no-store" });
      const body = await response.json().catch(() => ({})) as Payload & { error?: string };
      if (!response.ok) throw new Error(body.error || "دریافت دستگاه‌های اعلان انجام نشد.");
      setPayload(body);
    } catch (error) {
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "دریافت دستگاه‌های اعلان انجام نشد." });
    }
  }, [base]);

  useEffect(() => scheduleEffectTask(() => {
    const id = installationId();
    setClientInstallationId(id);
    const pushSupported = window.isSecureContext && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
    setSupported(pushSupported);
    setIsIos(iosDevice());
    setStandalone(standaloneMode());
    if (typeof Notification !== "undefined") setPermission(Notification.permission);
    return load(id);
  }), [load]);

  const activeDevices = useMemo(() => (payload?.devices ?? []).filter((device) => device.status === "active"), [payload?.devices]);
  const current = activeDevices.find((device) => device.current);

  async function activate() {
    if (!supported || !payload?.configured || !payload.publicKey || !clientInstallationId) return;
    if (isIos && !standalone) {
      setFeedback({ tone: "info", text: "در iPhone و iPad، اعلان وب فقط برای نسخه‌ای که از Share → Add to Home Screen نصب شده فعال می‌شود." });
      return;
    }
    setBusy("activate"); setFeedback(null);
    try {
      const nextPermission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== "granted") throw new Error("اجازه اعلان در مرورگر داده نشد. از تنظیمات مرورگر آن را فعال کن.");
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
      setFeedback({ tone: "ok", text: body.message || "اعلان دستگاه فعال شد." });
      window.dispatchEvent(new CustomEvent("ravaj:notification-settings-refresh"));
      await load(clientInstallationId);
    } catch (error) {
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "فعال‌سازی اعلان دستگاه انجام نشد." });
    } finally { setBusy(null); }
  }

  async function revoke(device: Device) {
    setBusy(`revoke:${device.id}`); setFeedback(null);
    try {
      // Do not call PushSubscription.unsubscribe() here. The browser owns one
      // subscription per service worker and the same endpoint can be linked to
      // both a USER and an ADMIN identity on this origin. Server-side revoke is
      // the scoped source of truth for this account.
      const response = await fetch(base, {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: device.id }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error || body.message || "قطع اعلان این دستگاه انجام نشد.");
      setFeedback({ tone: "ok", text: "اعلان این دستگاه قطع شد." });
      await load(clientInstallationId);
    } catch (error) {
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "قطع اعلان این دستگاه انجام نشد." });
    } finally { setBusy(null); }
  }

  async function test(device: Device) {
    setBusy(`test:${device.id}`); setFeedback(null);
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
      setFeedback({ tone: "error", text: error instanceof Error ? error.message : "ارسال آزمایشی انجام نشد." });
      await load(clientInstallationId);
    } finally { setBusy(null); }
  }

  return (
    <section className="min-w-0 rounded-[24px] border border-violet-100 bg-white p-4 shadow-[0_12px_34px_rgba(76,29,149,0.05)] sm:p-5" data-testid="push-device-manager">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-violet-50 text-violet-700"><BellRing className="h-5 w-5" /></span>
          <div className="min-w-0"><h3 className="text-base font-black text-slate-900">اعلان روی این دستگاه‌ها</h3><p className="mt-1 text-xs font-bold leading-6 text-slate-500">این دستگاه را برای اعلان‌های فوری وصل کن. هر دستگاه را می‌توانی جداگانه آزمایش یا قطع کنی.</p></div>
        </div>
        <button type="button" onClick={() => void load(clientInstallationId)} disabled={!clientInstallationId || Boolean(busy)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-xs font-black text-slate-600 transition-all duration-200 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100"><RefreshCw className="h-4 w-4" />به‌روزرسانی</button>
      </div>

      <div className="min-h-[44px]" role={feedback?.tone === "error" ? "alert" : "status"} aria-live={feedback?.tone === "error" ? "assertive" : "polite"} aria-atomic="true">
        {feedback ? <div className={`mt-3 rounded-xl px-3 py-2 text-xs font-bold leading-6 ${feedback.tone === "ok" ? "bg-emerald-50 text-emerald-700" : feedback.tone === "error" ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-800"}`}>{feedback.text}</div> : null}
      </div>

      {!supported ? <div className="mt-4 rounded-2xl bg-slate-50 p-4 text-xs font-bold leading-6 text-slate-600">این مرورگر در این حالت امکان دریافت اعلان دستگاه را ندارد. مرورگر را به‌روز کن یا از مرورگر دیگری استفاده کن.</div> : null}
      {supported && isIos && !standalone ? <div className="mt-4 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-xs font-bold leading-6 text-amber-800">برای iPhone/iPad ابتدا رواج را از Share → Add to Home Screen نصب کن و سپس از همان نسخهٔ نصب‌شده اعلان را فعال کن.</div> : null}
      {supported && payload && !payload.configured ? <div className="mt-4 rounded-2xl bg-rose-50 p-4 text-xs font-bold leading-6 text-rose-700">سرویس اعلان دستگاه فعلاً از سمت رواج آماده نیست. کمی بعد دوباره تلاش کن.</div> : null}
      {permission === "denied" ? <div className="mt-4 rounded-2xl bg-rose-50 p-4 text-xs font-bold leading-6 text-rose-700">اجازه اعلان رواج در مرورگر بسته است. از تنظیمات همین سایت در مرورگر، Notifications را روی Allow بگذار و دوباره تلاش کن.</div> : null}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => void activate()} disabled={!supported || !payload?.configured || permission === "denied" || Boolean(busy)} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition-all duration-200 hover:bg-violet-800 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:active:scale-100 motion-reduce:transition-none motion-reduce:active:scale-100">
          {busy === "activate" ? <LoaderCircle className="h-4 w-4 animate-spin motion-reduce:animate-none" /> : current ? <CheckCircle2 className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
          {current ? "به‌روزرسانی این دستگاه" : "فعال‌کردن روی این دستگاه"}
        </button>
        <span className="text-[11px] font-bold text-slate-400">حداکثر {Number(payload?.maxDevices ?? 10).toLocaleString("fa-IR")} دستگاه فعال برای هر حساب</span>
      </div>

      <div className="mt-5 space-y-2">
        {activeDevices.length === 0 ? <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-xs font-bold text-slate-400">هنوز دستگاه فعالی ثبت نشده است.</div> : activeDevices.map((device) => (
          <article key={device.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white text-violet-700 shadow-sm"><Smartphone className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><p className="break-words text-xs font-black leading-6 text-slate-800">{device.deviceName}</p>{device.current ? <span className="rounded-full bg-violet-100 px-2 py-0.5 text-[9px] font-black text-violet-700">این دستگاه</span> : null}</div><p className="mt-1 text-[10px] font-bold text-slate-400">آخرین اتصال: {formatDate(device.lastSeenAt)}</p></div>
            <div className="flex gap-2">
              <button type="button" onClick={() => void test(device)} disabled={Boolean(busy)} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-violet-100 bg-white px-3 text-[11px] font-black text-violet-700 transition-all duration-200 hover:border-violet-200 hover:bg-violet-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100">{busy === `test:${device.id}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Send className="h-3.5 w-3.5" />}تست</button>
              <button type="button" onClick={() => void revoke(device)} disabled={Boolean(busy)} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-100 bg-white px-3 text-[11px] font-black text-rose-700 transition-all duration-200 hover:border-rose-200 hover:bg-rose-50 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100">{busy === `revoke:${device.id}` ? <LoaderCircle className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" /> : <Trash2 className="h-3.5 w-3.5" />}قطع</button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
