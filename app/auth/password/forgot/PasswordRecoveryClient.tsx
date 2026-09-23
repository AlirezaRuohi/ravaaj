"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, CheckCircle2, Eye, EyeOff, Loader2, Mail, Phone } from "lucide-react";

type RecoveryStep = "request" | "code" | "reset";
type RecoveryMode = "mobile" | "email";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

export default function PasswordRecoveryClient({ emailEnabled = true }: { emailEnabled?: boolean }) {
  const [step, setStep] = useState<RecoveryStep>("request");
  const [mode, setMode] = useState<RecoveryMode>("mobile");
  const [identifier, setIdentifier] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [devCode, setDevCode] = useState("");
  const [resendAfter, setResendAfter] = useState(90);
  const requestCodeInFlightRef = useRef(false);

  const channel = mode === "email" ? "email" : "sms";

  function clearError() {
    if (error) setError("");
  }

  async function requestCode() {
    if (requestCodeInFlightRef.current) return;

    if (!identifier.trim()) {
      setError(mode === "email" ? "ایمیل را وارد کن." : "شماره موبایل را وارد کن.");
      return;
    }
    requestCodeInFlightRef.current = true;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "request", identifier: identifier.trim(), channel }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "ارسال کد بازیابی انجام نشد.");
      setDevCode(payload.devCode || "");
      setResendAfter(Math.max(1, Number(payload.resendAfter) || 90));
      setStep("code");
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال کد بازیابی انجام نشد.");
    } finally {
      requestCodeInFlightRef.current = false;
      setLoading(false);
    }
  }

  function continueToReset() {
    if (!/^\d{6}$/.test(toEnglishDigits(code))) {
      setError("کد بازیابی ۶ رقمی را وارد کن.");
      return;
    }
    setError("");
    setStep("reset");
  }

  async function resetPassword() {
    if (!password || !confirmPassword) {
      setError("رمز جدید و تکرار آن را وارد کن.");
      return;
    }
    if (password !== confirmPassword) {
      setError("تکرار رمز عبور با رمز جدید یکسان نیست.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/password-recovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reset", identifier: identifier.trim(), channel, code, password, confirmPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.message || "تغییر رمز انجام نشد.");
      window.location.assign(payload.redirectTo || "/auth/password");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تغییر رمز انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-[#f7f7fb] px-4 py-8 sm:px-6 lg:grid lg:place-items-center">
      <section className="w-full max-w-xl rounded-[2rem] border border-slate-200 bg-white p-5 shadow-[0_24px_90px_rgba(30,24,65,0.12)] sm:p-8">
        <div className="flex items-center justify-start gap-4">
          <Link href="/auth/password" className="ravaj-back-link">
            <ArrowRight className="h-4 w-4" /> بازگشت به ورود
          </Link>
        </div>

        <div className="mt-9 text-center">
          <div className="mx-auto grid h-16 w-16 place-items-center">
            {step === "reset" ? <CheckCircle2 className="h-8 w-8 text-violet-700" /> : <Image src="/icons/ravaj.svg" alt="لوگوی رواج" width={64} height={64} priority unoptimized className="h-full w-full object-contain" />}
          </div>
          <h1 className="mt-5 text-2xl font-black text-slate-950 sm:text-3xl">
            {step === "request" ? "رمز عبورت را فراموش کرده‌ای؟" : step === "code" ? "کد بازیابی را وارد کن" : "رمز جدیدت را تعیین کن"}
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm font-bold leading-7 text-slate-500">
            {step === "request"
              ? emailEnabled
                ? "شماره موبایل یا ایمیل حساب را وارد کن تا کد بگیری."
                : "شماره موبایل حساب را وارد کن تا کد بگیری."
              : step === "code"
                ? "کد ۶ رقمی ارسال‌شده را وارد کن تا بتوانی رمز جدید تعیین کنی."
                : "رمز جدید باید حداقل ۸ کاراکتر داشته باشد و شامل حرف کوچک، حرف بزرگ، عدد و کاراکتر ویژه باشد."}
          </p>
        </div>

        <div className="mt-8">
          {step === "request" ? (
            <div className="space-y-5">
              <div className={cn("grid gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-1", emailEnabled ? "grid-cols-2" : "grid-cols-1")}>
                <button type="button" onClick={() => { setMode("mobile"); clearError(); }} className={cn("inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-black transition", mode === "mobile" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-violet-700")}><Phone className="h-4 w-4" /> شماره موبایل</button>
                {emailEnabled ? <button type="button" onClick={() => { setMode("email"); clearError(); }} className={cn("inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-3 text-xs font-black transition", mode === "email" ? "bg-white text-violet-700 shadow-sm" : "text-slate-500 hover:text-violet-700")}><Mail className="h-4 w-4" /> ایمیل</button> : null}
              </div>
              <label className="block text-sm font-black text-slate-700" htmlFor="password-recovery-identifier">{mode === "email" ? "آدرس ایمیل" : "شماره تلفن همراه"}</label>
              <input id="password-recovery-identifier" value={identifier} onChange={(event) => { setIdentifier(event.target.value); clearError(); }} dir="rtl" inputMode={mode === "email" ? "email" : "tel"} autoComplete={mode === "email" ? "email" : "tel"} placeholder={mode === "email" ? "name@example.com" : "09123456789"} className="-mt-3 h-14 w-full rounded-2xl border border-slate-200 bg-white px-4 text-right text-sm font-bold text-slate-900 outline-none transition placeholder:text-right placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
              <button type="button" dir="ltr" onClick={() => void requestCode()} disabled={loading} className="inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />}<span dir="rtl">ارسال کد بازیابی</span></button>
            </div>
          ) : step === "code" ? (
            <div className="space-y-5">
              <input value={code} onChange={(event) => { setCode(toEnglishDigits(event.target.value).replace(/\D/g, "").slice(0, 6)); clearError(); }} onKeyDown={(event) => { if (event.key === "Enter") continueToReset(); }} inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" autoFocus placeholder="000000" className="h-16 w-full rounded-2xl border border-slate-200 bg-white text-center text-2xl font-black tracking-[0.35em] text-slate-900 outline-none transition focus:border-violet-400 focus:ring-4 focus:ring-violet-100" />
              {devCode ? <button type="button" onClick={() => setCode(devCode)} className="mx-auto block cursor-pointer rounded-xl bg-amber-50 px-4 py-2 text-sm font-black tracking-[0.25em] text-amber-700">کد تست: {devCode}</button> : null}
              <button type="button" dir="ltr" onClick={continueToReset} className="inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800"><ArrowLeft className="h-5 w-5" /><span dir="rtl">ادامه و تعیین رمز</span></button>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button type="button" onClick={() => { setStep("request"); setError(""); }} className="ravaj-back-link">تغییر مشخصات دریافت کد</button>
                <button type="button" onClick={() => void requestCode()} disabled={loading} className="cursor-pointer text-xs font-black text-violet-700 transition hover:text-violet-900 disabled:cursor-not-allowed disabled:opacity-60">ارسال دوباره کد</button>
              </div>
              <p className="text-center text-xs font-bold leading-6 text-slate-400">کد نیامد؟ همان شماره یا ایمیل ثبت‌شده روی حساب را وارد کن.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-black text-slate-700" htmlFor="password-recovery-new">رمز جدید</label>
                <div className="flex h-14 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100"><input id="password-recovery-new" value={password} onChange={(event) => { setPassword(event.target.value); clearError(); }} type={showPassword ? "text" : "password"} autoComplete="new-password" dir="rtl" placeholder="رمز جدید" className="min-w-0 flex-1 bg-transparent text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" /><button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-violet-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
              </div>
              <div><label className="mb-2 block text-sm font-black text-slate-700" htmlFor="password-recovery-confirm">تکرار رمز جدید</label><div className="flex h-14 items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100"><input id="password-recovery-confirm" value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); clearError(); }} type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" dir="rtl" placeholder="تکرار رمز جدید" className="min-w-0 flex-1 bg-transparent text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" /><button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? "پنهان کردن تکرار رمز" : "نمایش تکرار رمز"} className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-violet-700">{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div></div>
              <button type="button" onClick={() => void resetPassword()} disabled={loading} className="mt-2 inline-flex h-14 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <CheckCircle2 className="h-5 w-5" />} ثبت رمز جدید</button>
            </div>
          )}
          {error ? <p role="alert" className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700">{error}</p> : null}
        </div>
      </section>
    </main>
  );
}
