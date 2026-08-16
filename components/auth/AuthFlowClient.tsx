"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  AtSign,
  Bookmark,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Gift,
  Heart,
  Home,
  Loader2,
  LockKeyhole,
  Mail,
  Phone,
  RefreshCw,
  Rocket,
  SendHorizontal,
  User,
  UsersRound,
} from "lucide-react";
import { normalizeIranPhone, toEnglishDigits, validatePhone } from "@/lib/auth/phone";
import { normalizeEmail, validateEmail } from "@/lib/auth/identity";
import {
  clearPendingEmailCodeSession,
  readPendingEmailCodeSession,
  savePendingEmailCodeSession,
  secondsUntil,
  SIGN_IN_EMAIL_CODE_SESSION_KEY,
} from "@/lib/auth/client-email-code-session";

type AuthMode = "mobile" | "email";
type AuthStep = "login" | "verify" | "profile" | "success";
type Role = "explorer" | "maker" | "both";
type AccountMode = "personal" | "business";
type OrganizationKind = "startup" | "company" | "brand" | "team" | "other";

type AuthFlowClientProps = {
  initialStep?: AuthStep;
  initialProfile?: { name?: string | null; username?: string | null; role?: string | null };
  emailEnabled?: boolean;
};

const OTP_LENGTH = 5;

function initialReferralCode() {
  if (typeof document === "undefined") return "";
  const match = document.cookie.match(/(?:^|;\s*)ravaj_ref=([^;]+)/);
  return match ? decodeURIComponent(match[1]).toUpperCase() : "";
}

function initialRedirectTarget() {
  if (typeof window === "undefined") return "/me";
  const requestedNext = new URLSearchParams(window.location.search).get("next");
  return requestedNext?.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.startsWith("/auth")
    ? requestedNext
    : "/me";
}

const images = {
  hero: "/images/auth/rawag-auth-hero.webp",
  success: "/images/auth/auth-success.webp",
};

const featureCards = [
  { title: "ذخیره محصول‌ها", description: "محصول‌های مورد علاقه‌ات را ذخیره کن و بعداً راحت‌تر پیدا کن.", icon: Bookmark, tone: "violet" },
  { title: "ثبت نیاز", description: "نیازت را ثبت کن تا پیشنهادهای مناسب‌تری دریافت کنی.", icon: SendHorizontal, tone: "green" },
  { title: "دنبال کردن همراهی‌ها", description: "همراهی‌ها و به‌روزرسانی‌های مورد نظرت را دنبال کن و از جدیدها باخبر باش.", icon: UsersRound, tone: "amber" },
];

function StepDots({ step }: { step: AuthStep }) {
  const current = step === "login" ? 1 : step === "verify" ? 2 : step === "profile" ? 3 : 4;
  return (
    <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-slate-400">
      <span>مرحله {current} از ۴</span>
      <div className="mr-2 flex items-center gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((item) => (
          <span key={item} className={`h-2 rounded-full transition-all duration-300 ${item === current ? "w-7 bg-violet-700" : item < current ? "w-2 bg-violet-300" : "w-2 bg-slate-200"}`} />
        ))}
      </div>
    </div>
  );
}

