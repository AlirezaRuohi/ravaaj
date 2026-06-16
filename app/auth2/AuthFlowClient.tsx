"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  ArrowLeft,
  AtSign,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Gift,
  Heart,
  Home,
  LockKeyhole,
  Mail,
  Phone,
  Rocket,
  SendHorizontal,
  ShieldCheck,
  Sparkles,
  User,
  UsersRound,
  Wrench,
} from "lucide-react";

type AuthMode = "mobile" | "email";
type AuthStep = "login" | "verify" | "profile" | "success";

const images = {
  hero: "/images/auth/rawag-auth-hero.webp",
  success: "/images/auth/auth-success.webp",
};

const featureCards = [
  {
    title: "ذخیره محصول‌ها",
    description: "محصول‌های مورد علاقه‌ات را ذخیره کن و بعداً راحت‌تر پیدا کن.",
    icon: Bookmark,
    tone: "violet",
  },
  {
    title: "ثبت نیاز",
    description: "نیازت را ثبت کن تا پیشنهادهای مناسب‌تری دریافت کنی.",
    icon: SendHorizontal,
    tone: "green",
  },
  {
    title: "دنبال کردن همراهی‌ها",
    description: "همراهی‌ها و به‌روزرسانی‌های مورد نظرت را دنبال کن و از جدیدها باخبر باش.",
    icon: UsersRound,
    tone: "amber",
  },
];

const interests = [
  { label: "اپلیکیشن", icon: Phone },
  { label: "محصول فیزیکی", icon: Gift },
  { label: "محتوا", icon: Mail },
  { label: "ابزار", icon: Wrench },
];


function StepDots({ step }: { step: AuthStep }) {
  const current = step === "login" ? 1 : step === "verify" ? 2 : step === "profile" ? 3 : 4;

  return (
    <div className="flex items-center justify-center gap-1.5 text-xs font-extrabold text-slate-400">
      <span>مرحله {current} از ۴</span>
      <div className="mr-2 flex items-center gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((item) => (
          <span
            key={item}
            className={`h-2 rounded-full transition-all duration-300 ${
              item === current ? "w-7 bg-violet-700" : item < current ? "w-2 bg-violet-300" : "w-2 bg-slate-200"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

function FeatureList() {
  return (
    <div className="mx-auto mt-4 w-full max-w-[25rem] space-y-2.5 sm:mt-5 lg:mt-6">
      {featureCards.map((item) => (
        <article
          key={item.title}
          className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-violet-100 bg-white/80 p-2.5 shadow-md shadow-violet-100/40 backdrop-blur transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:bg-white hover:shadow-lg hover:shadow-violet-100 sm:p-3"
        >
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl transition duration-200 group-hover:scale-105 ${
              item.tone === "green"
                ? "bg-emerald-50 text-emerald-600"
                : item.tone === "amber"
                  ? "bg-amber-50 text-amber-600"
                  : "bg-violet-50 text-violet-700"
            }`}
          >
            <item.icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h3 className="text-sm font-black text-slate-950">{item.title}</h3>
            <p className="mt-0.5 text-xs font-medium leading-5 text-slate-500">
              {item.description}
            </p>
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

      <div className="relative mx-auto w-full max-w-[15.5rem] sm:max-w-[18.5rem] lg:max-w-[23rem] xl:max-w-[25rem]">
        <div className="absolute inset-8 rounded-full bg-violet-200/45 blur-3xl" />
        <Image
          src={isSuccess ? images.success : images.hero}
          alt={isSuccess ? "تصویرسازی موفقیت ورود به رواج" : "تصویرسازی سه‌بعدی رواج برای ورود و ثبت‌نام"}
          width={560}
          height={560}
          priority
          className="relative z-10 h-auto w-full object-contain drop-shadow-[0_30px_65px_rgba(109,40,217,0.22)]"
        />
      </div>

      <div className="mt-2">
        <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl lg:text-[1.65rem]">
          <span className="text-amber-500">✨</span>{" "}
          <span className="text-violet-700">رواج،</span> مخصوص تو.
        </h2>
        <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">
          محصول‌ها، همراهی‌ها و فرصت‌های بهتر را کشف کن و به خواسته‌هات برس.
        </p>
      </div>

      <FeatureList />
    </aside>
  );
}

