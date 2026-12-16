"use client";

// v3: tablet compacted to fit without modal scrolling while keeping desktop-like two-column layout.

import { OtpVerificationLockMessage, useOtpVerificationLock } from "@/components/auth/OtpVerificationLock";
import { applyOtpInput } from "@/components/auth/otp-input";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { createPortal } from "react-dom";
import {
  clearPendingEmailCodeSession,
  readPendingEmailCodeSession,
  savePendingEmailCodeSession,
  secondsUntil,
  SIGN_IN_EMAIL_CODE_SESSION_KEY,
} from "@/lib/auth/client-email-code-session";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
  UsersRound,
  X,
} from "lucide-react";

type AuthMode = "mobile" | "email";
type AuthStep = "phone" | "otp" | "password";

type VerifyResponse = {
  user?: {
    id: string;
    phone?: string | null;
    email?: string | null;
    profileCompleted?: boolean;
  };
  next?: "complete-profile" | "me";
  redirectTo?: string;
};

type RequestOtpResponse = {
  ok: boolean;
  code?: string;
  retryAfter?: number;
  requestId?: string;
  expiresIn?: number;
  resendAfter?: number;
  devCode?: string;
  message?: string;
};

type AuthModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess?: (payload: VerifyResponse) => void;
  requestOtpUrl?: string;
  verifyOtpUrl?: string;
};

const OTP_LENGTH = 5;
const DEFAULT_EXPIRES_IN = 90;
const DEFAULT_RESEND_AFTER = 90;
const EXIT_ANIMATION_MS = 280;

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

