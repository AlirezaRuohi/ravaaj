"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Eye, EyeOff, KeyRound, Loader2, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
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
  const [showPassword, setShowPassword] = useState(false);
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

  const mfaSecondsLeft = mfaExpiresAt ? Math.max(0, Math.ceil((mfaExpiresAt - clock) / 1_000)) : 0;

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
    <main dir="rtl" className="admin-auth-surface grid min-h-dvh place-items-center px-4 py-8 sm:px-6">
      <section className="admin-login-panel grid w-full max-w-[940px] overflow-hidden rounded-[28px] border border-violet-100 bg-white shadow-[0_30px_100px_rgba(109,40,217,0.13)] lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="order-2 p-6 sm:p-8 lg:order-1 lg:p-10">
          <div className="mb-7">
            <div className="mb-4 flex items-center gap-3 lg:hidden">
              <span className="admin-brand-mark grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-[#6D28D9] via-[#7A2CF1] to-[#F2B52A] text-base font-black text-white shadow-[0_12px_28px_rgba(109,40,217,0.22)]">ر</span>
              <div><p className="text-sm font-black text-slate-900">مدیریت رواج</p><p className="text-[11px] font-bold text-slate-400">پنل عملیات و کنترل</p></div>
            </div>
            <p className="text-xs font-black text-violet-700">{challengeId ? "مرحله امنیتی" : "ورود مدیریت"}</p>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{challengeId ? "تأیید دومرحله‌ای" : "خوش آمدید"}</h1>
            <p className="mt-2 max-w-md text-sm font-bold leading-7 text-slate-500">{challengeId ? `کد ۶ رقمی ارسال‌شده به ${email || "ایمیل مدیر"} را وارد کنید.` : "برای ورود به بخش مدیریت، از حساب ادمین خود استفاده کنید."}</p>
          </div>

          {challengeId ? (
            <div>
              <div className="mb-2 flex items-center justify-between gap-3">
                <label htmlFor="admin-mfa" className="text-sm font-black text-slate-700">کد ۶ رقمی</label>
                {mfaSecondsLeft > 0 ? <span dir="ltr" className="rounded-lg bg-violet-50 px-2 py-1 text-xs font-black tabular-nums text-violet-700">{Math.floor(mfaSecondsLeft / 60)}:{String(mfaSecondsLeft % 60).padStart(2, "0")}</span> : null}
              </div>
              <div className="admin-auth-input-shell mb-5">
                <KeyRound className="h-5 w-5 shrink-0 text-slate-400" />
                <input id="admin-mfa" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mfaCode} onChange={(e) => { setMfaCode(toEnglishDigits(e.target.value).replace(/\D/g, "").slice(0, 6)); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} placeholder="123456" className="w-full bg-transparent text-center text-lg font-black tracking-[0.35em] text-slate-900 outline-none" />
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="block" htmlFor="admin-email">
                <span className="mb-1.5 block text-sm font-black text-slate-700">ایمیل</span>
                <span className="admin-auth-input-shell">
                  <Mail className="h-5 w-5 shrink-0 text-slate-400" />
                  <input id="admin-email" dir="ltr" type="email" autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }} placeholder="admin@example.com" className="w-full bg-transparent text-left text-sm font-bold text-slate-900 outline-none" />
                </span>
              </label>
              <label className="block" htmlFor="admin-password">
                <span className="mb-1.5 block text-sm font-black text-slate-700">رمز عبور</span>
                <span className="admin-auth-input-shell">
                  <LockKeyhole className="h-5 w-5 shrink-0 text-slate-400" />
                  <input id="admin-password" dir="ltr" type={showPassword ? "text" : "password"} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") submit(); }} placeholder="••••••••" className="min-w-0 flex-1 bg-transparent text-left text-sm font-bold text-slate-900 outline-none" />
                  <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز عبور" : "نمایش رمز عبور"} aria-pressed={showPassword} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700">
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </span>
              </label>
            </div>
          )}

          {error ? <div role="alert" className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700">{error}</div> : null}

          <button type="button" onClick={submit} disabled={loading || (Boolean(challengeId) && mfaSecondsLeft === 0)} className="admin-login-submit mt-5 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#5A1FD3] via-[#6424DA] to-[#7A2CF1] text-sm font-black text-white shadow-[0_18px_42px_rgba(98,36,218,.24)] transition duration-200 hover:brightness-105 hover:shadow-[0_24px_54px_rgba(98,36,218,.30)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 disabled:cursor-not-allowed disabled:opacity-60">
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ShieldCheck className="h-5 w-5" />}
            {challengeId ? "تأیید و ورود" : "ورود به پنل"}
          </button>

          {challengeId ? <button type="button" onClick={() => { clearPendingEmailCodeSession(ADMIN_EMAIL_CODE_SESSION_KEY); setChallengeId(""); setMfaCode(""); setMfaExpiresAt(null); setError(""); }} className="mt-3 h-11 w-full cursor-pointer rounded-xl text-xs font-black text-slate-500 transition-colors hover:bg-slate-50 hover:text-violet-700">بازگشت و ورود دوباره</button> : null}
        </div>

        <aside className="admin-login-aside order-1 hidden border-r border-violet-100/80 bg-gradient-to-b from-[#FBFAFF] via-white to-[#FFF9EA] p-8 text-slate-900 lg:flex lg:flex-col">
          <div className="flex items-center gap-3">
            <span className="admin-brand-mark grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-[#6D28D9] via-[#7A2CF1] to-[#F2B52A] text-lg font-black text-white shadow-[0_14px_30px_rgba(109,40,217,0.22)]">ر</span>
            <div><p className="text-base font-black text-slate-950">مدیریت رواج</p><p className="mt-0.5 text-[11px] font-bold text-slate-400">پنل عملیات و کنترل</p></div>
          </div>
          <div className="my-auto space-y-4 py-10">
            <SecurityPoint title="دسترسی محدود" description="فقط حساب‌های دارای نقش و مجوز معتبر به بخش‌های مرتبط دسترسی دارند." />
            <SecurityPoint title="تأیید دومرحله‌ای" description="ورودهای حساس با کد امنیتی تکمیل می‌شوند." />
            <SecurityPoint title="قابل پیگیری" description="عملیات مدیریتی مهم در گزارش ممیزی ثبت و قابل بررسی می‌مانند." />
          </div>
          <p className="text-[11px] font-bold leading-6 text-slate-400">این محیط برای عملیات داخلی رواج طراحی شده است.</p>
        </aside>
      </section>
    </main>
  );
}

function SecurityPoint({ title, description }: { title: string; description: string }) {
  return <div className="flex items-start gap-3"><span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-emerald-600 shadow-sm ring-1 ring-emerald-100"><CheckCircle2 className="h-4 w-4" /></span><div><p className="text-sm font-black text-slate-900">{title}</p><p className="mt-1 text-xs font-bold leading-6 text-slate-500">{description}</p></div></div>;
}
