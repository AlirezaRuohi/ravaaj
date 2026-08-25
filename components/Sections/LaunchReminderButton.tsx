"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, BellOff, CheckCircle2, KeyRound, Loader2 } from "lucide-react";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { validatePhone } from "@/lib/auth/phone";

export default function LaunchReminderButton({
  launchTitle,
  launchKey,
  className,
}: {
  launchTitle: string;
  launchKey?: string; // کلیدِ ثابتِ لانچ (ترجیحاً slugِ محصول)؛ نبود → از عنوان استفاده می‌شود.
  className?: string;
}) {
  const { user } = useCurrentUser();
  const key = launchKey ?? launchTitle;
  const storageKey = `ravaj_launch_reminder:${key}`;
  const cancelStorageKey = `${storageKey}:cancel`;
  const [mode, setMode] = useState<"idle" | "phone" | "code" | "done">("idle");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const registerInFlightRef = useRef(false);
  const [cancelToken, setCancelToken] = useState(() => {
    if (typeof window === "undefined") return "";
    try { return localStorage.getItem(cancelStorageKey) || ""; } catch { return ""; }
  });

  // بازگرداندن وضعیتِ «یادآوری فعال شد» پس از رفرش:
  // مهمانان → localStorage (هر دستگاه)؛ کاربرِ لاگین → سرور معتبرِ نهایی است
  // (تا حذفِ یادآوری از داشبورد هم اینجا منعکس شود)، با localStorage به‌عنوان حالتِ خوش‌بینانه.
  useEffect(() => {
    let stored = false;
    try {
      stored = Boolean(localStorage.getItem(storageKey));
    } catch {}

    if (!user) {
      if (stored) queueMicrotask(() => setMode("done"));
      return;
    }

    if (stored) queueMicrotask(() => setMode("done")); // خوش‌بینانه؛ کاهش پرشِ دکمه
    let active = true;
    fetch("/api/launch-reminders", { credentials: "include" })
      .then((r) => r.json())
      .then((d: { keys?: string[] }) => {
        if (!active) return;
        const has = Array.isArray(d.keys) && d.keys.includes(key);
        setMode((m) => (m === "phone" ? m : has ? "done" : "idle"));
        try {
          if (has) localStorage.setItem(storageKey, "1");
          else localStorage.removeItem(storageKey);
        } catch {}
      })
      .catch(() => {});
    return () => { active = false; };
  }, [user, key, storageKey, cancelStorageKey]);

  async function register(withPhone?: string, action: "request" | "verify" = "request") {
    // State updates are asynchronous; guard the event handler itself so a
    // double click/Enter key in the same tick cannot deliver duplicate OTPs.
    if (registerInFlightRef.current) return;
    registerInFlightRef.current = true;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/launch-reminders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, launchKey: key, phone: withPhone ?? phone, code: action === "verify" ? code : undefined }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "خطا در ثبت یادآوری.");
        return;
      }
      if (data.requiresVerification) {
        setMode("code");
        return;
      }
      setMode("done");
      const nextCancelToken = typeof data.cancelToken === "string" ? data.cancelToken : "";
      setCancelToken(nextCancelToken);
      try {
        localStorage.setItem(storageKey, "1");
        if (nextCancelToken) localStorage.setItem(cancelStorageKey, nextCancelToken);
      } catch {} // ماندگاری پس از رفرش
    } catch {
      setError("ثبت یادآوری ناموفق بود.");
    } finally {
      registerInFlightRef.current = false;
      setLoading(false);
    }
  }

  function handleClick() {
    if (mode === "done") { void cancelReminder(); return; }
    if (user?.phone) {
      void register(); // logged in → register directly + toast
    } else {
      setMode("phone"); // anonymous → ask for phone only
    }
  }

  async function cancelReminder() {
    if (!user && !cancelToken) return;
    setLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ launchKey: key });
      if (cancelToken) query.set("token", cancelToken);
      const response = await fetch(`/api/launch-reminders?${query.toString()}`, { method: "DELETE", credentials: "include" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "لغو یادآوری ناموفق بود.");
      setMode("idle");
      setCancelToken("");
      try { localStorage.removeItem(storageKey); localStorage.removeItem(cancelStorageKey); } catch {}
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "لغو یادآوری ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  function submitPhone() {
    const result = validatePhone(phone);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    void register(result.phone);
  }

  function submitCode() {
    const normalized = code.replace(/\D/g, "");
    if (normalized.length !== 5) { setError("کد تأیید پنج‌رقمی را وارد کن."); return; }
    void register(phone, "verify");
  }

  if (mode === "code") {
    return (
      <div dir="rtl" className="mt-4 w-full rounded-2xl border border-violet-200 bg-violet-50/60 p-2.5">
        <p className="mb-2 text-[11px] font-black text-violet-700">کد پنج‌رقمی پیامک‌شده را وارد کن:</p>
        <div className="flex gap-2">
          <input dir="ltr" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, "").slice(0, 5)); setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") submitCode(); }} placeholder="12345" className="h-10 min-w-0 flex-1 rounded-xl border border-violet-200 bg-white px-3 text-center text-lg font-black tracking-[0.35em] text-slate-800 outline-none focus:border-violet-400" />
          <button type="button" onClick={submitCode} disabled={loading} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-violet-700 px-4 text-xs font-black text-white disabled:opacity-60">{loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}تأیید</button>
        </div>
        <button type="button" onClick={() => void register(phone, "request")} disabled={loading} className="mt-2 text-[11px] font-black text-violet-700">ارسال دوباره کد</button>
        {error ? <p className="mt-1.5 text-[11px] font-bold text-rose-600">{error}</p> : null}
      </div>
    );
  }

  if (mode === "phone") {
    return (
      <div dir="rtl" className="mt-4 w-full rounded-2xl border border-violet-200 bg-violet-50/60 p-2.5">
        <p className="mb-2 text-[11px] font-black text-violet-700">شماره موبایلت را بده تا موقع لانچ خبرت کنیم:</p>
        <div className="flex gap-2">
          <input
            dir="ltr"
            inputMode="numeric"
            value={phone}
            onChange={(e) => { setPhone(e.target.value); if (error) setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") submitPhone(); }}
            placeholder="09123456789"
            className="h-10 min-w-0 flex-1 rounded-xl border border-violet-200 bg-white px-3 text-left text-sm font-bold text-slate-800 outline-none focus:border-violet-400"
          />
          <button
            type="button"
            onClick={submitPhone}
            disabled={loading}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-violet-700 px-4 text-xs font-black text-white transition hover:bg-violet-800 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
            ثبت
          </button>
        </div>
        {error ? <p className="mt-1.5 text-[11px] font-bold text-rose-600">{error}</p> : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={loading || (mode === "done" && !user && !cancelToken)}
      aria-label={`فعال کردن یادآوری لانچ ${launchTitle}`}
      className={
        className ??
        "mt-6 inline-flex h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-4 text-[12px] font-black text-white transition hover:-translate-y-0.5"
      }
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : mode === "done" ? (user || cancelToken ? <BellOff className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />) : <Bell className="h-4 w-4" />}
      <span>{mode === "done" ? (user || cancelToken ? "لغو یادآوری فعال" : "یادآوری فعال شد") : "یادآوری لانچ"}</span>
    </button>
  );
}