function FeatureList() {
  return (
    <div className="mx-auto mt-4 w-full max-w-[25rem] space-y-2.5 sm:mt-5 lg:mt-6 [@media(max-height:760px)]:hidden">
      {featureCards.map((item) => (
        <article key={item.title} className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-violet-100 bg-white/80 p-2.5 shadow-md shadow-violet-100/40 backdrop-blur transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white hover:shadow-lg hover:shadow-violet-100 sm:p-3">
          <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition duration-200 group-hover:scale-105 ${item.tone === "green" ? "bg-emerald-50 text-emerald-600" : item.tone === "amber" ? "bg-amber-50 text-amber-600" : "bg-violet-50 text-violet-700"}`}>
            <item.icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-950">{item.title}</h3>
            <p className="mt-0.5 text-xs font-medium leading-5 text-slate-500">{item.description}</p>
          </div>
        </article>
      ))}
    </div>
  );
}

function LeftHero({ isSuccess }: { isSuccess: boolean }) {
  return (
    <aside className="relative flex min-h-full flex-col items-center justify-center text-center lg:items-center">
      <span className="pointer-events-none absolute right-10 top-12 h-4 w-4 rotate-12 rounded bg-amber-400" />
      <span className="pointer-events-none absolute left-10 top-24 h-5 w-5 rounded-full bg-violet-700/80" />
      <span className="pointer-events-none absolute right-6 top-36 grid h-12 w-12 place-items-center rounded-full bg-white/70 text-red-500 shadow-lg shadow-violet-100">
        <Heart className="h-6 w-6 fill-current" aria-hidden="true" />
      </span>
      <div className="relative mx-auto w-full max-w-[15.5rem] sm:max-w-[18.5rem] lg:max-w-[21rem] xl:max-w-[23rem] [@media(max-height:760px)]:max-w-[16rem]">
        <div className="absolute inset-8 rounded-full bg-violet-200/45 blur-3xl" />
        <Image src={isSuccess ? images.success : images.hero} alt={isSuccess ? "تصویرسازی موفقیت ورود به رواج" : "تصویرسازی سه‌بعدی رواج برای ورود و ثبت‌نام"} width={560} height={560} priority className="relative z-10 h-auto w-full object-contain drop-shadow-[0_30px_65px_rgba(109,40,217,0.22)]" />
      </div>
      <div className="mt-2">
        <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl lg:text-[1.65rem]">
          <span className="text-amber-500">✨</span> <span className="text-violet-700">رواج،</span> مخصوص تو.
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">محصول‌ها، همراهی‌ها و فرصت‌های بهتر را کشف کن و به خواسته‌هات برس.</p>
      </div>
      <FeatureList />
    </aside>
  );
}

function AuthCardHeader({ step, identifier, mode }: { step: AuthStep; identifier: string; mode: AuthMode }) {
  if (step === "verify") {
    return (
      <div className="text-center">
        <StepDots step={step} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3.5 py-1.5 text-xs font-extrabold text-violet-700">
          <LockKeyhole className="h-4 w-4" /> {mode === "email" ? "تایید ایمیل" : "تایید شماره موبایل"}
        </div>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">کد <span className="text-violet-700">تایید</span> را وارد کن</h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs font-medium leading-5 text-slate-500 sm:text-sm">کد ۵ رقمی برای {identifier || "راه ارتباطی واردشده"} ارسال شد.</p>
      </div>
    );
  }
  if (step === "profile") {
    return (
      <div className="text-center">
        <StepDots step={step} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3.5 py-1.5 text-xs font-extrabold text-violet-700">
          <User className="h-4 w-4" /> تکمیل ثبت‌نام
        </div>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">حساب کاربری‌ات را <span className="text-violet-700">کامل</span> کن</h1>
        <p className="mx-auto mt-1.5 max-w-md text-xs font-medium leading-5 text-slate-500 sm:text-sm [@media(max-height:680px)]:hidden">فقط چند اطلاعات کوتاه باقی مانده تا وارد رواج شوی.</p>
      </div>
    );
  }
  if (step === "success") {
    return (
      <div className="text-center">
        <StepDots step={step} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> ورود موفق
        </div>
        <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">با موفقیت وارد <span className="text-violet-700">رواج</span> شدی</h1>
        <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">حالا می‌توانی محصول‌ها را ذخیره کنی، نیازت را ثبت کنی و همراهی‌هایت را دنبال کنی.</p>
      </div>
    );
  }
  return (
    <div className="text-center">
      <div className="inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs font-extrabold text-violet-700">
        <LockKeyhole className="h-4 w-4" /> ورود / ثبت‌نام
      </div>
      <h1 className="mt-3 text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">به <span className="text-violet-700">رواج</span> خوش آمدی</h1>
      <p className="mx-auto mt-1.5 max-w-md text-xs font-medium leading-5 text-slate-500 sm:text-sm [@media(max-height:620px)]:hidden">وارد شو تا محصول‌ها را ذخیره کنی، نیازت را ثبت کنی و همراهی‌هایت را دنبال کنی.</p>
    </div>
  );
}

function ErrorBox({ error }: { error: string }) {
  if (!error) return null;
  return <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-xs font-bold leading-6 text-rose-600">{error}</div>;
}

export default function AuthFlowClient({ initialStep = "login", initialProfile, emailEnabled = true }: AuthFlowClientProps = {}) {
  const [mode, setMode] = useState<AuthMode>("mobile");
  const [step, setStep] = useState<AuthStep>(initialStep);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [devCode, setDevCode] = useState("");
  const [name, setName] = useState(initialProfile?.name ?? "");
  const [username, setUsername] = useState(initialProfile?.username ?? "");
  const [role, setRole] = useState<Role>(initialProfile?.role === "maker" || initialProfile?.role === "both" ? initialProfile.role : "explorer");
  const [accountMode, setAccountMode] = useState<AccountMode>("personal");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationType, setOrganizationType] = useState<OrganizationKind>("startup");
  const [organizationWebsite, setOrganizationWebsite] = useState("");
  const [organizationIndustry, setOrganizationIndustry] = useState("");
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [redirectTo] = useState(initialRedirectTarget);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!emailEnabled || initialStep !== "login") return;
    const pending = readPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
    if (!pending) return;

    queueMicrotask(() => {
      setMode("email");
      setEmail(pending.email);
      setCode(Array(OTP_LENGTH).fill(""));
      setStep("verify");
      setResendIn(secondsUntil(pending.resendAt));
      if (secondsUntil(pending.expiresAt) === 0) {
        setError("اعتبار کد قبلی تمام شده است؛ برای دریافت کد تازه، ارسال دوباره را بزن.");
      }
    });
  }, [emailEnabled, initialStep]);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1_000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  const isSuccess = step === "success";
  const normalizedPhone = normalizeIranPhone(phone);
  const normalizedIdentifier = mode === "email" ? normalizeEmail(email) : normalizedPhone;

  async function requestOtp() {
    const valid = mode === "email" ? validateEmail(email) : validatePhone(phone);
    if (!valid.ok) {
      setError(valid.message);
      return;
    }
    const identifier = "email" in valid ? valid.email : valid.phone;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/request-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier,
          channel: mode === "email" ? "email" : "sms",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.message || "ارسال کد با خطا روبه‌رو شد.");
      const now = Date.now();
      const expiresIn = Math.max(60, Number(data.expiresIn) || 300);
      setDevCode(data.devCode ?? "");
      setCode(Array(OTP_LENGTH).fill(""));
      setResendIn(60);
      setStep("verify");
      if (mode === "email") {
        savePendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY, {
          email: identifier,
          expiresAt: now + expiresIn * 1_000,
          resendAt: now + 60_000,
          requestId: typeof data.requestId === "string" ? data.requestId : undefined,
        });
      } else {
        clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
      }
      window.setTimeout(() => otpInputRefs.current[0]?.focus(), 50);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال کد با خطا روبه‌رو شد.");
    } finally {
      setLoading(false);
    }
  }

  function setOtpValue(index: number, rawValue: string) {
    const digits = toEnglishDigits(rawValue).replace(/\D/g, "");
    if (!digits) {
      const next = [...code];
      next[index] = "";
      setCode(next);
      return;
    }
    const next = [...code];
    digits.slice(0, OTP_LENGTH - index).split("").forEach((digit, offset) => {
      next[index + offset] = digit;
    });
    setCode(next);
    const nextIndex = Math.min(index + digits.length, OTP_LENGTH - 1);
    otpInputRefs.current[nextIndex]?.focus();
    if (error) setError("");
  }

  function handleOtpKeyDown(index: number, key: string) {
    if (key === "Backspace" && !code[index] && index > 0) {
      const next = [...code];
      next[index - 1] = "";
      setCode(next);
      otpInputRefs.current[index - 1]?.focus();
    }
    if (key === "ArrowLeft" && index < OTP_LENGTH - 1) otpInputRefs.current[index + 1]?.focus();
    if (key === "ArrowRight" && index > 0) otpInputRefs.current[index - 1]?.focus();
  }

  async function verify() {
    const value = code.join("");
    if (value.length !== OTP_LENGTH) {
      setError("کد ۵ رقمی را کامل وارد کن.");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/verify-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: normalizedIdentifier,
          channel: mode === "email" ? "email" : "sms",
          code: value,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "کد واردشده صحیح نیست.");
      if (mode === "email") clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
      if (data.user?.profileCompleted) {
        setStep("success");
        window.setTimeout(() => (window.location.href = redirectTo), 900);
      } else {
        setStep("profile");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "کد واردشده صحیح نیست.");
    } finally {
      setLoading(false);
    }
  }

  async function completeProfile() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/complete-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          username: username || undefined,
          role,
          referralCode: referralCode.trim() || undefined,
          accountMode,
          ...(accountMode === "business"
            ? {
                organizationName: organizationName.trim(),
                organizationType,
                organizationWebsite: organizationWebsite.trim() || undefined,
                organizationIndustry: organizationIndustry.trim() || undefined,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "ذخیره مشخصات با خطا روبه‌رو شد.");
      setStep("success");
      window.setTimeout(() => (window.location.href = redirectTo), 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره مشخصات با خطا روبه‌رو شد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main lang="fa" dir="rtl" className="relative h-dvh overflow-hidden bg-[#fbfbff] px-3 py-3 text-right [direction:rtl] sm:px-5 lg:px-8">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 top-10 h-96 w-96 rounded-full bg-violet-200/35 blur-3xl" />
        <div className="absolute left-0 top-32 h-96 w-96 rounded-full bg-amber-100/40 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[22rem] w-[22rem] rounded-full bg-violet-100/45 blur-3xl" />
      </div>

      <section className="mx-auto grid h-full max-w-7xl items-center gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:gap-9 lg:[direction:ltr]">
        <div dir="rtl" className="order-2 hidden lg:order-1 lg:block">
          <LeftHero isSuccess={isSuccess} />
        </div>

        <div dir="rtl" className="order-1 lg:order-2 [@media(max-height:620px)]:origin-center [@media(max-height:620px)]:scale-[0.88] [@media(max-height:520px)]:scale-[0.78] [@media(max-height:440px)]:scale-[0.68]">
          <section className="mx-auto w-full max-w-[32.5rem] overflow-hidden rounded-[2rem] border border-violet-100 bg-white/92 p-4 shadow-2xl shadow-violet-100/65 backdrop-blur-xl transition duration-200 hover:shadow-violet-200/75 sm:p-5 lg:p-6 [@media(max-height:680px)]:p-3.5">
            <AuthCardHeader step={step} identifier={normalizedIdentifier} mode={mode} />

            {step === "login" ? (
              <div>
                <div className={`mt-4 grid ${emailEnabled ? "grid-cols-2" : "grid-cols-1"} rounded-2xl border border-violet-100 bg-white p-1 shadow-inner shadow-violet-100/60`}>
                  <button type="button" onClick={() => { setMode("mobile"); setError(""); }} className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-extrabold transition ${mode === "mobile" ? "bg-violet-50 text-violet-700 ring-1 ring-violet-100" : "text-slate-500 hover:text-violet-700"}`}>
                    <Phone className="h-5 w-5" /> شماره موبایل
                  </button>
                  {emailEnabled ? (
                    <button type="button" onClick={() => { setMode("email"); setError(""); }} className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-extrabold transition ${mode === "email" ? "bg-violet-50 text-violet-700 ring-1 ring-violet-100" : "text-slate-500 hover:text-violet-700"}`}>
                      <Mail className="h-5 w-5" /> ایمیل
                    </button>
                  ) : null}
                </div>

                {mode === "email" ? (
                  <div className="mt-4">
                    <label className="mb-2 block text-sm font-extrabold text-slate-700">آدرس ایمیل</label>
                    <div className="flex h-13 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 focus-within:border-violet-300">
                      <Mail className="h-5 w-5 shrink-0 text-violet-600" />
                      <input dir="ltr" inputMode="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") requestOtp(); }} placeholder="email@example.com" className="h-13 min-w-0 flex-1 bg-transparent text-left text-sm font-bold text-slate-800 outline-none placeholder:text-slate-300" />
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    <label className="mb-2 block text-sm font-extrabold text-slate-700">شماره موبایل</label>
                    <div dir="rtl" className="flex h-13 overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm shadow-violet-100 focus-within:border-violet-300">
                      <span className="flex w-24 shrink-0 items-center justify-center gap-2 border-r border-violet-100 px-3 text-sm font-extrabold text-slate-700">+98 <ChevronDown className="h-4 w-4" /></span>
                      <input dir="ltr" inputMode="numeric" value={phone} onChange={(e) => { setPhone(e.target.value); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") requestOtp(); }} placeholder="09123456789" className="h-13 min-w-0 flex-1 bg-transparent px-4 text-left text-sm font-bold text-slate-800 outline-none placeholder:text-slate-300" />
                    </div>
                  </div>
                )}

                <button type="button" onClick={requestOtp} disabled={loading} className="group relative mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />} دریافت کد ورود
                </button>
                <ErrorBox error={error} />

                <Link href="/" className="group mx-auto mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-7 py-2.5 text-sm font-extrabold text-slate-500 transition hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700">
                  بازگشت به صفحه اصلی <Home className="h-4 w-4" />
                </Link>
              </div>
            ) : null}

            {step === "verify" ? (
              <div className="mt-4">
                {devCode ? (
                  <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center">
                    <p className="text-[11px] font-bold text-amber-700">حالت توسعه: کد تایید برای تست محلی نمایش داده شده است.</p>
                    <button type="button" dir="ltr" onClick={() => { setCode(devCode.split("").slice(0, OTP_LENGTH)); setError(""); }} className="mt-1 inline-block cursor-pointer rounded-xl bg-white px-4 py-1 text-2xl font-black tracking-[0.4em] text-amber-700 shadow-sm transition hover:bg-amber-100" title="برای وارد کردن خودکار کلیک کن">
                      {devCode}
                    </button>
                  </div>
                ) : null}

                <div className="grid grid-cols-5 gap-2 sm:gap-3" dir="ltr" onPaste={(event) => { event.preventDefault(); setOtpValue(0, event.clipboardData.getData("text")); }}>
                  {code.map((value, index) => (
                    <input
                      key={index}
                      ref={(node) => { otpInputRefs.current[index] = node; }}
                      aria-label={`رقم ${index + 1} کد تایید`}
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      maxLength={1}
                      value={value}
                      onChange={(event) => setOtpValue(index, event.target.value)}
                      onKeyDown={(event) => handleOtpKeyDown(index, event.key)}
                      className="h-12 rounded-2xl border border-violet-200 bg-white text-center text-xl font-black text-slate-950 shadow-sm shadow-violet-100 outline-none focus:border-violet-600 focus:ring-4 focus:ring-violet-100 sm:h-14"
                    />
                  ))}
                </div>

                <button type="button" onClick={verify} disabled={loading} className="group relative mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 disabled:opacity-60">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />} تایید و ادامه
                </button>
                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                  <button type="button" onClick={() => { if (mode === "email") clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY); setCode(Array(OTP_LENGTH).fill("")); setStep("login"); setError(""); }} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-4 py-2.5 text-xs font-extrabold text-slate-500 transition hover:bg-violet-50 hover:text-violet-700">
                    {mode === "email" ? "تغییر ایمیل" : "تغییر شماره"}
                  </button>
                  <button type="button" onClick={requestOtp} disabled={loading || resendIn > 0} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-extrabold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-55">
                    <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
                    {resendIn > 0 ? `ارسال دوباره تا ${resendIn} ثانیه` : "ارسال دوباره کد"}
                  </button>
                </div>
                <ErrorBox error={error} />
              </div>
            ) : null}

            {step === "profile" ? (
              <div className="mt-3.5 space-y-2.5">
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-700">نام و نام خانوادگی</label>
                  <div className="flex h-11 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 focus-within:border-violet-300">
                    <User className="h-5 w-5 shrink-0 text-slate-400" />
                    <input value={name} onChange={(e) => setName(e.target.value)} placeholder="مثلاً علی رضایی" className="w-full bg-transparent text-right text-sm font-bold text-slate-800 outline-none placeholder:text-slate-300" />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-700">نام کاربری</label>
                  <div className="flex h-11 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 focus-within:border-violet-300">
                    <AtSign className="h-5 w-5 shrink-0 text-slate-400" />
                    <input dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اختیاری (انگلیسی)" className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300" />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-700">کد معرف <span className="font-bold text-slate-400">(اختیاری)</span></label>
                  <div className="flex h-11 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 focus-within:border-violet-300">
                    <Gift className="h-5 w-5 shrink-0 text-slate-400" />
                    <input dir="ltr" value={referralCode} onChange={(e) => setReferralCode(e.target.value.toUpperCase())} placeholder="اگر کسی دعوتت کرده، کدش را بزن" className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300" />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-700">رواج را برای چه کسی می‌سازی؟</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAccountMode("personal")}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-extrabold transition ${accountMode === "personal" ? "border-violet-500 bg-violet-50 text-violet-700" : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"}`}
                    >
                      <User className="h-4 w-4" /> برای خودم
                    </button>
                    <button
                      type="button"
                      onClick={() => { setAccountMode("business"); if (role === "explorer") setRole("maker"); }}
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-3 py-3 text-xs font-extrabold transition ${accountMode === "business" ? "border-violet-500 bg-violet-50 text-violet-700" : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"}`}
                    >
                      <Building2 className="h-4 w-4" /> تیم یا کسب‌وکار
                    </button>
                  </div>
                </div>

                {accountMode === "business" ? (
                  <div className="space-y-2.5 rounded-2xl border border-violet-100 bg-violet-50/40 p-3">
                    <div>
                      <label className="mb-1.5 block text-xs font-extrabold text-slate-700">نام مجموعه</label>
                      <div className="flex h-11 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4">
                        <Building2 className="h-5 w-5 shrink-0 text-slate-400" />
                        <input value={organizationName} onChange={(e) => setOrganizationName(e.target.value)} placeholder="مثلاً Flow" className="w-full bg-transparent text-right text-sm font-bold text-slate-800 outline-none placeholder:text-slate-300" />
                      </div>
                    </div>
                    <div className="grid gap-2 sm:grid-cols-2">
                      <select value={organizationType} onChange={(e) => setOrganizationType(e.target.value as OrganizationKind)} className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-xs font-extrabold text-slate-700 outline-none focus:border-violet-300">
                        <option value="startup">استارتاپ</option>
                        <option value="company">شرکت</option>
                        <option value="brand">برند</option>
                        <option value="team">تیم</option>
                        <option value="other">سایر</option>
                      </select>
                      <input dir="ltr" value={organizationWebsite} onChange={(e) => setOrganizationWebsite(e.target.value)} placeholder="website.ir (اختیاری)" className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-left text-xs font-bold text-slate-700 outline-none focus:border-violet-300" />
                    </div>
                    <input value={organizationIndustry} onChange={(e) => setOrganizationIndustry(e.target.value)} placeholder="حوزه فعالیت (اختیاری)" className="h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-right text-xs font-bold text-slate-700 outline-none focus:border-violet-300" />
                    <p className="text-[11px] font-bold leading-5 text-slate-400">اطلاعات ثبتی و مالی شرکت فقط هنگام فعال‌سازی تسویه یا خدمات مالی دریافت می‌شود.</p>
                  </div>
                ) : null}

                <div>
                  <label className="mb-1.5 block text-xs font-extrabold text-slate-700">نقش شما</label>
                  <div className="grid grid-cols-3 gap-2">
                    <button type="button" onClick={() => setRole("explorer")} className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-xs font-extrabold transition ${role === "explorer" ? "border-violet-500 bg-violet-50 text-violet-700" : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"}`}>
                      <User className="h-4 w-4" /> کاربر
                    </button>
                    <button type="button" onClick={() => setRole("maker")} className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-xs font-extrabold transition ${role === "maker" ? "border-violet-500 bg-violet-50 text-violet-700" : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"}`}>
                      <Rocket className="h-4 w-4" /> سازنده
                    </button>
                    <button type="button" onClick={() => setRole("both")} className={`flex cursor-pointer items-center justify-center gap-1.5 rounded-2xl border px-2 py-2.5 text-xs font-extrabold transition ${role === "both" ? "border-violet-500 bg-violet-50 text-violet-700" : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"}`}>
                      <UsersRound className="h-4 w-4" /> هر دو
                    </button>
                  </div>
                </div>
                <button type="button" onClick={completeProfile} disabled={loading} className="group relative mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 disabled:opacity-60">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />} ورود به رواج
                </button>
                <ErrorBox error={error} />
              </div>
            ) : null}

            {step === "success" ? (
              <div className="text-center">
                <div className="relative mx-auto mt-6 grid h-28 w-28 place-items-center rounded-[1.75rem] bg-violet-50 shadow-xl shadow-violet-100">
                  <Check className="relative h-16 w-16 text-violet-700" />
                </div>
                <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-700">در حال انتقال به داشبورد...</div>
                <div className="mt-4 grid gap-3">
                  <Link href={redirectTo} className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-4 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition hover:-translate-y-1 hover:bg-violet-800">
                    رفتن به داشبورد <ArrowLeft className="h-5 w-5" />
                  </Link>
                  <Link href="/me?view=product-submit" className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-6 py-4 text-sm font-extrabold text-violet-700 transition hover:-translate-y-1 hover:bg-violet-50">
                    معرفی محصول <Gift className="h-5 w-5" />
                  </Link>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </section>
    </main>
  );
}
