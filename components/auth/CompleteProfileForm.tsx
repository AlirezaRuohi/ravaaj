"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ElementType, type FormEvent } from "react";
import {
  ArrowLeft,
  AtSign,
  BriefcaseBusiness,
  Gift,
  Loader2,
  Star,
  UserRound,
} from "lucide-react";

type UserRole = "maker" | "explorer" | "both";

type CompleteProfileFormProps = {
  submitUrl?: string;
  redirectTo?: string;
};

const roles: Array<{ value: UserRole; title: string; description: string }> = [
  {
    value: "explorer",
    title: "کاوشگر محصول",
    description: "می‌خواهم محصول‌های تازه را کشف کنم، رأی بدهم و ذخیره کنم.",
  },
  {
    value: "maker",
    title: "سازنده محصول",
    description: "می‌خواهم محصولم را معرفی کنم و بازخورد بگیرم.",
  },
  {
    value: "both",
    title: "هر دو",
    description: "هم محصول کشف می‌کنم، هم ممکن است محصول معرفی کنم.",
  },
];

function validateName(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) return "نام و نام خانوادگی را وارد کن.";
  if (trimmedValue.length < 3) return "نام را کمی کامل‌تر وارد کن.";
  if (/\d/.test(trimmedValue)) return "نام نباید شامل عدد باشد.";

  return "";
}

function validateUsername(value: string) {
  const trimmedValue = value.trim();

  if (!trimmedValue) return "";

  if (!/^[a-zA-Z0-9_]{3,24}$/.test(trimmedValue)) {
    return "نام کاربری باید انگلیسی باشد و فقط شامل حروف، عدد یا _ باشد.";
  }

  return "";
}

