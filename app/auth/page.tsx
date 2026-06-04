"use client";

import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  Rocket,
  ShieldCheck,
  Sparkles,
  UserRound,
  UsersRound,
  Zap,
} from "lucide-react";

type AuthMode = "login" | "register";

function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}

export default function RavajAuthPage() {
  const [mode, setMode] = useState<AuthMode>("register");
  const [showPassword, setShowPassword] = useState(false);

  const isRegister = mode === "register";

  return (
    <main
      dir="rtl"
      className="min-h-screen w-full overflow-hidden bg-[#fbfbff] px-4 py-6 sm:px-5 lg:px-8"
    >
      <div className="pointer-events-none fixed -right-40 top-10 h-96 w-96 rounded-full bg-violet-200/35 blur-3xl" />
      <div className="pointer-events-none fixed -left-40 bottom-10 h-96 w-96 rounded-full bg-blue-200/25 blur-3xl" />

      <div className="relative mx-auto flex min-h-[calc(100vh-48px)] w-full max-w-[1500px] items-center">
        <section className="grid w-full overflow-hidden rounded-[34px] border border-violet-100 bg-white/90 shadow-[0_28px_90px_rgba(43,31,93,0.10)] backdrop-blur lg:grid-cols-[0.95fr_1.05fr]">
          <AuthVisual />

          <div className="flex items-center justify-center p-4 sm:p-6 lg:p-8">
            <div className="w-full max-w-[520px]">
              <a
                href="/"
                className="mb-6 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-[12px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1 hover:bg-violet-100"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>بازگشت به رواج</span>
              </a>

              <div className="mb-6">
                <div className="mb-4 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-[12px] font-black text-violet-700">
                  <Sparkles className="h-4 w-4 text-amber-400" />
                  <span>ورود به جامعه محصول‌های تازه</span>
                </div>

                <h1 className="text-[28px] font-black leading-tight tracking-tight text-slate-950 sm:text-[34px]">
                  {isRegister ? "حساب رواجت را بساز" : "خوش برگشتی به رواج"}
                </h1>

                <p className="mt-3 text-[13.5px] font-semibold leading-7 text-slate-500 sm:text-[14px]">
                  {isRegister
                    ? "ثبت‌نام کن تا محصول‌های تازه را ذخیره کنی، رأی بدهی و اگر سازنده‌ای محصولت را معرفی کنی."
                    : "وارد شو و ادامه بده؛ رأی‌ها، ذخیره‌ها و محصول‌های دنبال‌شده‌ات منتظر تو هستند."}
                </p>
              </div>

              <div className="mb-5 grid rounded-[22px] border border-violet-100 bg-violet-50/70 p-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMode("register")}
                    className={cn(
                      "h-11 cursor-pointer rounded-2xl text-[13px] font-black transition-all duration-300",
                      isRegister
                        ? "bg-white text-violet-700 shadow-[0_12px_28px_rgba(109,40,217,0.10)]"
                        : "text-slate-500 hover:text-violet-700"
                    )}
                  >
                    ثبت‌نام
                  </button>

                  <button
                    type="button"
                    onClick={() => setMode("login")}
                    className={cn(
                      "h-11 cursor-pointer rounded-2xl text-[13px] font-black transition-all duration-300",
                      !isRegister
                        ? "bg-white text-violet-700 shadow-[0_12px_28px_rgba(109,40,217,0.10)]"
                        : "text-slate-500 hover:text-violet-700"
                    )}
                  >
                    ورود
                  </button>
                </div>
              </div>

              <form className="space-y-4">
                {isRegister && (
                  <Field
                    label="نام و نام خانوادگی"
                    type="text"
                    placeholder="مثلاً سارا محمدی"
                    icon={UserRound}
                  />
                )}

                <Field
                  label="ایمیل"
                  type="email"
                  placeholder="you@example.com"
                  icon={Mail}
                  dir="ltr"
                />

                <div>
                  <label className="mb-2 block text-[12px] font-black text-slate-800">
                    رمز عبور
                  </label>

                  <div className="group flex h-13 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-[0_12px_34px_rgba(43,31,93,0.04)] transition-all duration-300 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
                    <LockKeyhole className="h-5 w-5 shrink-0 text-violet-600" />

                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="رمز عبور را وارد کن"
                      className="min-w-0 flex-1 bg-transparent text-right text-[13px] font-bold text-slate-700 outline-none placeholder:text-slate-400"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((value) => !value)}
                      className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-xl text-slate-400 transition-all duration-300 hover:bg-violet-50 hover:text-violet-700"
                      aria-label={showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4.5 w-4.5" />
                      ) : (
                        <Eye className="h-4.5 w-4.5" />
                      )}
                    </button>
                  </div>
                </div>

                {isRegister && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 py-3 text-[12px] font-bold text-slate-600 transition-all duration-300 hover:border-violet-200 hover:bg-violet-50">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-violet-200 accent-violet-600"
                      />
                      <span>من سازنده محصول هستم</span>
                    </label>

                    <label className="flex cursor-pointer items-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 py-3 text-[12px] font-bold text-slate-600 transition-all duration-300 hover:border-violet-200 hover:bg-violet-50">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-violet-200 accent-violet-600"
                      />
                      <span>خبرنامه رواج را می‌خواهم</span>
                    </label>
                  </div>
                )}

                {!isRegister && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex cursor-pointer items-center gap-2 text-[12px] font-bold text-slate-500">
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded border-violet-200 accent-violet-600"
                      />
                      <span>مرا به خاطر بسپار</span>
                    </label>

                    <a
                      href="/forgot-password"
                      className="text-[12px] font-black text-violet-700 no-underline transition-colors duration-300 hover:text-violet-900"
                    >
                      رمزت را فراموش کردی؟
                    </a>
                  </div>
                )}

                <button
                  type="submit"
                  className="group inline-flex h-13 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-[13px] font-black text-white shadow-[0_18px_42px_rgba(109,40,217,0.24)] transition-all duration-300 hover:-translate-y-0.5 hover:from-violet-800 hover:to-violet-600"
                >
                  <span>{isRegister ? "ساخت حساب کاربری" : "ورود به حساب"}</span>
                  <ArrowLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
                </button>

                <div className="relative py-1">
                  <div className="h-px bg-gradient-to-l from-transparent via-violet-100 to-transparent" />
                  <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-3 text-[11px] font-black text-slate-400">
                    یا
                  </span>
                </div>

                <button
                  type="button"
                  className="inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-5 text-[13px] font-black text-slate-700 shadow-[0_12px_34px_rgba(43,31,93,0.04)] transition-all duration-300 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700"
                >
                  <Mail className="h-5 w-5 text-violet-600" />
                  <span>{isRegister ? "ثبت‌نام با ایمیل" : "ورود سریع با ایمیل"}</span>
                </button>

                <p className="text-center text-[12px] font-bold leading-6 text-slate-500">
                  {isRegister ? "قبلاً حساب داری؟" : "هنوز عضو رواج نیستی؟"}{" "}
                  <button
                    type="button"
                    onClick={() => setMode(isRegister ? "login" : "register")}
                    className="cursor-pointer border-0 bg-transparent p-0 text-[12px] font-black text-violet-700 transition-colors duration-300 hover:text-violet-900"
                  >
                    {isRegister ? "وارد شو" : "ثبت‌نام کن"}
                  </button>
                </p>
              </form>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function Field({
  label,
  type,
  placeholder,
  icon: Icon,
  dir,
}: {
  label: string;
  type: string;
  placeholder: string;
  icon: typeof Mail;
  dir?: "rtl" | "ltr";
}) {
  return (
    <div>
      <label className="mb-2 block text-[12px] font-black text-slate-800">
        {label}
      </label>

      <div className="group flex h-13 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-[0_12px_34px_rgba(43,31,93,0.04)] transition-all duration-300 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
        <Icon className="h-5 w-5 shrink-0 text-violet-600" />

        <input
          type={type}
          placeholder={placeholder}
          dir={dir ?? "rtl"}
          className={cn(
            "min-w-0 flex-1 bg-transparent text-[13px] font-bold text-slate-700 outline-none placeholder:text-slate-400",
            dir === "ltr" ? "text-left" : "text-right"
          )}
        />
      </div>
    </div>
  );
}

