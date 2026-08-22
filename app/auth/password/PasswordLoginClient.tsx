"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Mail, ShieldCheck, Sparkles } from "lucide-react";

export default function PasswordLoginClient() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!identifier.trim() || !password) { setError("ایمیل یا شماره موبایل و رمز عبور را وارد کن."); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/auth/password-login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ identifier: identifier.trim(), channel: identifier.includes("@") ? "email" : "sms", password }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message ?? "ورود ناموفق بود.");
      window.location.assign(payload.redirectTo || "/me");
    } catch (err) { setError(err instanceof Error ? err.message : "ورود ناموفق بود."); }
    finally { setLoading(false); }
  }

  return <main dir="rtl" className="min-h-dvh bg-[#f7f7fb] px-4 py-5 sm:px-6 sm:py-8 lg:grid lg:place-items-center">
    <section className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_90px_rgba(30,24,65,0.12)] lg:min-h-[650px] lg:grid-cols-[0.92fr_1.08fr]">
      <aside className="relative hidden overflow-hidden bg-[#5522c8] p-8 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
        <div className="relative z-10 flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/12 ring-1 ring-white/20"><Image src="/icons/ravaj.svg" alt="لوگوی رواج" width={34} height={34} priority unoptimized className="h-9 w-9 object-contain" /></span><div><p className="text-xl font-black">رواج</p><p className="mt-0.5 text-xs font-bold text-violet-100">کشف و رشد محصول‌های تازه</p></div></div>
        <div className="relative z-10 py-8"><div className="mx-auto flex max-w-[390px] justify-center"><Image src="/images/auth/rawag-auth-hero.webp" alt="تصویر سه‌بعدی برند رواج" width={620} height={620} priority className="h-auto w-full object-contain drop-shadow-[0_26px_40px_rgba(20,8,70,0.3)]" /></div><div className="mt-2 text-center"><p className="text-2xl font-black leading-tight xl:text-3xl">خوش آمدی به فضای رواج</p><p className="mx-auto mt-3 max-w-[320px] text-sm font-bold leading-7 text-violet-100">با ورود به حساب، مسیر کشف محصول‌ها و همراهی‌های مورد علاقه‌ات را ادامه بده.</p></div></div>
        <div className="relative z-10 grid grid-cols-2 gap-3"><div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm"><ShieldCheck className="mx-auto h-5 w-5 text-violet-100" /><p className="mt-2 text-xs font-black">ورود امن</p></div><div className="rounded-2xl border border-white/15 bg-white/10 p-3 text-center backdrop-blur-sm"><Sparkles className="mx-auto h-5 w-5 text-amber-200" /><p className="mt-2 text-xs font-black">ادامه‌ی ساده</p></div></div>
      </aside>
      <div className="flex min-h-[620px] flex-col justify-center px-5 py-8 sm:px-10 lg:px-14 xl:px-20"><div className="mx-auto w-full max-w-[430px]">
        <div className="mb-8 flex items-center justify-between gap-4"><Link href="/" aria-label="بازگشت به صفحه اصلی رواج" className="inline-flex items-center gap-2 text-xs font-black text-slate-500 transition hover:text-violet-700"><ArrowLeft className="h-4 w-4" /> صفحه اصلی</Link><span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700"><KeyRound className="h-3.5 w-3.5" /> ورود با رمز</span></div>
        <p className="text-sm font-black text-violet-700">حساب رواج</p><h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">ورود به رواج</h1><p className="mt-3 max-w-[390px] text-sm font-bold leading-7 text-slate-500">با ایمیل یا شماره موبایل و رمز عبورت وارد شو. ورود با کد یک‌بارمصرف هم همچنان در دسترس است.</p>
        <form className="mt-8 space-y-5" onSubmit={(event) => void submit(event)}>
          <div><label className="mb-2 block text-sm font-black text-slate-700" htmlFor="password-login-identity">ایمیل یا شماره موبایل</label><div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100"><Mail className="h-5 w-5 shrink-0 text-violet-600" aria-hidden="true" /><input id="password-login-identity" value={identifier} onChange={(event) => { setIdentifier(event.target.value); if (error) setError(""); }} autoComplete="username" dir="ltr" inputMode="email" placeholder="09123456789 یا name@example.com" className="min-w-0 flex-1 bg-transparent py-3 text-left text-sm font-bold text-slate-900 outline-none placeholder:text-slate-400" /></div></div>
          <div><div className="mb-2 flex items-center justify-between gap-3"><label className="block text-sm font-black text-slate-700" htmlFor="password-login-password">رمز عبور</label><Link href="/auth/password/forgot" className="cursor-pointer text-xs font-black text-violet-700 transition hover:text-violet-900">رمز عبور را فراموش کرده‌ای؟</Link></div><div className="flex h-14 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100"><input id="password-login-password" value={password} onChange={(event) => { setPassword(event.target.value); if (error) setError(""); }} type={showPassword ? "text" : "password"} autoComplete="current-password" dir="ltr" className="min-w-0 flex-1 bg-transparent py-3 text-left text-sm font-bold text-slate-900 outline-none" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} title={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-violet-50 hover:text-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          {error ? <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700">{error}</div> : null}
          <button type="submit" disabled={loading} className="inline-flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white shadow-[0_16px_30px_rgba(91,33,182,0.2)] transition hover:bg-violet-800 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-60">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />} ورود به رواج</button>
        </form>
        <div className="mt-7 flex items-center gap-3 text-xs font-bold text-slate-400"><span className="h-px flex-1 bg-slate-200" />یا<span className="h-px flex-1 bg-slate-200" /></div><Link href="/auth" className="mt-5 inline-flex h-12 w-full items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 px-4 text-sm font-black text-violet-700 transition hover:bg-violet-100 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-100">ورود با کد یک‌بارمصرف</Link><p className="mt-6 text-center text-[11px] font-bold leading-6 text-slate-400">با ادامه دادن، قوانین استفاده و حریم خصوصی رواج را می‌پذیری.</p>
      </div></div>
    </section>
  </main>;
}
