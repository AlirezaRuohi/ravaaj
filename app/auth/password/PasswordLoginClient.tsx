"use client";

import Link from "next/link";
import Image from "next/image";
import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, KeyRound, Loader2, Mail, Phone } from "lucide-react";

type LoginMode = "mobile" | "email";

export default function PasswordLoginClient() {
  const [identifier, setIdentifier] = useState("");
  const [mode, setMode] = useState<LoginMode>("mobile");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function submit(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    if (!identifier.trim() || !password) { setError(`${mode === "email" ? "ایمیل" : "شماره موبایل"} و رمز عبور را وارد کن.`); return; }
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/auth/password-login", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "include", body: JSON.stringify({ identifier: identifier.trim(), channel: mode === "email" ? "email" : "sms", password }) });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message ?? "ورود ناموفق بود.");
      window.location.assign(payload.redirectTo || "/me");
    } catch (err) { setError(err instanceof Error ? err.message : "ورود ناموفق بود."); }
    finally { setLoading(false); }
  }

  return <main dir="rtl" className="min-h-dvh bg-[#f7f7fb] px-4 py-5 sm:px-6 sm:py-8 lg:grid lg:place-items-center">
    <section className="mx-auto grid w-full max-w-6xl overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_90px_rgba(30,24,65,0.12)] lg:min-h-[650px] lg:grid-cols-[0.92fr_1.08fr] lg:[direction:ltr]">
      <aside dir="rtl" className="relative hidden overflow-hidden bg-[#5522c8] p-8 text-white lg:flex lg:flex-col lg:justify-between xl:p-12">
        <div className="relative z-10 flex items-center gap-3"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/12 ring-1 ring-white/20"><Image src="/icons/ravaj.svg" alt="لوگوی رواج" width={34} height={34} priority unoptimized className="h-9 w-9 object-contain" /></span><div><p className="text-xl font-black">رواج</p><p className="mt-0.5 text-xs font-bold text-violet-100">کشف و رشد محصول‌های تازه</p></div></div>
        <div className="relative z-10 py-4"><div className="mx-auto flex max-w-[380px] justify-center"><Image src="/images/auth/rawag-auth-hero.webp" alt="تصویر سه‌بعدی برند رواج" width={620} height={620} priority className="h-auto w-full object-contain drop-shadow-[0_26px_40px_rgba(20,8,70,0.3)]" /></div><div className="mt-1 text-center"><p className="text-2xl font-black leading-tight xl:text-3xl">خوش آمدی به فضای رواج</p><p className="mx-auto mt-2 max-w-[320px] text-sm font-bold leading-6 text-violet-100">با ورود به حساب، مسیر کشف محصول‌ها و همراهی‌های مورد علاقه‌ات را ادامه بده.</p></div></div>
      </aside>
      <div dir="rtl" className="flex min-h-0 flex-col justify-center px-5 py-6 text-right sm:px-10 sm:py-7 lg:min-h-[600px] lg:px-14 xl:px-20"><div className="mx-auto w-full max-w-[430px]">
        <div className="mb-6 flex items-center justify-between gap-4"><Link href="/" aria-label="بازگشت به صفحه اصلی رواج" className="ravaj-back-link"><ArrowRight className="h-4 w-4" /> بازگشت به صفحه اصلی</Link><span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700"><KeyRound className="h-3.5 w-3.5" /> ورود با رمز</span></div>
        <p className="text-right text-sm font-black text-violet-700">حساب رواج</p><h1 className="mt-2 text-right text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">ورود به رواج</h1><p className="mt-2 max-w-[390px] text-right text-sm font-bold leading-7 text-slate-500">با یکی از راه‌های زیر وارد حساب رواج شو.</p>
        <form className="mt-5 space-y-4" onSubmit={(event) => void submit(event)}>
          <div className="grid grid-cols-2 gap-1 rounded-[22px] border border-violet-100 bg-white p-1 shadow-[0_8px_24px_rgba(91,33,182,0.06)]" role="tablist" aria-label="روش ورود">
            <button type="button" role="tab" aria-selected={mode === "mobile"} onClick={() => { setMode("mobile"); setIdentifier(""); setError(""); }} className={`inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] px-3 text-sm font-black transition ${mode === "mobile" ? "bg-violet-50 text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-500 hover:bg-slate-50 hover:text-violet-700"}`}><Phone className="h-5 w-5" /> شماره موبایل</button>
            <button type="button" role="tab" aria-selected={mode === "email"} onClick={() => { setMode("email"); setIdentifier(""); setError(""); }} className={`inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] px-3 text-sm font-black transition ${mode === "email" ? "bg-violet-50 text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-500 hover:bg-slate-50 hover:text-violet-700"}`}><Mail className="h-5 w-5" /> ایمیل</button>
          </div>

          <div><label className="mb-2 block text-right text-sm font-black text-slate-700" htmlFor="password-login-identity">{mode === "email" ? "آدرس ایمیل" : "شماره موبایل"}</label><div className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">{mode === "email" ? <Mail className="h-5 w-5 shrink-0 text-violet-600" aria-hidden="true" /> : <Phone className="h-5 w-5 shrink-0 text-violet-600" aria-hidden="true" />}<input id="password-login-identity" value={identifier} onChange={(event) => { setIdentifier(event.target.value); if (error) setError(""); }} autoComplete="username" dir="rtl" inputMode={mode === "email" ? "email" : "tel"} placeholder={mode === "email" ? "name@example.com" : "09123456789"} className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" /></div></div>
          <div><div className="mb-2 flex items-center justify-between gap-3"><label className="block text-right text-sm font-black text-slate-700" htmlFor="password-login-password">رمز عبور</label><Link href="/auth/password/forgot" className="cursor-pointer text-xs font-black text-violet-700 transition hover:text-violet-900">فراموشی رمز عبور</Link></div><div className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100"><input id="password-login-password" value={password} onChange={(event) => { setPassword(event.target.value); if (error) setError(""); }} type={showPassword ? "text" : "password"} autoComplete="current-password" dir="rtl" placeholder="رمز عبور خود را وارد کنید" className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:font-bold placeholder:text-slate-400" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} title={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-violet-50 hover:text-violet-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-violet-400">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
          {error ? <div role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700">{error}</div> : null}
          <button type="submit" dir="ltr" disabled={loading} className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white shadow-[0_16px_30px_rgba(91,33,182,0.2)] transition hover:bg-violet-800 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-200 disabled:cursor-not-allowed disabled:opacity-60">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />}<span dir="rtl">ورود به رواج</span></button>
        </form>
        <Link href="/auth" className="mt-4 inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-2xl border border-violet-200 bg-violet-50 px-4 text-sm font-black text-violet-700 transition hover:bg-violet-100 focus-visible:outline focus-visible:outline-4 focus-visible:outline-violet-100">ورود با کد یک‌بارمصرف</Link><p className="mt-3 text-center text-[11px] font-bold leading-5 text-slate-400">با ادامه دادن، قوانین استفاده و حریم خصوصی رواج را می‌پذیری.</p>
      </div></div>
    </section>
  </main>;
}