function AuthVisual() {
  return (
    <aside className="relative hidden min-h-[720px] overflow-hidden bg-gradient-to-br from-violet-800 via-violet-600 to-violet-400 p-8 text-white lg:block">
      <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/15 blur-3xl" />
      <div className="pointer-events-none absolute -left-24 bottom-0 h-80 w-80 rounded-full bg-blue-300/20 blur-3xl" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_28%_18%,rgba(255,255,255,0.16),transparent_24%),radial-gradient(circle_at_78%_70%,rgba(255,255,255,0.10),transparent_34%)]" />

      <div className="relative z-10 flex h-full flex-col justify-between">
        <div>
          <a href="/" className="inline-flex items-center gap-3 no-underline">
            <span className="grid h-14 w-14 place-items-center rounded-[22px] bg-white/15 text-white shadow-[0_18px_42px_rgba(255,255,255,0.10)] backdrop-blur">
              <Rocket className="h-7 w-7" />
            </span>
            <span>
              <strong className="block text-[30px] font-black leading-8 text-white">
                رواج
              </strong>
              <span className="mt-1 block text-[12px] font-bold text-white/70">
                کشف، معرفی و رشد محصولات تازه
              </span>
            </span>
          </a>

          <h2 className="mt-16 max-w-[520px] text-[38px] font-black leading-[1.35] tracking-tight">
            وارد جایی شو که محصول‌های تازه زودتر دیده می‌شوند.
          </h2>

          <p className="mt-5 max-w-[520px] text-[15px] font-semibold leading-8 text-white/76">
            چه کاوشگر باشی، چه سازنده؛ رواج کمک می‌کند محصول‌های خوب را پیدا کنی، رأی بدهی، ذخیره کنی و بازخورد واقعی بگیری.
          </p>
        </div>

        <div className="relative mx-auto h-[300px] w-full max-w-[520px]">
          <FloatingCard className="right-2 top-5 rotate-6" icon={Sparkles} title="لانچ تازه" text="+۱۸٪ رشد امروز" />
          <FloatingCard className="left-4 top-24 -rotate-6" icon={UsersRound} title="جامعه فعال" text="۱۲,۹۰۰ عضو" />
          <FloatingCard className="right-28 bottom-5 rotate-2" icon={BadgeCheck} title="بازخورد واقعی" text="رأی و نظر کاربران" />

          <div className="absolute left-1/2 top-1/2 grid h-32 w-32 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[36px] bg-white/18 shadow-[0_24px_70px_rgba(255,255,255,0.14)] ring-1 ring-white/20 backdrop-blur">
            <Rocket className="h-16 w-16" />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <VisualStat value="+۹۹" label="عضو جدید امروز" />
          <VisualStat value="۳,۲۱۰" label="محصول معرفی‌شده" />
          <VisualStat value="۲۴k" label="رأی و نظر" />
        </div>
      </div>
    </aside>
  );
}

function FloatingCard({
  className,
  icon: Icon,
  title,
  text,
}: {
  className?: string;
  icon: typeof Sparkles;
  title: string;
  text: string;
}) {
  return (
    <div
      className={cn(
        "absolute w-[190px] rounded-[26px] border border-white/18 bg-white/12 p-4 shadow-[0_18px_50px_rgba(35,18,86,0.18)] backdrop-blur-xl",
        className
      )}
    >
      <span className="mb-3 grid h-10 w-10 place-items-center rounded-2xl bg-white/16">
        <Icon className="h-5 w-5" />
      </span>
      <strong className="block text-[14px] font-black">{title}</strong>
      <span className="mt-1 block text-[12px] font-bold text-white/70">
        {text}
      </span>
    </div>
  );
}

function VisualStat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-[22px] border border-white/15 bg-white/10 p-4 text-center backdrop-blur">
      <strong className="block text-[22px] font-black leading-7">{value}</strong>
      <span className="mt-1 block text-[11px] font-bold leading-5 text-white/70">
        {label}
      </span>
    </div>
  );
}
