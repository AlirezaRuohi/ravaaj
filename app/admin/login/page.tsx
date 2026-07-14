"use client";

import { useEffect, useState } from "react";
import { KeyRound, Loader2, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import {
  ADMIN_EMAIL_CODE_SESSION_KEY,
  clearPendingEmailCodeSession,
  readPendingEmailCodeSession,
  savePendingEmailCodeSession,
  secondsUntil,
} from "@/lib/auth/client-email-code-session";
import { toEnglishDigits } from "@/lib/auth/phone";

export default function AdminLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [mfaCode, setMfaCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mfaExpiresAt, setMfaExpiresAt] = useState<number | null>(null);
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    const pending = readPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
    if (!pending?.challengeId || secondsUntil(pending.expiresAt) === 0) {
      if (pending) clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      return;
    }

    queueMicrotask(() => {
      setEmail(pending.email);
      setChallengeId(pending.challengeId ?? "");
      setMfaExpiresAt(pending.expiresAt);
      setClock(Date.now());
    });
  }, []);

  useEffect(() => {
    if (!challengeId || !mfaExpiresAt) return;
    const timer = window.setInterval(() => setClock(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [challengeId, mfaExpiresAt]);

  const mfaSecondsLeft = mfaExpiresAt
    ? Math.max(0, Math.ceil((mfaExpiresAt - clock) / 1_000))
    : 0;

  async function submit() {
    if (!challengeId && (!email || !password)) {
      setError("ایمیل و رمز عبور را وارد کن.");
      return;
    }
    if (challengeId && mfaSecondsLeft === 0) {
      clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      setError("کد دومرحله‌ای منقضی شده است؛ دوباره با ایمیل و رمز عبور وارد شو.");
      return;
    }
    if (challengeId && !/^\d{6}$/.test(mfaCode)) {
      setError("کد ۶ رقمی را کامل وارد کن.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(challengeId ? { challengeId, code: mfaCode } : { email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "ورود ناموفق بود.");
      if (data.mfaRequired && data.challengeId) {
        const now = Date.now();
        const expiresIn = Math.max(60, Number(data.expiresIn) || 300);
        const expiresAt = now + expiresIn * 1_000;
        setChallengeId(data.challengeId);
        setPassword("");
        setMfaExpiresAt(expiresAt);
        setClock(now);
        savePendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY, {
          email: email.trim().toLowerCase(),
          challengeId: data.challengeId,
          expiresAt,
          resendAt: expiresAt,
        });
        return;
      }
      clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY);
      window.location.href = data.redirectTo || "/admin";
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-slate-50 px-4">
      <section className="w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-7 shadow-xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-violet-50 text-violet-700">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-black text-slate-900">{challengeId ? "تایید دومرحله‌ای" : "ورود مدیریت رواج"}</h1>
          <p className="mt-1 text-xs font-bold text-slate-500">{challengeId ? `کد ارسال‌شده به ${email || "ایمیل مدیر"} را وارد کنید.` : "این بخش فقط برای ادمین‌هاست."}</p>
          {challengeId && mfaSecondsLeft > 0 ? (
            <p dir="ltr" className="mt-2 text-xs font-black text-violet-700">
              {Math.floor(mfaSecondsLeft / 60)}:{String(mfaSecondsLeft % 60).padStart(2, "0")}
            </p>
          ) : null}
        </div>

        {challengeId ? (
          <>
            <label className="mb-1.5 block text-sm font-extrabold text-slate-700">کد ۶ رقمی</label>
            <div className="mb-5 flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-violet-400">
              <KeyRound className="h-5 w-5 shrink-0 text-slate-400" />
              <input
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={mfaCode}
                onChange={(e) => { setMfaCode(toEnglishDigits(e.target.value).replace(/\D/g, "").slice(0, 6)); if (error) setError(""); }}
                onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
                placeholder="123456"
                className="w-full bg-transparent text-center text-lg font-black tracking-[0.35em] text-slate-800 outline-none"
              />
            </div>
          </>
        ) : (
          <>
        <label className="mb-1.5 block text-sm font-extrabold text-slate-700">ایمیل</label>
        <div className="mb-4 flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-violet-400">
          <Mail className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            dir="ltr"
            type="email"
            value={email}
            onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }}
            placeholder="admin@ravaj.local"
            className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none"
          />
        </div>
        <label className="mb-1.5 block text-sm font-extrabold text-slate-700">رمز عبور</label>
        <div className="mb-5 flex h-12 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-violet-400">
          <LockKeyhole className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            dir="ltr"
            type="password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") submit(); }}
            placeholder="••••••••"
            className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none"
          />
        </div>
          </>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={loading || (Boolean(challengeId) && mfaSecondsLeft === 0)}
          className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 text-sm font-black text-white transition hover:bg-violet-800 disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
          {challengeId ? "تایید و ورود" : "ورود به پنل"}
        </button>

        {challengeId ? (
          <button type="button" onClick={() => { clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY); setChallengeId(""); setMfaCode(""); setMfaExpiresAt(null); setError(""); }} className="mt-3 w-full cursor-pointer text-xs font-black text-slate-500 hover:text-violet-700">
            بازگشت و ورود دوباره
          </button>
        ) : null}

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600">
            {error}
          </div>
        ) : null}
      </section>
    </main>
  );
}
