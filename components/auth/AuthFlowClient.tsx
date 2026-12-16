"use client";

import { onboardingHref } from "@/lib/onboarding/navigation";

import { OtpVerificationLockMessage, useOtpVerificationLock } from "@/components/auth/OtpVerificationLock";
import { applyOtpInput } from "@/components/auth/otp-input";
import Image from "next/image";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Gift,
  Loader2,
  LockKeyhole,
  Mail,
  Phone,
  RefreshCw,
  User,
} from "lucide-react";
import { normalizeIranPhone, validatePhone } from "@/lib/auth/phone";
import { normalizeEmail, validateEmail } from "@/lib/auth/identity";
import { validateUsernamePolicy } from "@/lib/auth/username-policy";
import {
  clearPendingEmailCodeSession,
  readPendingEmailCodeSession,
  savePendingEmailCodeSession,
  secondsUntil,
  SIGN_IN_EMAIL_CODE_SESSION_KEY,
} from "@/lib/auth/client-email-code-session";

type AuthMode = "mobile" | "email";
type AuthStep = "login" | "verify" | "profile" | "success";
type AccountMode = "personal" | "business";
type OrganizationKind = "startup" | "company" | "brand" | "team" | "other";


const organizationOptions: ReadonlyArray<{ value: OrganizationKind; label: string }> = [
  { value: "startup", label: "استارتاپ" },
  { value: "company", label: "شرکت" },
  { value: "brand", label: "برند" },
  { value: "team", label: "تیم" },
  { value: "other", label: "سایر" },
];

type OrganizationMenuPosition = { top: number; left: number; width: number; maxHeight: number };

function getOrganizationMenuPosition(trigger: HTMLButtonElement | null): OrganizationMenuPosition | null {
  const rect = trigger?.getBoundingClientRect();
  if (!rect) return null;
  const pad = 12;
  const width = Math.min(rect.width, window.innerWidth - pad * 2);
  const maxHeight = Math.min(252, Math.max(120, window.innerHeight - pad * 2));
  const below = window.innerHeight - rect.bottom;
  const above = rect.top;
  const top = below >= Math.min(maxHeight, 180) || below >= above
    ? Math.min(rect.bottom + 6, window.innerHeight - maxHeight - pad)
    : Math.max(pad, rect.top - maxHeight - 6);
  return { top: Math.max(pad, top), left: Math.max(pad, Math.min(rect.left, window.innerWidth - width - pad)), width, maxHeight };
}

function OrganizationTypeSelect({ value, onChange }: { value: OrganizationKind; onChange: (value: OrganizationKind) => void }) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<OrganizationMenuPosition | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (!open) return;
    const syncPosition = () => {
      const nextPosition = getOrganizationMenuPosition(triggerRef.current);
      if (nextPosition) setPosition(nextPosition);
    };
    const onOutsideClick = (event: MouseEvent) => {
      if (!triggerRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setOpen(false); triggerRef.current?.focus(); }
    };
    window.addEventListener("resize", syncPosition);
    window.addEventListener("scroll", syncPosition, true);
    document.addEventListener("mousedown", onOutsideClick);
    document.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("resize", syncPosition);
      window.removeEventListener("scroll", syncPosition, true);
      document.removeEventListener("mousedown", onOutsideClick);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const select = (next: OrganizationKind) => {
    onChange(next);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-label="نوع مجموعه"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (open) { setOpen(false); return; }
          setPosition(getOrganizationMenuPosition(triggerRef.current));
          setActiveIndex(organizationOptions.findIndex((item) => item.value === value));
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            if (!open) {
              setPosition(getOrganizationMenuPosition(triggerRef.current));
              setActiveIndex(organizationOptions.findIndex((item) => item.value === value));
              setOpen(true);
            }
            else setActiveIndex((index) => (index + (event.key === "ArrowDown" ? 1 : organizationOptions.length - 1)) % organizationOptions.length);
          } else if (event.key === "Enter" && open) {
            event.preventDefault();
            select(organizationOptions[activeIndex].value);
          }
        }}
        className={`flex h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border bg-white px-3 text-right text-xs font-extrabold text-slate-700 transition-all duration-200 hover:border-violet-300 focus-visible:border-violet-400 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-100 ${open ? "border-violet-300 ring-4 ring-violet-100" : "border-violet-100"}`}
      >
        <span>{organizationOptions.find((item) => item.value === value)?.label}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-violet-600 transition-transform duration-200 ${open ? "rotate-180" : ""}`} />
      </button>
      {open && position && createPortal(
        <div ref={menuRef} dir="rtl" role="listbox" aria-label="نوع مجموعه" className="ravaj-connection-scroll fixed z-[120] overflow-y-auto overscroll-contain rounded-2xl border border-violet-100 bg-white p-1.5 shadow-[0_18px_48px_rgba(76,29,149,0.18)]" style={position}>
          {organizationOptions.map((item, index) => (
            <button key={item.value} type="button" role="option" aria-selected={item.value === value}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => select(item.value)}
              className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-right text-xs font-extrabold transition-colors ${index === activeIndex ? "bg-violet-50 text-violet-700" : "text-slate-700 hover:bg-violet-50"}`}>
              {item.label}
              {item.value === value ? <Check className="h-4 w-4 text-violet-600" /> : null}
            </button>
          ))}
        </div>, document.body)}
    </>
  );
}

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

