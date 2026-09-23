"use client";

import Image from "next/image";
import { useState } from "react";
import { Eye, EyeOff, KeyRound, Loader2 } from "lucide-react";
import { validatePasswordPolicy } from "@/lib/auth/password-policy";

export default function PasswordChangeClient() {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit() {
    const validation = validatePasswordPolicy(password);
    if (!validation.ok) return setError(validation.message);
    if (validation.password !== confirmPassword.normalize("NFKC")) return setError("تکرار رمز عبور با رمز جدید یکسان نیست.");

    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/auth/password-change", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ password, confirmPassword }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.message ?? "تغییر رمز عبور ناموفق بود.");
      window.location.assign(payload.redirectTo || "/me");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "تغییر رمز عبور ناموفق بود.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="min-h-dvh bg-[#fbf9ff] px-4 py-4 sm:grid sm:place-items-center sm:py-6">
      <section className="w-full max-w-md rounded-[2rem] border border-violet-100 bg-white p-6 shadow-xl shadow-violet-100/50 sm:p-8">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-violet-50 text-violet-700">
          <Image src="/icons/ravaj.svg" alt="لوگوی رواج" width={54} height={54} unoptimized className="h-12 w-12 object-contain" />
        </div>
        <h1 className="mt-5 text-center text-2xl font-black text-slate-950">یک رمز دائمی انتخاب کنید</h1>
        <p className="mt-2 text-center text-sm font-bold leading-7 text-slate-500">برای امنیت حساب، رمز موقت باید در اولین ورود با رمز جدید جایگزین شود.</p>

        <label className="mt-6 block text-sm font-black text-slate-700" htmlFor="password-change-new">رمز جدید</label>
        <div className="mt-2 flex h-13 items-center gap-2 rounded-2xl border border-slate-200 px-3 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
          <input id="password-change-new" type={showPassword ? "text" : "password"} value={password} onChange={(event) => { setPassword(event.target.value); setError(""); }} autoComplete="new-password" minLength={8} maxLength={128} dir="rtl" placeholder="رمز جدید" className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" />
          <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-violet-700">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
        </div>
        <p className="mt-1.5 text-[11px] font-bold text-slate-400">حداقل ۸ کاراکتر، شامل حرف کوچک، حرف بزرگ، عدد و کاراکتر ویژه</p>

        <label className="mt-4 block text-sm font-black text-slate-700" htmlFor="password-change-confirm">تکرار رمز جدید</label>
        <div className="mt-2 flex h-13 items-center gap-2 rounded-2xl border border-slate-200 px-3 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100"><input id="password-change-confirm" type={showConfirmPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => { setConfirmPassword(event.target.value); setError(""); }} autoComplete="new-password" minLength={8} maxLength={128} dir="rtl" placeholder="تکرار رمز جدید" className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" /><button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? "پنهان کردن تکرار رمز" : "نمایش تکرار رمز"} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-violet-700">{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>
        {error ? <p role="alert" className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-700">{error}</p> : null}
        <button type="button" onClick={() => void submit()} disabled={loading} className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 text-sm font-black text-white transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60">
          {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          {loading ? "در حال ذخیره…" : "ثبت رمز دائمی"}
        </button>
      </section>
    </main>
  );
}