function AuthCardHeader({ step, mode }: { step: AuthStep; mode: AuthMode }) {
  if (step === "verify") {
    return (
      <div className="text-center">
        <StepDots step={step} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3.5 py-1.5 text-xs font-extrabold text-violet-700">
          {mode === "mobile" ? <LockKeyhole className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
          تایید {mode === "mobile" ? "شماره موبایل" : "ایمیل"}
        </div>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          کد <span className="text-violet-700">تایید</span> را وارد کن
        </h1>
        <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">
          یک کد ۶ رقمی برای {mode === "mobile" ? "شماره واردشده" : "ایمیل واردشده"} ارسال شد.
        </p>
      </div>
    );
  }

  if (step === "profile") {
    return (
      <div className="text-center">
        <StepDots step={step} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3.5 py-1.5 text-xs font-extrabold text-violet-700">
          <User className="h-4 w-4" />
          تکمیل ثبت‌نام
        </div>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          حساب کاربری‌ات را <span className="text-violet-700">کامل</span> کن
        </h1>
        <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">
          فقط چند اطلاعات کوتاه باقی مانده تا وارد رواج شوی.
        </p>
      </div>
    );
  }

  if (step === "success") {
    return (
      <div className="text-center">
        <StepDots step={step} />
        <div className="mt-3 inline-flex items-center gap-2 rounded-2xl bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          ورود موفق
        </div>
        <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
          با موفقیت وارد <span className="text-violet-700">رواج</span> شدی
        </h1>
        <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">
          حالا می‌توانی محصول‌ها را ذخیره کنی، نیازت را ثبت کنی و همراهی‌هایت را دنبال کنی.
        </p>
      </div>
    );
  }

  return (
    <div className="text-center">
      <div className="inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-4 py-2 text-xs font-extrabold text-violet-700">
        <LockKeyhole className="h-4 w-4" />
        ورود / ثبت‌نام
      </div>
      <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">
        به <span className="text-violet-700">رواج</span> خوش آمدی
      </h1>
      <p className="mx-auto mt-2 max-w-md text-xs font-medium leading-6 text-slate-500 sm:text-sm">
        وارد شو تا محصول‌ها را ذخیره کنی، نیازت را ثبت کنی و همراهی‌هایت را دنبال کنی.
      </p>
    </div>
  );
}

function ModeTabs({ mode, setMode }: { mode: AuthMode; setMode: (mode: AuthMode) => void }) {
  return (
    <div className="mt-5 grid grid-cols-2 rounded-2xl border border-violet-100 bg-white p-1 shadow-inner shadow-violet-100/60">
      <button
        type="button"
        onClick={() => setMode("mobile")}
        className={`group flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-extrabold transition duration-300 ${
          mode === "mobile"
            ? "bg-violet-50 text-violet-700 shadow-sm shadow-violet-100 ring-1 ring-violet-100"
            : "text-slate-500 hover:bg-violet-50/60 hover:text-violet-700"
        }`}
      >
        <Phone className="h-5 w-5 transition duration-300 group-hover:scale-110" />
        شماره موبایل
      </button>
      <button
        type="button"
        onClick={() => setMode("email")}
        className={`group flex cursor-pointer items-center justify-center gap-2 rounded-xl px-3 py-2.5 text-sm font-extrabold transition duration-300 ${
          mode === "email"
            ? "bg-violet-50 text-violet-700 shadow-sm shadow-violet-100 ring-1 ring-violet-100"
            : "text-slate-500 hover:bg-violet-50/60 hover:text-violet-700"
        }`}
      >
        <Mail className="h-5 w-5 transition duration-300 group-hover:scale-110" />
        ایمیل
      </button>
    </div>
  );
}

function PrimaryButton({
  children,
  onClick,
  icon: Icon = ArrowLeft,
}: {
  children: string;
  onClick: () => void;
  icon?: typeof ArrowLeft;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="group relative mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gradient-to-l from-violet-900 via-violet-700 to-purple-600 px-6 py-3.5 text-sm font-black text-white shadow-xl shadow-violet-200 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-800 hover:shadow-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-200"
    >
      <Icon className="h-5 w-5 transition duration-300 group-hover:-translate-x-1 group-hover:scale-110" />
      {children}
    </button>
  );
}

function LoginForm({
  mode,
  setMode,
  goVerify,
}: {
  mode: AuthMode;
  setMode: (mode: AuthMode) => void;
  goVerify: () => void;
}) {
  return (
    <div className="">
      <ModeTabs mode={mode} setMode={setMode} />

      <div className="mt-5">
        <label className="mb-2 block text-sm font-extrabold text-slate-700">
          {mode === "mobile" ? "شماره موبایل" : "ایمیل"}
        </label>

        {mode === "mobile" ? (
          <div dir="rtl" className="flex h-13 overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm shadow-violet-100 transition duration-200 focus-within:border-violet-300 focus-within:shadow-lg focus-within:shadow-violet-100">
            <button
              type="button"
              className="flex w-24 shrink-0 cursor-pointer items-center justify-center gap-2 border-r border-violet-100 px-3 text-sm font-extrabold text-slate-700 transition hover:bg-violet-50"
            >
              +98
              <ChevronDown className="h-4 w-4" />
            </button>
            <input
              dir="rtl"
              inputMode="numeric"
              placeholder="۰۹۱۲ ۳۴۵ ۶۷۸۹"
              className="h-13 min-w-0 flex-1 bg-transparent px-4 text-right text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300"
            />
          </div>
        ) : (
          <div dir="rtl" className="flex h-13 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 transition duration-200 focus-within:border-violet-300 focus-within:shadow-lg focus-within:shadow-violet-100">
            <AtSign className="h-5 w-5 shrink-0 text-slate-400" />
            <input
              dir="rtl"
              type="email"
              placeholder="ایمیل خود را وارد کنید"
              className="min-w-0 flex-1 bg-transparent text-right text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300"
            />
          </div>
        )}
      </div>

      <PrimaryButton onClick={goVerify}>دریافت کد ورود</PrimaryButton>

      <button
        type="button"
        onClick={() => setMode(mode === "mobile" ? "email" : "mobile")}
        className="mx-auto mt-3 block cursor-pointer text-sm font-extrabold text-violet-700 transition hover:-translate-y-0.5 hover:text-violet-900"
      >
        {mode === "mobile" ? "ورود با ایمیل" : "ورود با شماره موبایل"}
      </button>

      <div className="mt-4 flex items-start gap-3 text-xs font-medium leading-6 text-slate-500">
        <span className="mt-1 grid h-5 w-5 shrink-0 place-items-center rounded-md border border-violet-200 bg-white" />
        <p>
          با ادامه دادن،{" "}
          <Link className="font-extrabold text-violet-700 hover:text-violet-900" href="/terms">
            قوانین
          </Link>{" "}
          و{" "}
          <Link className="font-extrabold text-violet-700 hover:text-violet-900" href="/privacy">
            حریم خصوصی
          </Link>{" "}
          رواج را می‌پذیرم.
        </p>
      </div>

      <div className="mt-5 flex items-center gap-4 text-xs font-bold text-slate-400">
        <span className="h-px flex-1 bg-violet-100" />
        یا
        <span className="h-px flex-1 bg-violet-100" />
      </div>

      <Link
        href="/"
        className="group mx-auto mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-7 py-2.5 text-sm font-extrabold text-slate-500 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700 hover:shadow-lg hover:shadow-violet-100"
      >
        بازگشت به صفحه اصلی
        <Home className="h-4 w-4 transition duration-300 group-hover:-translate-x-1" />
      </Link>
    </div>
  );
}

function VerifyForm({
  mode,
  goProfile,
  goBack,
}: {
  mode: AuthMode;
  goProfile: () => void;
  goBack: () => void;
}) {
  const [code, setCode] = useState(["", "", "", "", "", ""]);

  return (
    <div className="">
      <button
        type="button"
        className="mx-auto mt-4 flex cursor-pointer items-center gap-2 rounded-2xl border border-violet-100 bg-white px-7 py-2.5 text-sm font-extrabold text-slate-500 shadow-sm shadow-violet-100 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
      >
        <Edit3 className="h-4 w-4" />
        ویرایش {mode === "mobile" ? "شماره" : "ایمیل"}
      </button>

      <div className="mt-6 grid grid-cols-6 gap-2 sm:gap-3" dir="ltr">
        {code.map((value, index) => (
          <input
            key={index}
            inputMode="numeric"
            maxLength={1}
            value={value}
            onChange={(event) => {
              const next = [...code];
              next[index] = event.target.value.replace(/\D/g, "").slice(0, 1);
              setCode(next);
            }}
            className="h-12 rounded-2xl border border-violet-200 bg-white text-center text-xl font-black text-slate-950 shadow-sm shadow-violet-100 outline-none transition duration-200 focus:border-violet-600 focus:ring-4 focus:ring-violet-100 sm:h-14"
          />
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 text-xs font-bold text-slate-400">
        <span className="inline-flex items-center gap-2 rounded-2xl border border-violet-100 bg-white px-4 py-2">
          ارسال مجدد تا ۱:۴۲
        </span>
        <button type="button" className="cursor-pointer font-extrabold text-violet-700 hover:text-violet-900">
          کد را دریافت نکردم
        </button>
      </div>

      <PrimaryButton onClick={goProfile}>تایید و ادامه</PrimaryButton>

      <button
        type="button"
        onClick={goBack}
        className="mx-auto mt-3 inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-7 py-2.5 text-sm font-extrabold text-slate-500 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:text-violet-700"
      >
        بازگشت
        <ArrowLeft className="h-4 w-4" />
      </button>
    </div>
  );
}

function ProfileForm({ goSuccess }: { goSuccess: () => void }) {
  const [role, setRole] = useState<"user" | "maker">("user");
  const [accepted, setAccepted] = useState(false);

  return (
    <div className="mt-5 space-y-3.5">
      <div>
        <label className="mb-2 block text-sm font-extrabold text-slate-700">
          نام و نام خانوادگی
        </label>
        <div className="flex h-12 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 transition duration-200 focus-within:border-violet-300 focus-within:shadow-lg focus-within:shadow-violet-100">
          <User className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            placeholder="مثلاً علی رضایی"
            className="w-full bg-transparent text-right text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300"
          />
        </div>
      </div>

      <div>
        <label className="mb-2 block text-sm font-extrabold text-slate-700">
          نام کاربری
        </label>
        <div className="flex h-12 items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-sm shadow-violet-100 transition duration-200 focus-within:border-violet-300 focus-within:shadow-lg focus-within:shadow-violet-100">
          <AtSign className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            placeholder="اختیاری"
            className="w-full bg-transparent text-right text-sm font-bold text-slate-800 outline-none placeholder:text-right placeholder:text-slate-300"
          />
        </div>
      </div>

      <div>
        <label className="mb-3 block text-sm font-extrabold text-slate-700">
          نقش شما
        </label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole("user")}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-extrabold transition duration-300 ${
              role === "user"
                ? "border-violet-500 bg-violet-50 text-violet-700 shadow-lg shadow-violet-100"
                : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"
            }`}
          >
            <User className="h-5 w-5" />
            کاربر
          </button>
          <button
            type="button"
            onClick={() => setRole("maker")}
            className={`flex cursor-pointer items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-extrabold transition duration-300 ${
              role === "maker"
                ? "border-violet-500 bg-violet-50 text-violet-700 shadow-lg shadow-violet-100"
                : "border-violet-100 bg-white text-slate-500 hover:bg-violet-50"
            }`}
          >
            <Rocket className="h-5 w-5" />
            سازنده
          </button>
        </div>
      </div>

      <div>
        <label className="mb-3 block text-sm font-extrabold text-slate-700">
          علاقه‌مندی‌ها
        </label>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {interests.map((item) => (
            <button
              type="button"
              key={item.label}
              className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-100 bg-white px-3 py-3 text-xs font-extrabold text-slate-500 transition duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:text-violet-700"
            >
              <item.icon className="h-4 w-4 transition duration-300 group-hover:scale-110" />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setAccepted(!accepted)}
        className="flex w-full cursor-pointer items-center gap-3 text-right text-xs font-medium leading-6 text-slate-500"
      >
        <span
          className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border transition duration-300 ${
            accepted ? "border-violet-600 bg-violet-700 text-white" : "border-violet-200 bg-white text-transparent"
          }`}
        >
          <Check className="h-4 w-4" />
        </span>
        <span>
          قوانین و حریم خصوصی رواج را مطالعه کردم.
        </span>
      </button>

      <PrimaryButton onClick={goSuccess}>ورود به رواج</PrimaryButton>

      <button
        type="button"
        onClick={goSuccess}
        className="mt-2 w-full cursor-pointer rounded-2xl border border-violet-200 bg-white px-6 py-3 text-sm font-extrabold text-violet-700 transition duration-200 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100"
      >
        بعداً تکمیل می‌کنم
      </button>
    </div>
  );
}

function SuccessPanel() {
  return (
    <div className="text-center">
      <div className="relative mx-auto mt-6 grid h-28 w-28 place-items-center rounded-[1.75rem] bg-violet-50 shadow-xl shadow-violet-100">
        <span className="absolute inset-0 rounded-[2rem] border border-violet-100" />
        <Check className="relative h-16 w-16 text-violet-700" />
      </div>

      <div className="mt-6 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-700">
        در حال انتقال به صفحه اصلی...
      </div>

      <div className="mt-4 grid gap-3">
        <Link
          href="/"
          className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-6 py-4 text-sm font-extrabold text-white shadow-xl shadow-violet-200 transition duration-300 hover:-translate-y-1 hover:bg-violet-800"
        >
          رفتن به صفحه اصلی
          <ArrowLeft className="h-5 w-5 transition duration-300 group-hover:-translate-x-1" />
        </Link>
        <Link
          href="/me?view=product-submit"
          className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-200 bg-white px-6 py-4 text-sm font-extrabold text-violet-700 transition duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100"
        >
          معرفی محصول
          <Gift className="h-5 w-5 transition duration-300 group-hover:rotate-6" />
        </Link>
      </div>
    </div>
  );
}

export default function AuthFlowClient() {
  const [mode, setMode] = useState<AuthMode>("mobile");
  const [step, setStep] = useState<AuthStep>("login");

  const isSuccess = step === "success";

  const panel = useMemo(() => {
    if (step === "verify") {
      return <VerifyForm mode={mode} goProfile={() => setStep("profile")} goBack={() => setStep("login")} />;
    }

    if (step === "profile") {
      return <ProfileForm goSuccess={() => setStep("success")} />;
    }

    if (step === "success") {
      return <SuccessPanel />;
    }

    return <LoginForm mode={mode} setMode={setMode} goVerify={() => setStep("verify")} />;
  }, [mode, step]);

  return (
    <main lang="fa" dir="rtl" className="relative min-h-dvh overflow-hidden bg-[#fbfbff] px-4 py-5 text-right [direction:rtl] sm:px-6 sm:py-6 lg:px-8 lg:py-7">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute -right-24 top-10 h-96 w-96 rounded-full bg-violet-200/35 blur-3xl" />
        <div className="absolute left-0 top-32 h-96 w-96 rounded-full bg-amber-100/40 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-[22rem] w-[22rem] rounded-full bg-violet-100/45 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-64 w-64 rounded-full bg-emerald-100/35 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-80 w-80 rounded-full border border-white/70 opacity-60" />
        <div className="absolute bottom-8 left-8 h-80 w-80 rounded-full border border-white/60 opacity-50" />
      </div>

      <section className="mx-auto grid min-h-[calc(100dvh-3rem)] max-w-7xl items-center gap-7 lg:grid-cols-[0.95fr_1.05fr] lg:gap-10 lg:[direction:ltr]">
        <div dir="rtl" className="order-2 lg:order-1">
          <LeftHero isSuccess={isSuccess} />
        </div>

        <div dir="rtl" className="order-1 lg:order-2">
          <section className="mx-auto w-full max-w-[32.5rem] rounded-[2rem] border border-violet-100 bg-white/92 p-5 shadow-2xl shadow-violet-100/65 backdrop-blur-xl transition duration-200 hover:shadow-violet-200/75 sm:p-6 lg:p-7">
            <AuthCardHeader step={step} mode={mode} />
            {panel}
          </section>
        </div>
      </section>
    </main>
  );
}