function StepDots({ step }: { step: AuthStep }) {
  const current = step === "login" ? 1 : step === "verify" ? 2 : step === "profile" ? 3 : 4;
  return (
    <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-slate-400">
      <span>مرحله {current} از 4</span>
      <div className="mr-2 flex items-center gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((item) => (
          <span key={item} className={`h-2 rounded-full transition-all duration-300 ${item === current ? "w-7 bg-violet-700" : item < current ? "w-2 bg-violet-300" : "w-2 bg-slate-200"}`} />
        ))}
      </div>
    </div>
  );
}

function LeftHero({ isSuccess }: { isSuccess: boolean }) {
  return (
    <aside className="relative flex h-full min-h-[650px] flex-col justify-between overflow-hidden bg-[#5522c8] p-8 text-white xl:p-12">
      <div className="relative z-10 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/12 ring-1 ring-white/20">
          <Image src="/icons/ravaj.svg" alt="لوگوی رواج" width={34} height={34} priority unoptimized className="h-9 w-9 object-contain" />
        </span>
        <div><p className="text-xl font-black">رواج</p><p className="mt-0.5 text-xs font-bold text-violet-100">کشف و رشد محصول‌های تازه</p></div>
      </div>
      <div className="relative z-10 py-4 text-center">
        <div className="mx-auto flex max-w-[380px] justify-center"><Image src={isSuccess ? images.success : images.hero} alt={isSuccess ? "تصویرسازی موفقیت ورود به رواج" : "تصویر سه‌بعدی برند رواج"} width={620} height={620} priority className="h-auto w-full object-contain drop-shadow-[0_26px_40px_rgba(20,8,70,0.3)]" /></div>
        <h2 className="mt-2 text-2xl font-black leading-tight xl:text-3xl">{isSuccess ? "ورودت با موفقیت انجام شد" : "خوش آمدی به فضای رواج"}</h2>
        <p className="mx-auto mt-2 max-w-[320px] text-sm font-bold leading-6 text-violet-100">{isSuccess ? "همه‌چیز آماده است تا مسیرت را در رواج ادامه بدهی." : "با ورود به حساب، مسیر کشف محصول‌ها و همراهی‌های مورد علاقه‌ات را ادامه بده."}</p>
      </div>
      <div aria-hidden="true" className="relative z-10 h-12" />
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
    <div className="text-right">
      <p className="text-sm font-black text-violet-700">حساب رواج</p>
      <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">ورود یا ثبت‌نام</h1>
      <p className="mt-2 max-w-[390px] text-sm font-bold leading-7 text-slate-500">با شماره موبایل یا ایمیل، کد یک‌بارمصرف دریافت کن.</p>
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
  const [accountMode, setAccountMode] = useState<AccountMode>("personal");
  const [organizationName, setOrganizationName] = useState("");
  const [organizationType, setOrganizationType] = useState<OrganizationKind>("startup");
  const [organizationWebsite, setOrganizationWebsite] = useState("");
  const [organizationIndustry, setOrganizationIndustry] = useState("");
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [pendingAction, setPendingAction] = useState<"request-code" | "verify-code" | "profile" | null>(null);
  const loading = pendingAction !== null;
  const requestingCode = pendingAction === "request-code";
  const verifyingCode = pendingAction === "verify-code";
  const [error, setError] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [redirectTo] = useState(initialRedirectTarget);
  const otpInputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const requestOtpInFlightRef = useRef(false);
  const verifyInFlightRef = useRef(false);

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
  const { lockedFor, acceptLock } = useOtpVerificationLock(normalizedIdentifier);

  async function requestOtp() {
    if (lockedFor > 0 || requestOtpInFlightRef.current || verifyInFlightRef.current ||
        (step === "verify" && resendIn > 0)) return;

    const valid = mode === "email" ? validateEmail(email) : validatePhone(phone);
    if (!valid.ok) {
      setError(valid.message);
      return;
    }
    const identifier = "email" in valid ? valid.email : valid.phone;
    requestOtpInFlightRef.current = true;
    setPendingAction("request-code");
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
      if (!res.ok || !data.ok) {
        if (acceptLock(data)) {
          setError("برای ادامه، کد تازه بگیر.");
          return;
        }
        throw new Error(data.message || "ارسال کد با خطا روبه‌رو شد.");
      }
      const now = Date.now();
      const expiresIn = Math.max(60, Number(data.expiresIn) || 90);
      const resendAfter = Math.max(1, Number(data.resendAfter) || 90);
      setDevCode(data.devCode ?? "");
      setCode(Array(OTP_LENGTH).fill(""));
      setResendIn(resendAfter);
      setStep("verify");
      if (mode === "email") {
        savePendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY, {
          email: identifier,
          expiresAt: now + expiresIn * 1_000,
          resendAt: now + resendAfter * 1_000,
          requestId: typeof data.requestId === "string" ? data.requestId : undefined,
        });
      } else {
        clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "ارسال کد با خطا روبه‌رو شد.");
    } finally {
      requestOtpInFlightRef.current = false;
      setPendingAction(null);
    }
  }

  function setOtpValue(index: number, value: string) {
    if (lockedFor > 0) return;
    const { next, focusIndex } = applyOtpInput(code, index, value);
    setCode(next);
    if (focusIndex !== index) otpInputRefs.current[focusIndex]?.focus();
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
    if (lockedFor > 0 || verifyInFlightRef.current || requestOtpInFlightRef.current) return;
    const value = code.join("");
    if (value.length !== OTP_LENGTH) {
      setError("کد ۵ رقمی را کامل وارد کن.");
      return;
    }
    verifyInFlightRef.current = true;
    setPendingAction("verify-code");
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
      if (!res.ok) {
        if (acceptLock(data)) {
          setCode(Array(OTP_LENGTH).fill(""));
          setDevCode("");
          setError("برای ادامه، کد تازه بگیر.");
          return;
        }
        if (data.code === "OTP_INVALID_CODE") {
          setCode(Array(OTP_LENGTH).fill(""));
          window.requestAnimationFrame(() => otpInputRefs.current[0]?.focus());
        }
        throw new Error(data.message || "کد واردشده صحیح نیست.");
      }
      if (mode === "email") clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
      const serverRedirect =
        typeof data.redirectTo === "string" &&
        data.redirectTo.startsWith("/") &&
        !data.redirectTo.startsWith("//")
          ? data.redirectTo
          : data.user?.profileCompleted
            ? "/me"
            : "/complete-profile";

      if (serverRedirect === "/complete-profile") {
        setStep("profile");
      } else if (serverRedirect !== "/me") {
        window.location.assign(serverRedirect);
      } else {
        setStep("success");
        window.setTimeout(() => (window.location.href = redirectTo), 900);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "کد واردشده صحیح نیست.");
    } finally {
      verifyInFlightRef.current = false;
      setPendingAction(null);
    }
  }

  async function completeProfile() {
    const usernameResult = validateUsernamePolicy(username, { optional: true });
    if (!usernameResult.ok) {
      setError(usernameResult.message);
      return;
    }

    setPendingAction("profile");
    setError("");
    try {
      const res = await fetch("/api/auth/complete-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name,
          username: usernameResult.username ?? undefined,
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
      window.location.assign(onboardingHref(redirectTo));
    } catch (err) {
      setError(err instanceof Error ? err.message : "ذخیره مشخصات با خطا روبه‌رو شد.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <main lang="fa" dir="rtl" className="flex min-h-dvh items-center justify-center bg-[#f7f7fb] px-4 py-5 text-right sm:px-6 sm:py-8 lg:grid lg:place-items-center lg:py-4">
      <section className="mx-auto grid min-h-0 w-full max-w-6xl grid-rows-[minmax(0,1fr)] overflow-hidden rounded-[2rem] border border-slate-200 bg-white shadow-[0_24px_90px_rgba(30,24,65,0.12)] lg:min-h-[650px] lg:grid-rows-none lg:grid-cols-[0.92fr_1.08fr] lg:[direction:ltr]">
        <div dir="rtl" className="hidden lg:block">
          <LeftHero isSuccess={isSuccess} />
        </div>

        <div dir="rtl" className="flex min-h-0 flex-col justify-center overflow-y-auto px-5 py-6 sm:px-10 sm:py-7 lg:min-h-[650px] lg:px-14 xl:px-20">
          <section className="mx-auto w-full max-w-[430px]">
            {step === "login" ? (
              <div className="mb-7 flex items-center justify-between gap-4">
                <Link href="/" aria-label="بازگشت به صفحه اصلی رواج" className="ravaj-back-link"><ArrowRight className="h-4 w-4" /> بازگشت به صفحه اصلی</Link>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-50 px-3 py-1.5 text-[11px] font-black text-violet-700"><LockKeyhole className="h-3.5 w-3.5" /> ورود با کد</span>
              </div>
            ) : null}
            <AuthCardHeader step={step} identifier={normalizedIdentifier} mode={mode} />

            {step === "login" ? (
              <div className="pt-2">
                <div className={`mt-7 grid ${emailEnabled ? "grid-cols-2" : "grid-cols-1"} gap-1 rounded-[22px] border border-violet-100 bg-white p-1 shadow-[0_8px_24px_rgba(91,33,182,0.06)]`} role="tablist" aria-label="روش دریافت کد">
                  <button type="button" role="tab" aria-selected={mode === "mobile"} onClick={() => { setMode("mobile"); setError(""); }} className={`flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] px-3 text-sm font-extrabold transition ${mode === "mobile" ? "bg-violet-50 text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-500 hover:bg-slate-50 hover:text-violet-700"}`}>
                    <Phone className="h-5 w-5" /> شماره موبایل
                  </button>
                  {emailEnabled ? (
                    <button type="button" role="tab" aria-selected={mode === "email"} onClick={() => { setMode("email"); setError(""); }} className={`flex h-12 cursor-pointer items-center justify-center gap-2 rounded-[18px] px-3 text-sm font-extrabold transition ${mode === "email" ? "bg-violet-50 text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-500 hover:bg-slate-50 hover:text-violet-700"}`}>
                      <Mail className="h-5 w-5" /> ایمیل
                    </button>
                  ) : null}
                </div>

                {mode === "email" ? (
                  <div className="mt-6">
                    <label htmlFor="auth-login-email" className="mb-2 block text-sm font-black text-slate-700">آدرس ایمیل</label>
                    <div className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">
                      <Mail className="h-5 w-5 shrink-0 text-violet-600" aria-hidden="true" />
                      <input id="auth-login-email" dir="rtl" inputMode="email" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") requestOtp(); }} placeholder="email@example.com" className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" />
                    </div>
                  </div>
                ) : (
                  <div className="mt-6">
                    <label htmlFor="auth-login-phone" className="mb-2 block text-sm font-black text-slate-700">شماره موبایل</label>
                    <div dir="rtl" className="flex h-12 items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 transition focus-within:border-violet-400 focus-within:ring-4 focus-within:ring-violet-100">
                      <Phone className="h-5 w-5 shrink-0 text-violet-600" aria-hidden="true" />
                      <input id="auth-login-phone" dir="rtl" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); if (error) setError(""); }} onKeyDown={(e) => { if (e.key === "Enter") requestOtp(); }} placeholder="09123456789" className="min-w-0 flex-1 bg-transparent py-3 text-right text-sm font-bold text-slate-900 outline-none placeholder:text-right placeholder:text-slate-400" />
                    </div>
                  </div>
                )}

                <button type="button" dir="ltr" onClick={requestOtp} aria-busy={requestingCode} disabled={loading || lockedFor > 0} className="group relative mt-6 inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 text-sm font-black text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />}<span dir="rtl">دریافت کد ورود</span>
                </button>
                <Link href="/auth/password" className="ravaj-back-link ravaj-back-link--violet mx-auto mt-5"><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /> ورود با رمز عبور</Link>
                <OtpVerificationLockMessage seconds={lockedFor} />
                <ErrorBox error={lockedFor > 0 ? "" : error} />
                <p className="mt-5 text-center text-[11px] font-bold leading-5 text-slate-400">با ادامه دادن، قوانین استفاده و حریم خصوصی رواج را می‌پذیری.</p>
              </div>
            ) : null}

            {step === "verify" ? (
              <div className="mt-4">
                {devCode ? (
                  <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center">
                    <p className="text-[11px] font-bold text-amber-700">حالت توسعه: کد تایید برای تست محلی نمایش داده شده است.</p>
                    <button type="button" dir="ltr" disabled={loading || lockedFor > 0} onClick={() => { setCode(devCode.split("").slice(0, OTP_LENGTH)); setError(""); }} className="mt-1 inline-block cursor-pointer rounded-xl bg-white px-4 py-1 text-2xl font-black tracking-[0.4em] text-amber-700 shadow-sm transition hover:bg-amber-100" title="برای وارد کردن خودکار کلیک کن">
                      {devCode}
                    </button>
                  </div>
                ) : null}

                <div className="grid grid-cols-5 gap-2 sm:gap-3" dir="ltr">
                  {code.map((value, index) => (
                    <input
                      key={index}
                      ref={(node) => { otpInputRefs.current[index] = node; }}
                      aria-label={`رقم ${index + 1} کد تایید`}
                      inputMode="numeric"
                      autoComplete={index === 0 ? "one-time-code" : "off"}
                      autoFocus={index === 0}
                      value={value}
                      disabled={loading || lockedFor > 0}
                      onFocus={(event) => event.currentTarget.select()}
                      onChange={(event) => setOtpValue(index, event.target.value)}
                      onPaste={(event) => {
                        const pasted = event.clipboardData.getData("text");
                        if (!pasted) return;
                        event.preventDefault();
                        setOtpValue(index, pasted);
                      }}
                      onKeyDown={(event) => handleOtpKeyDown(index, event.key)}
                      className="h-12 rounded-2xl border border-violet-200 bg-white text-center text-xl font-black text-slate-950 shadow-sm shadow-violet-100 outline-none focus:border-violet-600 focus:ring-4 focus:ring-violet-100 sm:h-14"
                    />
                  ))}
                </div>

                <button type="button" dir="ltr" onClick={verify} aria-busy={verifyingCode} disabled={loading || lockedFor > 0} className="group relative mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 disabled:opacity-60">
                  {verifyingCode ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />}<span dir="rtl">تایید و ادامه</span>
                </button>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button type="button" onClick={() => { if (mode === "email") clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY); setCode(Array(OTP_LENGTH).fill("")); setStep("login"); setError(""); }} disabled={loading} className="ravaj-back-link disabled:cursor-not-allowed disabled:opacity-60">
                    {mode === "email" ? "تغییر ایمیل" : "تغییر شماره"}
                  </button>
                  <button type="button" onClick={requestOtp} aria-busy={requestingCode} disabled={loading || resendIn > 0 || lockedFor > 0} className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-violet-50 px-4 py-2.5 text-xs font-extrabold text-violet-700 transition hover:bg-violet-100 disabled:cursor-not-allowed disabled:opacity-55">
                    <RefreshCw className={`h-4 w-4 ${requestingCode ? "motion-safe:animate-spin" : ""}`} />
                    {resendIn > 0 ? `ارسال دوباره تا ${resendIn} ثانیه` : "ارسال دوباره کد"}
                  </button>
                </div>
                <OtpVerificationLockMessage seconds={lockedFor} />
                <ErrorBox error={lockedFor > 0 ? "" : error} />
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
                    <input dir="ltr" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="اختیاری؛ حداقل یک حرف انگلیسی" className="w-full bg-transparent text-left text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300" />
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
                      onClick={() => setAccountMode("business")}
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
                      <OrganizationTypeSelect value={organizationType} onChange={setOrganizationType} />
                      <input dir="ltr" value={organizationWebsite} onChange={(e) => setOrganizationWebsite(e.target.value)} placeholder="website.ir (اختیاری)" className="h-11 rounded-2xl border border-violet-100 bg-white px-3 text-left text-xs font-bold text-slate-700 outline-none focus:border-violet-300" />
                    </div>
                    <input value={organizationIndustry} onChange={(e) => setOrganizationIndustry(e.target.value)} placeholder="حوزه فعالیت (اختیاری)" className="h-11 w-full rounded-2xl border border-violet-100 bg-white px-3 text-right text-xs font-bold text-slate-700 outline-none focus:border-violet-300" />
                    <p className="text-[11px] font-bold leading-5 text-slate-400">اطلاعات ثبتی و مالی شرکت فقط هنگام فعال‌سازی تسویه یا خدمات مالی دریافت می‌شود.</p>
                  </div>
                ) : null}

                <button type="button" dir="ltr" onClick={completeProfile} disabled={loading} className="group relative mt-2 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 disabled:opacity-60">
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-5 w-5" />}<span dir="rtl">ورود به رواج</span>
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