function toEnglishDigits(value: string) {
  return value
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

function normalizeIranPhone(value: string) {
  const digits = toEnglishDigits(value).replace(/\D/g, "");

  if (digits.startsWith("0098")) return `0${digits.slice(4)}`;
  if (digits.startsWith("98")) return `0${digits.slice(2)}`;
  if (digits.startsWith("9")) return `0${digits}`;

  return digits;
}

function isValidIranPhone(value: string) {
  return /^09\d{9}$/.test(normalizeIranPhone(value));
}

function formatSeconds(seconds: number) {
  const minute = Math.floor(seconds / 60);
  const second = seconds % 60;

  if (minute <= 0) return `${second} ثانیه`;

  return `${minute}:${String(second).padStart(2, "0")}`;
}

export default function AuthModal({
  open,
  onClose,
  onSuccess,
  requestOtpUrl = "/api/auth/request-otp",
  verifyOtpUrl = "/api/auth/verify-otp",
}: AuthModalProps) {
  const [mounted, setMounted] = useState(false);
  const [shouldRender, setShouldRender] = useState(open);
  const [isVisible, setIsVisible] = useState(false);

  const [mode, setMode] = useState<AuthMode>("mobile");
  const [step, setStep] = useState<AuthStep>("phone");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState<string[]>(Array(OTP_LENGTH).fill(""));
  const [devCode, setDevCode] = useState<string>("");
  const [requestId, setRequestId] = useState<string>();
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [pendingAction, setPendingAction] = useState<"request-code" | "verify-code" | "password" | null>(null);
  const loading = pendingAction !== null;
  const requestingCode = pendingAction === "request-code";
  const verifyingCode = pendingAction === "verify-code";
  const [error, setError] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
  const requestOtpInFlightRef = useRef(false);
  const autoVerifyAvailableRef = useRef(false);
  const autoVerifyInFlightRef = useRef(false);

  const normalizedPhone = useMemo(() => normalizeIranPhone(phone), [phone]);
  const normalizedEmail = useMemo(() => email.trim().toLowerCase(), [email]);
  const normalizedIdentifier = mode === "email" ? normalizedEmail : normalizedPhone;
  const { lockedFor, acceptLock } = useOtpVerificationLock(normalizedIdentifier);
  const otpValue = otp.join("");
  const canRequestOtp =
    (mode === "email"
      ? /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(normalizedEmail)
      : isValidIranPhone(phone))
    && !loading && lockedFor === 0;
  const canVerifyOtp = otpValue.length === OTP_LENGTH && !loading && lockedFor === 0;

  useEffect(() => {
    queueMicrotask(() => setMounted(true));
  }, []);

  useEffect(() => {
    if (open) {
      queueMicrotask(() => setShouldRender(true));

      const frame = window.requestAnimationFrame(() => {
        setIsVisible(true);
      });

      return () => window.cancelAnimationFrame(frame);
    }

    queueMicrotask(() => setIsVisible(false));

    const timeout = window.setTimeout(() => {
      setShouldRender(false);
    }, EXIT_ANIMATION_MS);

    return () => window.clearTimeout(timeout);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const pending = readPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);

    queueMicrotask(() => {
      autoVerifyAvailableRef.current = false;
      autoVerifyInFlightRef.current = false;
      setOtp(Array(OTP_LENGTH).fill(""));
      setDevCode("");
      setPendingAction(null);
      setError("");
      setPassword("");
      setShowPassword(false);

      if (pending) {
        autoVerifyAvailableRef.current = true;
        setMode("email");
        setStep("otp");
        setPhone("");
        setEmail(pending.email);
        setRequestId(pending.requestId);
        setSecondsLeft(secondsUntil(pending.resendAt));
        if (secondsUntil(pending.expiresAt) === 0) {
          setError("اعتبار کد قبلی تمام شده است؛ برای دریافت کد تازه، ارسال دوباره را بزن.");
        }
        return;
      }

      setMode("mobile");
      setStep("phone");
      setPhone("");
      setEmail("");
      setRequestId(undefined);
      setSecondsLeft(0);
    });
  }, [open]);

  useEffect(() => {
    if (!shouldRender || secondsLeft <= 0) return;

    const timer = window.setInterval(() => {
      setSecondsLeft((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [shouldRender, secondsLeft]);

  useEffect(() => {
    if (step === "otp") {
      window.setTimeout(() => otpRefs.current[0]?.focus(), 120);
    }
  }, [step]);

  useEffect(() => {
    if (!shouldRender) return;

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    document.addEventListener("keydown", handleEscape);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleEscape);
      document.body.style.overflow = "";
    };
  }, [shouldRender, onClose]);

  if (!mounted || !shouldRender) return null;

  async function requestOtp() {
    if (lockedFor > 0 || requestOtpInFlightRef.current || autoVerifyInFlightRef.current ||
        (step === "otp" && secondsLeft > 0)) return;

    if (mode === "email") {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(normalizedEmail)) {
        setError("ایمیل معتبر وارد کن؛ مثلاً name@example.com");
        return;
      }
    } else if (!isValidIranPhone(phone)) {
      setError("شماره موبایل را به‌صورت صحیح وارد کن.");
      return;
    }

    requestOtpInFlightRef.current = true;
    setPendingAction("request-code");
    setError("");

    try {
      const response = await fetch(requestOtpUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          identifier: normalizedIdentifier,
          channel: mode === "email" ? "email" : "sms",
        }),
      });

      const data = (await response.json()) as RequestOtpResponse;

      if (!response.ok || !data.ok) {
        if (acceptLock(data)) {
          setError("برای ادامه، کد تازه بگیر.");
          return;
        }
        throw new Error(data.message || "ارسال کد با خطا روبه‌رو شد.");
      }

      const now = Date.now();
      const expiresIn = Math.max(60, Number(data.expiresIn) || DEFAULT_EXPIRES_IN);
      const resendAfter = Math.max(1, Number(data.resendAfter) || DEFAULT_RESEND_AFTER);
      setRequestId(data.requestId);
      setSecondsLeft(resendAfter);
      autoVerifyAvailableRef.current = true;
      autoVerifyInFlightRef.current = false;
      setOtp(Array(OTP_LENGTH).fill(""));
      setDevCode(data.devCode ?? "");
      setStep("otp");
      if (mode === "email") {
        savePendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY, {
          email: normalizedEmail,
          expiresAt: now + expiresIn * 1_000,
          resendAt: now + resendAfter * 1_000,
          requestId: data.requestId,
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

  async function verifyOtp(valueOverride?: string, automatic = false) {
    if (lockedFor > 0 || autoVerifyInFlightRef.current || requestOtpInFlightRef.current) return;
    const value = valueOverride ?? otpValue;

    if (value.length !== OTP_LENGTH) {
      if (!automatic) setError("کد ۵ رقمی را کامل وارد کن.");
      return;
    }

    if (automatic) {
      if (!autoVerifyAvailableRef.current) return;
      autoVerifyAvailableRef.current = false;
    }

    autoVerifyInFlightRef.current = true;
    setPendingAction("verify-code");
    setError("");

    try {
      const response = await fetch(verifyOtpUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({
          identifier: normalizedIdentifier,
          channel: mode === "email" ? "email" : "sms",
          code: value,
          requestId,
        }),
      });

      const data = (await response.json()) as VerifyResponse & {
        message?: string;
        code?: string;
        retryAfter?: number;
      };

      if (!response.ok) {
        if (acceptLock(data)) {
          setOtp(Array(OTP_LENGTH).fill(""));
          setDevCode("");
          setError("برای ادامه، کد تازه بگیر.");
          return;
        }
        if (data.code === "OTP_INVALID_CODE") {
          setOtp(Array(OTP_LENGTH).fill(""));
          autoVerifyAvailableRef.current = true;
          window.requestAnimationFrame(() => otpRefs.current[0]?.focus());
        }
        throw new Error(data.message || "کد واردشده صحیح نیست.");
      }

      if (mode === "email") clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
      onSuccess?.(data);

      if (data.redirectTo) {
        window.location.assign(data.redirectTo);
        return;
      }

      window.location.assign(
        data.next === "complete-profile" ? "/complete-profile" : "/me",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "کد واردشده صحیح نیست.");
    } finally {
      autoVerifyInFlightRef.current = false;
      setPendingAction(null);
    }
  }

  async function loginWithPassword() {
    if (!normalizedIdentifier || !password) {
      setError("ایمیل یا شماره موبایل و رمز عبور را وارد کن.");
      return;
    }
    if (mode === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i.test(normalizedEmail)) {
      setError("ایمیل معتبر وارد کن.");
      return;
    }
    if (mode === "mobile" && !isValidIranPhone(phone)) {
      setError("شماره موبایل را به‌صورت صحیح وارد کن.");
      return;
    }

    setPendingAction("password");
    setError("");
    try {
      const response = await fetch("/api/auth/password-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: normalizedIdentifier,
          channel: mode === "email" ? "email" : "sms",
          password,
        }),
      });
      const data = (await response.json()) as VerifyResponse & { message?: string };
      if (!response.ok) throw new Error(data.message || "ورود با رمز عبور ناموفق بود.");
      onSuccess?.(data);
      window.location.assign(data.redirectTo || (data.next === "complete-profile" ? "/complete-profile" : "/me"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "ورود با رمز عبور ناموفق بود.");
    } finally {
      setPendingAction(null);
    }
  }

  function updateOtp(index: number, value: string) {
    if (lockedFor > 0) return;
    const { next, focusIndex } = applyOtpInput(otp, index, value);
    setOtp(next);
    if (focusIndex !== index) otpRefs.current[focusIndex]?.focus();
    if (error) setError("");

    const completeCode = next.join("");
    if (completeCode.length === OTP_LENGTH) {
      void verifyOtp(completeCode, true);
    }
  }

  function handleOtpKeyDown(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace" && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }

    if (event.key === "ArrowLeft" && index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }

    if (event.key === "ArrowRight" && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }

    if (event.key === "Enter" && otpValue.length === OTP_LENGTH) {
      void verifyOtp();
    }
  }

  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ravaj-auth-title"
      className="fixed inset-0 z-[100] flex items-end justify-center overflow-y-auto p-0 sm:items-center sm:p-5"
    >
      <style>{`
        @keyframes ravajAuthContentIn {
          from {
            opacity: 0;
            transform: translateY(10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes ravajAuthSideFloat {
          0%, 100% {
            transform: translateY(0) rotate(-3deg);
          }
          50% {
            transform: translateY(-8px) rotate(2deg);
          }
        }

        @keyframes ravajAuthPulse {
          0%, 100% {
            opacity: .62;
            transform: scale(1);
          }
          50% {
            opacity: 1;
            transform: scale(1.08);
          }
        }

        .ravaj-auth-step {
          animation: ravajAuthContentIn 260ms ease-out both;
        }

        .ravaj-auth-float {
          animation: ravajAuthSideFloat 5s ease-in-out infinite;
        }

        .ravaj-auth-pulse {
          animation: ravajAuthPulse 3.2s ease-in-out infinite;
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-auth-step,
          .ravaj-auth-float,
          .ravaj-auth-pulse {
            animation: none;
          }
        }
      `}</style>

      <div
        role="presentation"
        onClick={onClose}
        className={cn(
          "absolute inset-0 bg-slate-950/55 backdrop-blur-sm transition-opacity duration-300 ease-out",
          isVisible ? "opacity-100" : "opacity-0"
        )}
      />

      <section
        className={cn(
          "relative z-10 grid max-h-[calc(100dvh-12px)] w-full max-w-[480px] overflow-hidden overflow-y-auto rounded-t-[30px] bg-white shadow-[0_28px_110px_rgba(15,23,42,0.22)] transition-all duration-300 ease-out sm:max-h-[calc(100dvh-40px)] sm:rounded-[32px] md:max-h-[calc(100dvh-32px)] md:max-w-[860px] md:grid-cols-[230px_minmax(0,1fr)] md:overflow-hidden lg:max-w-[980px] lg:grid-cols-[0.86fr_1.14fr] xl:max-w-[1040px]",
          isVisible
            ? "translate-y-0 opacity-100 sm:scale-100"
            : "translate-y-10 opacity-0 sm:translate-y-4 sm:scale-[0.96]"
        )}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute left-4 top-4 z-20 grid h-10 w-10 cursor-pointer place-items-center rounded-2xl bg-white/92 text-slate-700 shadow-[0_10px_28px_rgba(15,23,42,0.08)] transition-all duration-300 hover:bg-violet-50 hover:text-violet-700 sm:h-11 sm:w-11"
          aria-label="بستن پنجره"
        >
          <X className="h-5 w-5" />
        </button>

        <AuthSide step={step} isVisible={isVisible} />

        <div className={cn(
          "relative bg-white px-4 sm:px-7 md:px-6 lg:px-10",
          step === "password"
            ? "min-h-0 py-4 sm:py-5 md:min-h-0 md:py-4 lg:min-h-0 lg:py-5"
            : "min-h-[520px] py-7 sm:min-h-[560px] sm:py-8 md:min-h-[500px] md:py-5 lg:min-h-[560px] lg:py-8",
        )}>
          <div className={cn("mx-auto flex max-w-[460px] flex-col", step === "password" ? "justify-start" : "h-full justify-center")}>
            <div className={cn("text-center", step === "password" ? "mb-3 md:mb-3" : "mb-5 sm:mb-8 md:mb-4 lg:mb-8")}>
              <div className="mx-auto mb-3 grid h-14 w-14 place-items-center bg-transparent text-violet-700 sm:h-16 sm:w-16 md:mb-2 md:h-12 md:w-12 lg:mb-4 lg:h-16 lg:w-16">
                {step === "phone" || step === "password" ? (
                  <Image
                    src="/icons/ravaj.svg"
                    alt="لوگوی رواج"
                    width={64}
                    height={64}
                    priority
                    unoptimized
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <ShieldCheck className="h-7 w-7 sm:h-8 sm:w-8 md:h-6 md:w-6 lg:h-8 lg:w-8" />
                )}
              </div>

              {step !== "password" ? (
                <div className="mx-auto mb-3 flex w-fit items-center rounded-full bg-slate-100 p-1 text-[11px] font-black md:mb-2 md:text-[10px] lg:mb-4 lg:text-[11px]">
                  <span className={cn("rounded-full px-3 py-1.5 transition-all duration-300 md:px-2.5 md:py-1 lg:px-3 lg:py-1.5", step === "phone" ? "bg-white text-violet-700 shadow-sm" : "text-slate-400")}>۱. راه ورود</span>
                  <span className={cn("rounded-full px-3 py-1.5 transition-all duration-300 md:px-2.5 md:py-1 lg:px-3 lg:py-1.5", step === "otp" ? "bg-white text-violet-700 shadow-sm" : "text-slate-400")}>۲. کد تایید</span>
                </div>
              ) : null}

              <h2
                id="ravaj-auth-title"
                className="text-[24px] font-black leading-tight text-slate-950 sm:text-[30px] md:text-[25px] lg:text-[30px]"
              >
                {step === "phone"
                  ? "ورود یا ثبت‌نام"
                  : step === "password"
                    ? "ورود با رمز عبور"
                    : "کد تایید را وارد کن"}
              </h2>

              <p className="mx-auto mt-2 max-w-[380px] text-[12.5px] font-semibold leading-7 text-slate-500 sm:text-[13px] md:mt-1.5 md:max-w-[340px] md:text-[12px] md:leading-6 lg:mt-3 lg:max-w-[380px] lg:text-[13px] lg:leading-7">
                {step === "phone"
                  ? "با شماره موبایل یا ایمیل وارد شو. اگر حساب نداشته باشی، حساب رواجت خودکار ساخته می‌شود."
                  : step === "password"
                    ? "برای ورود به حساب رواج، شناسه و رمز عبورت را وارد کن."
                    : `کد ۵ رقمی ارسال‌شده به ${normalizedIdentifier} را وارد کن.`}
              </p>
            </div>

            <div key={step} className="ravaj-auth-step">
              {step === "phone" ? (
                <div>
                  <div className="mb-4 grid grid-cols-2 rounded-2xl border border-violet-100 bg-slate-50 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setMode("mobile");
                        setError("");
                      }}
                      className={cn(
                        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition",
                        mode === "mobile"
                          ? "bg-white text-violet-700 shadow-sm ring-1 ring-violet-100"
                          : "text-slate-500 hover:text-violet-700",
                      )}
                    >
                      <Phone className="h-4 w-4" />
                      شماره موبایل
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode("email");
                        setError("");
                      }}
                      className={cn(
                        "inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-xs font-black transition",
                        mode === "email"
                          ? "bg-white text-violet-700 shadow-sm ring-1 ring-violet-100"
                          : "text-slate-500 hover:text-violet-700",
                      )}
                    >
                      <Mail className="h-4 w-4" />
                      ایمیل
                    </button>
                  </div>

                  <label className="mb-2 block text-[13px] font-black text-slate-900">
                    {mode === "email" ? "آدرس ایمیل" : "شماره تلفن همراه"}
                  </label>

                  <div className="flex h-14 items-center gap-3 rounded-[22px] border border-slate-200 bg-white px-4 shadow-[0_12px_32px_rgba(43,31,93,0.05)] transition-all duration-300 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100 md:h-12 md:rounded-[20px] lg:h-14 lg:rounded-[22px]">
                    {mode === "email"
                      ? <Mail className="h-5 w-5 shrink-0 text-violet-600" />
                      : <Phone className="h-5 w-5 shrink-0 text-violet-600" />}

                    <input
                      value={mode === "email" ? email : phone}
                      onChange={(event) => {
                        if (mode === "email") setEmail(event.target.value);
                        else setPhone(event.target.value);
                        if (error) setError("");
                      }}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") requestOtp();
                      }}
                      dir="rtl"
                      inputMode={mode === "email" ? "email" : "tel"}
                      autoComplete={mode === "email" ? "email" : "tel"}
                      placeholder={mode === "email" ? "email@example.com" : "09123456789"}
                      className="min-w-0 flex-1 bg-transparent text-right text-[17px] font-black tracking-[0.04em] text-slate-800 outline-none placeholder:text-right placeholder:tracking-normal placeholder:text-slate-400"
                    />
                  </div>

                  <button
                    type="button"
                    dir="ltr"
                    onClick={requestOtp}
                    disabled={!canRequestOtp}
                    className="mt-4 inline-flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[22px] bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-[14px] font-black text-white shadow-[0_18px_42px_rgba(109,40,217,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 md:mt-3 md:h-12 md:rounded-[20px] md:text-[13px] lg:mt-5 lg:h-[52px] lg:rounded-[22px] lg:text-[14px]"
                  >
                    {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-4 w-4" />}
                    <span dir="rtl">دریافت کد تایید</span>
                  </button>
                  <div className="mt-3 flex justify-center">
                    <button type="button" onClick={() => { setStep("password"); setError(""); }} className="ravaj-back-link ravaj-back-link--violet">
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>ورود با رمز عبور</span>
                    </button>
                  </div>
                </div>
              ) : step === "password" ? (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-1 rounded-[20px] border border-violet-100 bg-slate-50 p-1 shadow-[0_8px_24px_rgba(91,33,182,0.06)]">
                    <button type="button" onClick={() => { setMode("mobile"); setError(""); }} className={cn("inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[15px] px-3 text-[13px] font-black transition", mode === "mobile" ? "bg-white text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-500 hover:bg-white/70 hover:text-violet-700")}><Phone className="h-[18px] w-[18px]" /> شماره موبایل</button>
                    <button type="button" onClick={() => { setMode("email"); setError(""); }} className={cn("inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-[15px] px-3 text-[13px] font-black transition", mode === "email" ? "bg-white text-violet-700 shadow-sm ring-1 ring-violet-100" : "text-slate-500 hover:bg-white/70 hover:text-violet-700")}><Mail className="h-[18px] w-[18px]" /> ایمیل</button>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-black text-slate-800">{mode === "email" ? "آدرس ایمیل" : "شماره تلفن همراه"}</label>
                    <div className="flex h-[52px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 shadow-sm transition-all duration-200 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                      {mode === "email" ? <Mail className="h-[18px] w-[18px] shrink-0 text-violet-600" /> : <Phone className="h-[18px] w-[18px] shrink-0 text-violet-600" />}
                      <input value={mode === "email" ? email : phone} onChange={(event) => { if (mode === "email") setEmail(event.target.value); else setPhone(event.target.value); if (error) setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") void loginWithPassword(); }} dir="rtl" inputMode={mode === "email" ? "email" : "tel"} autoComplete="username" placeholder={mode === "email" ? "name@example.com" : "09123456789"} className="min-w-0 flex-1 bg-transparent text-right text-[13px] font-bold tracking-[0.03em] text-slate-800 outline-none placeholder:text-right placeholder:tracking-normal placeholder:text-slate-400" />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-[12px] font-black text-slate-800">رمز عبور</label>
                    <div className="flex h-[52px] items-center gap-2.5 rounded-2xl border border-slate-200 bg-white px-3.5 shadow-sm transition-all duration-200 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                      <input value={password} onChange={(event) => { setPassword(event.target.value); if (error) setError(""); }} onKeyDown={(event) => { if (event.key === "Enter") void loginWithPassword(); }} type={showPassword ? "text" : "password"} autoComplete="current-password" dir="rtl" placeholder="رمز عبور" className="min-w-0 flex-1 bg-transparent text-right text-[13px] font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-400" />
                      <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "پنهان کردن رمز" : "نمایش رمز"} className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 hover:text-violet-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <button type="button" dir="ltr" onClick={() => void loginWithPassword()} disabled={loading || !password || !normalizedIdentifier} className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-5 text-[14px] font-black text-white shadow-lg shadow-violet-700/20 transition-all duration-200 hover:-translate-y-0.5 hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-200 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-4 w-4" />}<span dir="rtl">ورود به حساب</span></button>
                    <div dir="rtl" className="flex items-center justify-between gap-2">
                      <button type="button" onClick={() => { setStep("phone"); setError(""); }} className="ravaj-back-link ravaj-back-link--violet"><ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /><span>ورود با کد</span></button>
                      <Link href="/auth/password/forgot" className="ravaj-back-link">فراموشی رمز عبور</Link>
                    </div>
                  </div>
                </div>
              ) : (
                <div>
                  {devCode ? (
                    <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-center">
                      <p className="text-[11px] font-bold text-amber-700">
                        حالت توسعه: کد تایید برای تست محلی نمایش داده شده است.
                      </p>
                      <button
                        type="button"
                        disabled={lockedFor > 0 || loading}
                        onClick={() => {
                          const next = Array.from(
                            { length: OTP_LENGTH },
                            (_, index) => devCode[index] || "",
                          );
                          setOtp(next);
                          setError("");
                          void verifyOtp(next.join(""), true);
                        }}
                        dir="ltr"
                        className="mt-1 inline-block cursor-pointer rounded-xl bg-white px-4 py-1 text-[22px] font-black tracking-[0.4em] text-amber-700 shadow-sm transition hover:bg-amber-100"
                        aria-label="وارد کردن خودکار کد تایید"
                        title="برای وارد کردن خودکار کلیک کن"
                      >
                        {devCode}
                      </button>
                    </div>
                  ) : null}

                  <div className="flex flex-row-reverse justify-center gap-2 sm:gap-3">
                    {otp.map((digit, index) => (
                      <input
                        key={index}
                        ref={(node) => {
                          otpRefs.current[index] = node;
                        }}
                        aria-label={`رقم ${index + 1} کد تایید`}
                        value={digit}
                        disabled={loading || lockedFor > 0}
                        onFocus={(event) => event.currentTarget.select()}
                        onChange={(event) => {
                          updateOtp(index, event.target.value);
                        }}
                        onKeyDown={(event) => handleOtpKeyDown(index, event)}
                        onPaste={(event) => {
                          const pasted = event.clipboardData.getData("text");
                          if (!pasted) return;
                          event.preventDefault();
                          updateOtp(index, pasted);
                        }}
                        inputMode="numeric"
                        autoComplete={index === 0 ? "one-time-code" : "off"}
                        className="h-14 w-11 rounded-[20px] border border-slate-200 bg-white text-center text-[22px] font-black text-slate-950 outline-none shadow-[0_10px_28px_rgba(43,31,93,0.05)] transition-all duration-300 focus:border-violet-300 focus:ring-4 focus:ring-violet-100 sm:h-16 sm:w-14 sm:rounded-[22px] md:h-12 md:w-11 md:rounded-[18px] md:text-[20px] lg:h-16 lg:w-14 lg:rounded-[22px] lg:text-[22px]"
                      />
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 lg:mt-5">
                    <button
                      type="button"
                      onClick={() => {
                        if (mode === "email") clearPendingEmailCodeSession(SIGN_IN_EMAIL_CODE_SESSION_KEY);
                        autoVerifyAvailableRef.current = false;
                        autoVerifyInFlightRef.current = false;
                        setOtp(Array(OTP_LENGTH).fill(""));
                        setStep("phone");
                        setError("");
                      }}
                      disabled={loading}
                      className="ravaj-back-link disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {mode === "email" ? "تغییر ایمیل" : "تغییر شماره"}
                    </button>

                    <button
                      type="button"
                      onClick={requestOtp}
                      aria-busy={requestingCode}
                      disabled={secondsLeft > 0 || loading || lockedFor > 0}
                      className="inline-flex cursor-pointer items-center gap-1.5 border-0 bg-transparent text-[12px] font-black text-violet-700 transition-colors duration-300 hover:text-violet-900 disabled:cursor-not-allowed disabled:text-slate-400"
                    >
                      <RotateCcw className={`h-4 w-4 ${requestingCode ? "motion-safe:animate-spin" : ""}`} />
                      <span>
                        {secondsLeft > 0
                          ? `ارسال دوباره تا ${formatSeconds(secondsLeft)}`
                          : "ارسال دوباره کد"}
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    dir="ltr"
                    onClick={() => void verifyOtp()}
                    aria-busy={verifyingCode}
                    disabled={!canVerifyOtp}
                    className="mt-5 inline-flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-[22px] bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-[14px] font-black text-white shadow-[0_18px_42px_rgba(109,40,217,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 md:mt-4 md:h-12 md:rounded-[20px] md:text-[13px] lg:mt-5 lg:h-[52px] lg:rounded-[22px] lg:text-[14px]"
                  >
                    {verifyingCode ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowLeft className="h-4 w-4" />}
                    <span dir="rtl">تایید و ادامه</span>
                  </button>
                </div>
              )}
            </div>

            {step !== "password" ? <OtpVerificationLockMessage seconds={lockedFor} /> : null}
            {error && (step === "password" || lockedFor === 0) ? (
              <div className="mt-4 rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-[12px] font-bold leading-6 text-rose-600">
                {error}
              </div>
            ) : null}

            <p className="mt-4 text-center text-[11.5px] font-semibold leading-6 text-slate-500 sm:mt-6 sm:text-[12px] md:mt-3 md:text-[11px] md:leading-5 lg:mt-6 lg:text-[12px] lg:leading-6">
              با ادامه دادن، قوانین استفاده و حریم خصوصی رواج را می‌پذیری.
            </p>
          </div>
        </div>
      </section>
    </div>,
    document.body
  );
}

function AuthSide({
  step,
  isVisible,
}: {
  step: AuthStep;
  isVisible: boolean;
}) {
  return (
    <aside className="relative hidden overflow-hidden bg-gradient-to-br from-violet-700 via-violet-600 to-violet-400 p-4 text-white md:block lg:p-8">
      <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-blue-300/20 blur-3xl" />
      <div className="ravaj-auth-pulse pointer-events-none absolute left-8 top-8 h-2 w-2 rounded-full bg-amber-300 shadow-[54px_42px_0_-1px_rgba(255,255,255,0.75),96px_115px_0_0_rgba(251,191,36,0.65)]" />

      <div
        className={cn(
          "relative z-10 flex h-full min-h-[500px] flex-col justify-between gap-5 transition-all delay-100 duration-500 ease-out lg:min-h-[560px] lg:gap-7",
          isVisible ? "translate-y-0 opacity-100" : "translate-y-4 opacity-0"
        )}
      >
        <div className="inline-flex items-center gap-2 lg:gap-3">
          <span className="grid h-10 w-10 place-items-center overflow-visible bg-transparent shadow-none lg:h-14 lg:w-14">
            <Image
              src="/images/brand/pwa-512.png"
              alt=""
              aria-hidden="true"
              width={56}
              height={56}
              priority
              unoptimized
              className="h-full w-full object-contain"
            />
          </span>

          <span>
            <strong className="block text-[23px] font-black leading-7 text-white lg:text-[30px] lg:leading-8">
              رواج
            </strong>
            <span className="mt-1 block text-[10px] font-bold text-white/70 lg:text-[12px]">
              کشف و رشد محصول‌های تازه
            </span>
          </span>
        </div>

        <div className="text-center">
          <div className="ravaj-auth-float mx-auto mb-4 grid h-24 w-24 place-items-center rounded-[30px] bg-white/16 shadow-[0_26px_70px_rgba(35,18,86,0.22)] ring-1 ring-white/20 backdrop-blur lg:mb-10 lg:h-36 lg:w-36 lg:rounded-[42px]">
            {step === "password" ? (
              <LockKeyhole className="h-12 w-12 lg:h-[72px] lg:w-[72px]" />
            ) : (
              <UsersRound className="h-12 w-12 lg:h-[72px] lg:w-[72px]" />
            )}
          </div>

          <h3 className="text-[20px] font-black leading-tight lg:text-[28px]">
            {step === "phone"
              ? "ورود به رواج، ساده"
              : step === "password"
                ? "حساب رواجت همیشه در دسترس است"
                : "یک قدم تا ورود"}
          </h3>

          <p className="mx-auto mt-2 max-w-[240px] text-[11.5px] font-semibold leading-6 text-white/75 lg:mt-4 lg:max-w-[340px] lg:text-[14px] lg:leading-7">
            {step === "password"
              ? "با شناسه و رمز عبور خود وارد شو و ادامه مسیرت را در رواج دنبال کن."
              : "شماره موبایل یا ایمیل و یک کد ۵ رقمی کافی است. بعد از ورود، اگر لازم باشد مشخصاتت را کامل می‌کنی."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 lg:grid-cols-3 lg:gap-3">
          {step === "password" ? (
            <>
              <SideStat value="رمز عبور" label="ورود مستقیم" />
              <SideStat value="کد تأیید" label="بازیابی رمز" />
              <SideStat value="پنل" label="حساب کاربری" />
            </>
          ) : (
            <>
              <SideStat value="۵ رقم" label="کد تأیید" />
              <SideStat value="۹۰ ثانیه" label="اعتبار کد" />
              <SideStat value="یک کد" label="ورود سریع" />
            </>
          )}
        </div>
      </div>
    </aside>
  );
}

function SideStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[16px] border border-white/15 bg-white/10 p-2.5 text-center backdrop-blur lg:rounded-[22px] lg:p-4">
      <strong className="block text-[14px] font-black leading-5 lg:text-[19px] lg:leading-7">
        {value}
      </strong>
      <span className="mt-0.5 block text-[9.5px] font-bold leading-4 text-white/70 lg:mt-1 lg:text-[11px] lg:leading-5">
        {label}
      </span>
    </div>
  );
}