export default function CompleteProfileForm({
  submitUrl = "/api/auth/complete-profile",
  redirectTo = "/me",
}: CompleteProfileFormProps) {
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [role, setRole] = useState<UserRole>("explorer");
  const [referralCode, setReferralCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // اگر کاربر با لینکِ دعوت آمده باشد، کدش در کوکیِ ravaj_ref است؛ فیلد را با آن پر می‌کنیم.
  useEffect(() => {
    const m = document.cookie.match(/(?:^|;\s*)ravaj_ref=([^;]+)/);
    if (m) queueMicrotask(() => setReferralCode(decodeURIComponent(m[1]).toUpperCase()));
  }, []);

  async function submitProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nameError = validateName(name);
    if (nameError) {
      setError(nameError);
      return;
    }

    const usernameError = validateUsername(username);
    if (usernameError) {
      setError(usernameError);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(submitUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim() || undefined,
          role,
          referralCode: referralCode.trim() || undefined,
        }),
      });

      const data = (await response.json()) as { message?: string; redirectTo?: string };

      if (!response.ok) {
        throw new Error(data.message || "ثبت مشخصات با خطا روبه‌رو شد.");
      }

      window.location.href = data.redirectTo || redirectTo;
    } catch (err) {
      setError(err instanceof Error ? err.message : "ثبت مشخصات با خطا روبه‌رو شد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[#fbfbff] px-4 py-8 sm:px-5 lg:px-8"
    >
      <div className="mx-auto flex min-h-[calc(100vh-64px)] w-full max-w-[1100px] items-center justify-center">
        <section className="grid w-full overflow-hidden rounded-[34px] border border-violet-100 bg-white shadow-[0_26px_90px_rgba(43,31,93,0.10)] lg:grid-cols-[0.92fr_1.08fr]">
          <aside className="relative hidden overflow-hidden bg-gradient-to-br from-violet-700 via-violet-600 to-violet-400 p-8 text-white lg:block">
            <div className="relative z-10 flex h-full min-h-[620px] flex-col justify-between">
              <Link href="/" className="inline-flex items-center gap-3 no-underline">
                <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-[22px] bg-white shadow-[0_14px_34px_rgba(35,18,86,.2)]">
                  <Image
                    src="/icons/ravaj.svg"
                    alt="لوگوی رواج"
                    width={56}
                    height={56}
                    priority
                    unoptimized
                    className="h-full w-full object-contain p-0.5"
                  />
                </span>
                <span>
                  <strong className="block text-[30px] font-black text-white">رواج</strong>
                  <span className="text-[12px] font-bold text-white/70">
                    شروع تجربه شخصی‌سازی‌شده
                  </span>
                </span>
              </Link>

              <div>
                <div className="mb-5 inline-flex items-center gap-2 rounded-2xl bg-white/12 px-3 py-2 text-[12px] font-black">
                  <Star className="h-4 w-4 text-amber-200" />
                  <span>فقط یک قدم تا ورود کامل</span>
                </div>

                <h1 className="text-[34px] font-black leading-tight">
                  پروفایلت را کامل کن تا رواج بهتر کمکت کند.
                </h1>

                <p className="mt-4 text-[14px] font-semibold leading-8 text-white/75">
                  با چند اطلاعات ساده، پیشنهادها، داشبورد و مسیر معرفی محصول دقیق‌تر برایت آماده می‌شود.
                </p>
              </div>

              <div className="rounded-[28px] border border-white/15 bg-white/10 p-5 backdrop-blur">
                <p className="text-[13px] font-bold leading-7 text-white/80">
                  بعد از تکمیل مشخصات، می‌توانی وارد داشبورد شوی یا محصولت را معرفی کنی.
                </p>
              </div>
            </div>
          </aside>

          <div className="p-5 sm:p-8 lg:p-10">
            <div className="mx-auto max-w-[560px]">
              <Link
                href="/"
                className="mb-6 inline-flex items-center gap-2 rounded-2xl bg-violet-50 px-3 py-2 text-[12px] font-black text-violet-700 no-underline transition-all duration-300 hover:-translate-x-1"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>بازگشت به رواج</span>
              </Link>

              <h2 className="text-[28px] font-black leading-tight text-slate-950 sm:text-[34px]">
                تکمیل مشخصات
              </h2>

              <p className="mt-3 text-[13.5px] font-semibold leading-7 text-slate-500">
                برای اینکه تجربه بهتری در رواج داشته باشی، چند مورد کوتاه را وارد کن.
              </p>

              <form onSubmit={submitProfile} className="mt-7 space-y-5">
                <Field
                  label="نام و نام خانوادگی"
                  value={name}
                  onChange={(value) => {
                    setName(value);
                    if (error) setError("");
                  }}
                  placeholder="مثلاً سارا محمدی"
                  icon={UserRound}
                />

                <Field
                  label="نام کاربری"
                  value={username}
                  onChange={(value) => {
                    setUsername(value);
                    if (error) setError("");
                  }}
                  placeholder="مثلاً sara"
                  icon={AtSign}
                  dir="ltr"
                  optional
                />

                <div>
                  <Field
                    label="کد معرف"
                    value={referralCode}
                    onChange={(value) => {
                      setReferralCode(value.toUpperCase());
                      if (error) setError("");
                    }}
                    placeholder="اگر کسی دعوتت کرده، کدش را وارد کن"
                    icon={Gift}
                    dir="ltr"
                    optional
                  />
                  <p className="mt-2 text-[11.5px] font-semibold leading-6 text-slate-400">
                    با واردکردنِ کدِ معرف، دعوت‌کننده‌ات اعتبارِ هدیه می‌گیرد و تو هم به جمعِ دوستانش اضافه می‌شوی.
                  </p>
                </div>

                <div>
                  <label className="mb-3 block text-[13px] font-black text-slate-900">
                    نقش تو در رواج
                  </label>

                  <div className="grid gap-3">
                    {roles.map((item) => (
                      <label
                        key={item.value}
                        className="flex cursor-pointer items-start gap-3 rounded-2xl border border-violet-100 bg-white p-4 transition-all duration-300 hover:border-violet-300 hover:bg-violet-50/60"
                      >
                        <input
                          type="radio"
                          name="role"
                          value={item.value}
                          checked={role === item.value}
                          onChange={() => setRole(item.value)}
                          className="mt-1 h-4 w-4 accent-violet-600"
                        />

                        <span>
                          <span className="flex items-center gap-2 text-[13px] font-black text-slate-900">
                            <BriefcaseBusiness className="h-4 w-4 text-violet-600" />
                            {item.title}
                          </span>
                          <span className="mt-1 block text-[12px] font-semibold leading-6 text-slate-500">
                            {item.description}
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                {error ? (
                  <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 text-[12px] font-bold leading-6 text-rose-600">
                    {error}
                  </div>
                ) : null}

                <button
                  type="submit"
                  disabled={loading}
                  className="inline-flex h-[52px] w-full cursor-pointer items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-violet-700 to-violet-500 px-5 text-[14px] font-black text-white shadow-[0_18px_42px_rgba(109,40,217,0.24)] transition-all duration-300 hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0"
                >
                  {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
                  <span>ذخیره و ادامه</span>
                  <ArrowLeft className="h-4 w-4" />
                </button>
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
  value,
  onChange,
  placeholder,
  icon: Icon,
  dir,
  optional,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  icon: ElementType;
  dir?: "rtl" | "ltr";
  optional?: boolean;
}) {
  return (
    <div>
      <label className="mb-2 flex items-center justify-between gap-3 text-[13px] font-black text-slate-900">
        <span>{label}</span>
        {optional ? (
          <span className="text-[11px] font-bold text-slate-400">اختیاری</span>
        ) : null}
      </label>

      <div className="flex h-[52px] items-center gap-3 rounded-2xl border border-violet-100 bg-white px-4 shadow-[0_12px_34px_rgba(43,31,93,0.04)] transition-all duration-300 focus-within:border-violet-300 focus-within:ring-4 focus-within:ring-violet-100">
        <Icon className="h-5 w-5 shrink-0 text-violet-600" />

        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          dir={dir ?? "rtl"}
          className={`min-w-0 flex-1 bg-transparent text-[13px] font-bold text-slate-700 outline-none placeholder:text-slate-400 ${
            dir === "ltr" ? "text-left" : "text-right"
          }`}
        />
      </div>
    </div>
  );
}
