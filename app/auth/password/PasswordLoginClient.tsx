"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowLeft, Eye, EyeOff, Loader2, LockKeyhole, Mail } from "lucide-react";

export default function PasswordLoginClient() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!identifier.trim() || !password) {
      setError("ایمیل یا موبایل و رمز عبور را وارد کن.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/password-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: identifier.trim(),
          channel: identifier.includes("@") ? "email" : "sms",
          password,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message ?? "ورود ناموفق بود.");
      window.location.assign(payload.redirectTo || "/me");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="grid min-h-dvh place-items-center bg-[#fbf9ff] px-4 py-8">
      <section className="w-full max-w-md rounded-[2rem] border border-violet-100 bg-white p-6 shadow-xl shadow-violet-100/50 sm:p-8">
        <Link href="/" className="mx-auto block h-16 w-16" aria-label="صفحه اصلی رواج">
          <Image src="/icons/ravaj.svg" alt="لوگوی رواج" width={64} height={64} priority unoptimized className="h-full w-full object-contain" />
        </Link>
        <h1 className="mt-4 text-center text-2xl font-black text-slate-950">ورود با رمز عبور</h1>
        <p className="mt-2 text-center text-sm font-bold leading-7 text-slate-500">اگر برای حسابت رمز تعیین شده، با ایمیل یا شماره موبایل وارد شو. ورود با کد یک‌بارمصرف همچنان فعال است.</p>

        <label className="mt-6 block text-sm font-black text-slate-700" htmlFor="password-login-identity">ایمیل یا شماره موبایل</label>
        <div className="mt-2 flex h-13 items-center gap-2 rounded-2xl border border-slate-200 px-3 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
          <Mail className="h-5 w-5 text-violet-600" />
          <input id="password-login-identity" value={identifier} onChange={(event) => { setIdentifier(event.target.value); if (error) setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") void submit(); }} autoComplete="username" dir="ltr" placeholder="09123456789 یا name@example.com" className="min-w-0 flex-1 bg-transparent py-3 text-left text-sm font-bold text-slate-900 outline-none" />
        </div>

        <label className="mt-4 block text-sm font-black text-slate-700" htmlFor="password-login-password">رمز عبور</label>
        <div className="mt-2 flex h-13 items-center gap-2 rounded-2xl border border-slate-200 px-3 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
          <LockKeyhole className="h-5 w-5 text-violet-600" />
          <input id="password-login-password" value={password} onChange={(event) => { setPassword(event.target.value); if (error) setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") void submit(); }} type={showPassword ? "text" : "password"} autoComplete="current-password" dir="ltr" className="min-w-0 flex-1 bg-transparent py-3 text-left text-sm font-bold text-slate-900 outline-none" />
          <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-violet-700">
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>

        {error ? <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700">{error}</div> : null}

        <button type="button" onClick={() => void submit()} disabled={loading} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-4 w-4" />}
          ورود به رواج
        </button>
        <Link href="/auth" className="mt-4 block text-center text-xs font-black text-violet-700 hover:text-violet-900">ورود با کد یک‌بارمصرف</Link>
      </section>
    </main>
  );
}
