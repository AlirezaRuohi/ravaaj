"use client";

import Image from "next/image";
import ContactAttachmentPicker, { validateContactAttachment } from "./ContactAttachmentPicker";
import { useEffect, useRef, useState, type FormEvent, type SVGProps } from "react";
import { BadgeHelp, Box, CheckCircle2, ChevronLeft, CircleAlert, Clock3, Handshake, Mail, PackageCheck, PenLine, Send, ShieldCheck, Star, UsersRound } from "lucide-react";

function InstagramIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

const primaryChannels = [
  {
    title: "پشتیبانی ایمیلی",
    description: "برای سؤال‌های عمومی و پیگیری‌ها",
    note: "پیگیری از طریق ایمیل",
    href: "mailto:support@ravaaj.ir",
    icon: <Mail className="h-7 w-7" />,
    iconClass: "bg-gradient-to-br from-violet-500 to-violet-700 text-white",
  },
  {
    title: "فرم تماس",
    description: "برای ارسال پیام مستقیم به تیم رواج",
    note: "ثبت درخواست در همین صفحه",
    href: "#contact-form-title",
    icon: <Mail className="h-7 w-7" />,
    iconClass: "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white",
  },
  {
    title: "اینستاگرام",
    description: "خبرها و ارتباط نزدیک‌تر با جامعه رواج",
    note: "خبرها و ارتباط با جامعه رواج",
    href: "https://instagram.com/ravaj_platform",
    icon: <InstagramIcon className="h-7 w-7" />,
    iconClass:
      "bg-[radial-gradient(circle_at_30%_100%,#ffd600_0%,#ff7a00_22%,#ff0169_48%,#d300c5_68%,#7638fa_100%)] text-white",
  },
  {
    title: "مرکز راهنما",
    description: "پاسخ پرسش‌های متداول و آموزش‌ها",
    note: "در دسترس ۲۴/۷",
    href: "/faq",
    icon: <BadgeHelp className="h-7 w-7" />,
    iconClass: "bg-gradient-to-br from-violet-500 to-purple-700 text-white",
  },
];

const subjects = [
  {
    value: "product",
    label: "ثبت محصول",
    icon: <Box className="h-4 w-4" />,
    iconMotion: "group-hover:rotate-12 group-hover:scale-125",
  },
  {
    value: "follow-up",
    label: "پیگیری همراهی",
    icon: <UsersRound className="h-4 w-4" />,
    iconMotion: "group-hover:-translate-y-1 group-hover:scale-110",
  },
  {
    value: "issue",
    label: "گزارش مشکل",
    icon: <CircleAlert className="h-4 w-4" />,
    iconMotion: "group-hover:animate-[ravaj-icon-shake_.42s_ease-in-out]",
  },
  {
    value: "collaboration",
    label: "همکاری",
    icon: <Handshake className="h-4 w-4" />,
    iconMotion: "group-hover:-rotate-12 group-hover:scale-125",
  },
  {
    value: "other",
    label: "سایر موارد",
    icon: <PenLine className="h-4 w-4" />,
    iconMotion: "group-hover:rotate-6 group-hover:scale-110",
  },
];

const useCases = [
  {
    title: "راهنمای ثبت محصول",
    description: "کمک در فرایند ثبت، ویرایش و بهینه‌سازی اطلاعات محصول",
    action: "ثبت و مدیریت",
    icon: <PackageCheck className="h-7 w-7" />,
    iconClass: "bg-violet-100 text-violet-700",
    actionClass: "bg-violet-50 text-violet-700",
  },
  {
    title: "پیگیری درخواست",
    description: "پیگیری وضعیت بررسی‌ها، تأییدها و مراحل معرفی محصول",
    action: "پیگیری سریع",
    icon: <UsersRound className="h-7 w-7" />,
    iconClass: "bg-emerald-100 text-emerald-600",
    actionClass: "bg-emerald-50 text-emerald-700",
  },
  {
    title: "گزارش مشکل",
    description: "گزارش خطا یا بیان مشکلات فنی و کاربری پلتفرم",
    action: "ارسال گزارش",
    icon: <CircleAlert className="h-7 w-7" />,
    iconClass: "bg-amber-100 text-amber-600",
    actionClass: "bg-amber-50 text-amber-700",
  },
  {
    title: "همکاری و رسانه",
    description: "فرصت‌های همکاری، تبلیغات، رسانه و رویدادها",
    action: "همکاری کنیم",
    icon: <Handshake className="h-7 w-7" />,
    iconClass: "bg-indigo-100 text-indigo-700",
    actionClass: "bg-indigo-50 text-indigo-700",
  },
];

export default function ContactPage() {
  const [subject, setSubject] = useState("product");
  const [customSubject, setCustomSubject] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [attachmentError, setAttachmentError] = useState("");
  const customSubjectRef = useRef<HTMLInputElement>(null);
  const [submitted, setSubmitted] = useState(false);
  const [trackingId, setTrackingId] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const successMessageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!submitted) return;

    const animationFrame = window.requestAnimationFrame(() => {
      successMessageRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      successMessageRef.current?.focus({ preventScroll: true });
    });

    return () => window.cancelAnimationFrame(animationFrame);
  }, [submitted]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (subject === "other" && (customSubject.trim().length < 2 || customSubject.trim().length > 60)) {
      setError("لطفاً موضوع دلخواه را بین ۲ تا ۶۰ نویسه وارد کن.");
      customSubjectRef.current?.focus();
      return;
    }
    if (attachment && validateContactAttachment(attachment)) {
      setError(validateContactAttachment(attachment));
      return;
    }
    if (attachmentError) {
      setError("ابتدا مشکل فایل انتخابی را برطرف کن.");
      return;
    }
    const form = new FormData(event.currentTarget);
    form.set("subject", subject === "other" ? customSubject.trim() : subject);
    form.delete("attachment");
    if (attachment) form.set("attachment", attachment, attachment.name);
    setSending(true);
    setError("");
    try {
      const res = await fetch("/api/contact", { method: "POST", credentials: "include", body: form });
      if (!res.ok) {
        const d = (await res.json().catch(() => ({}))) as { message?: string };
        setError(d.message || "ارسال پیام ناموفق بود.");
        return;
      }
      const data = (await res.json()) as { trackingId?: string };
      setTrackingId(data.trackingId ?? "");
      setSubmitted(true);
      setAttachment(null);
      setAttachmentError("");
      setCustomSubject("");
      setSubject("product");
    } catch {
      setError("ارسال پیام ناموفق بود. اتصالت را بررسی کن.");
    } finally {
      setSending(false);
    }
  }

  return (
    <main
      dir="rtl"
      className="contact-page overflow-x-clip bg-[#fbfaff] pb-14 text-right [direction:rtl] sm:pb-16 lg:pb-20"
      style={{ direction: "rtl", textAlign: "right" }}
    >
      <section className="relative isolate mt-16 overflow-hidden bg-[radial-gradient(circle_at_15%_20%,rgba(124,58,237,0.18),transparent_28%),radial-gradient(circle_at_88%_8%,rgba(196,181,253,0.22),transparent_25%),linear-gradient(180deg,#ffffff_0%,#fcfaff_100%)] sm:mt-16 md:mt-16 lg:mt-20 xl:mt-10">
        <div className="pointer-events-none absolute inset-0 -z-10 opacity-50 [background-image:linear-gradient(rgba(124,58,237,.035)_1px,transparent_1px),linear-gradient(90deg,rgba(124,58,237,.035)_1px,transparent_1px)] [background-size:34px_34px]" />

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <span className="ravaj-decor-float absolute left-[5%] top-[28%] hidden h-4 w-4 rounded-full bg-violet-500 shadow-[0_0_0_7px_rgba(139,92,246,.10),0_8px_24px_rgba(109,40,217,.30)] min-[420px]:block sm:left-[7%] sm:top-[24%] sm:h-5 sm:w-5 md:bottom-[20%] md:left-[10%] md:top-auto lg:bottom-[18%] lg:left-[8%]" />
          <span className="ravaj-decor-drift absolute bottom-[15%] left-[34%] hidden h-3 w-3 rounded-full bg-amber-400 shadow-[0_0_0_6px_rgba(251,191,36,.11),0_7px_20px_rgba(245,158,11,.28)] sm:block sm:h-4 sm:w-4" />
          <span className="ravaj-decor-twinkle absolute right-[4%] top-[12%] h-2.5 w-2.5 rounded-full bg-violet-400 shadow-[0_0_18px_rgba(139,92,246,.55)] sm:right-[7%] sm:top-[18%] sm:h-3.5 sm:w-3.5 md:hidden xl:block" />
          <span className="ravaj-decor-twinkle absolute bottom-[24%] right-[44%] hidden h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_18px_rgba(251,191,36,.55)] xl:block" />

          <Star
            className="ravaj-decor-star absolute left-[43%] top-[12%] hidden h-7 w-7 text-amber-400 drop-shadow-[0_7px_12px_rgba(245,158,11,.22)] sm:block md:hidden xl:block xl:h-8 xl:w-8"
            fill="currentColor"
            strokeWidth={1.7}
          />
          <Star
            className="ravaj-decor-star-alt absolute bottom-[13%] right-[5%] hidden h-5 w-5 text-violet-500 drop-shadow-[0_6px_12px_rgba(109,40,217,.22)] sm:block sm:h-6 sm:w-6 md:hidden xl:block"
            fill="currentColor"
            strokeWidth={1.7}
          />

          <span className="ravaj-decor-ring absolute left-[18%] top-[10%] hidden h-10 w-10 rounded-full border-2 border-violet-300/60 lg:block" />
          <span className="ravaj-decor-ring-alt absolute bottom-[12%] left-[47%] hidden h-7 w-7 rounded-full border-2 border-amber-300/70 xl:block" />
        </div>

        <div className="relative z-10 mx-auto grid w-full max-w-[1560px] items-center gap-5 px-4 pb-6 pt-8 sm:gap-7 sm:px-6 sm:pb-8 sm:pt-10 md:px-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:gap-10 lg:px-10 lg:pb-10 lg:pt-14 xl:gap-14 xl:px-14 2xl:px-16">
          <div className="ravaj-reveal order-1 w-full max-w-[760px] justify-self-center px-0 text-center sm:px-2 lg:order-none lg:justify-self-end lg:pr-6 lg:text-right xl:pr-10">
            <h1 className="text-center text-[clamp(2.65rem,11vw,4rem)] font-black leading-[1.25] tracking-tight text-slate-950 sm:text-6xl lg:text-right lg:text-[3.5rem] xl:text-[4.5rem] 2xl:text-[5.25rem]">
              تماس با <span className="text-violet-700">رواج</span>
            </h1>

            <p className="mx-auto mt-5 max-w-[720px] text-center text-base leading-8 text-slate-600 sm:mt-6 sm:text-lg sm:leading-9 md:text-xl lg:mx-0 lg:mt-6 lg:max-w-[620px] lg:text-right lg:text-xl lg:leading-[1.9] xl:mt-7 xl:max-w-[720px] xl:text-2xl xl:leading-[2.05]">
              سوالی داری، نیاز به راهنمایی داری یا می‌خواهی محصولت را معرفی کنی؟
              تیم رواج کنار توست.
            </p>

            <div className="mt-6 grid w-full grid-cols-1 gap-3 min-[480px]:grid-cols-2 lg:mt-8 lg:flex lg:w-auto lg:flex-wrap lg:justify-start lg:gap-4">
              <span className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-violet-100 bg-white/90 px-4 py-3 text-sm font-bold text-slate-600 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-md sm:px-5 sm:py-3.5 sm:text-base">
                <Clock3 className="h-4 w-4 text-violet-600" />
                پاسخ‌گویی سریع
              </span>
              <span className="inline-flex items-center justify-center gap-2.5 rounded-2xl border border-violet-100 bg-white/90 px-4 py-3 text-sm font-bold text-slate-600 shadow-sm transition duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-md sm:px-5 sm:py-3.5 sm:text-base">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                حفظ محرمانگی اطلاعات
              </span>
            </div>
          </div>

          <div className="relative order-2 mx-auto aspect-square w-full max-w-[300px] min-[420px]:max-w-[350px] sm:max-w-[390px] md:max-w-[400px] lg:order-none lg:aspect-[5/4] lg:max-w-[460px] xl:max-w-[680px]">
            <Image
              src="/images/contact-hero.webp"
              alt="ارتباط با تیم پشتیبانی رواج"
              fill
              priority
              sizes="(max-width: 419px) 300px, (max-width: 639px) 350px, (max-width: 767px) 390px, (max-width: 1023px) 400px, (max-width: 1279px) 460px, 680px"
              className="object-contain object-center drop-shadow-[0_30px_45px_rgba(91,33,182,.18)]"
            />
          </div>
        </div>
      </section>

      <section
        aria-labelledby="contact-channels-title"
        className="mx-auto w-full max-w-[1520px] px-4 pb-8 pt-3 sm:px-6 sm:pb-10 sm:pt-4 lg:px-8 lg:pt-5 xl:px-12"
      >
        <h2 id="contact-channels-title" className="sr-only">
          راه‌های تماس با رواج
        </h2>

        <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-2 lg:grid-cols-4 [direction:rtl]">
          {primaryChannels.map((channel) => (
            <a
              key={channel.title}
              href={channel.href}
              target={channel.href.startsWith("http") ? "_blank" : undefined}
              rel={channel.href.startsWith("http") ? "noreferrer" : undefined}
              style={{ animationDelay: `${primaryChannels.indexOf(channel) * 90}ms` }}
              className="ravaj-reveal group cursor-pointer rounded-[1.5rem] border border-white bg-white p-4 text-center shadow-[0_16px_45px_rgba(76,29,149,.07)] ring-1 ring-slate-100 transition duration-300 ease-out hover:-translate-y-2 hover:scale-[1.015] hover:shadow-[0_24px_60px_rgba(109,40,217,.14)] hover:ring-violet-300 active:scale-[.99] sm:rounded-[1.75rem] sm:p-5"
            >
              <span
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl shadow-[0_10px_25px_rgba(76,29,149,.16)] transition duration-300 group-hover:-rotate-3 group-hover:scale-110 ${channel.iconClass}`}
              >
                {channel.icon}
              </span>
              <h3 className="mt-5 text-lg font-black text-slate-900">
                {channel.title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-500 sm:min-h-12">
                {channel.description}
              </p>
              <span className="mt-4 inline-flex items-center gap-2 rounded-full bg-violet-50 px-3 py-2 text-xs font-semibold text-slate-500">
                <Clock3 className="h-3.5 w-3.5 text-violet-600" />
                {channel.note}
              </span>
            </a>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="contact-form-title"
        className="mx-auto w-full max-w-[1520px] px-4 py-3 sm:px-6 sm:py-5 lg:px-8 xl:px-12"
      >
        <div className="grid items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_350px] [direction:rtl]">
          <div className="ravaj-reveal rounded-[1.5rem] border border-white bg-white p-4 text-right shadow-[0_20px_65px_rgba(76,29,149,.08)] ring-1 ring-slate-100 transition duration-500 hover:shadow-[0_28px_80px_rgba(76,29,149,.11)] sm:rounded-[2rem] sm:p-6 lg:p-8">
            <div className="flex items-center justify-between gap-4">
              <div className="text-right">
                <h2
                  id="contact-form-title"
                  className="text-right text-xl font-black text-slate-950 sm:text-2xl"
                >
                  فرم تماس با ما
                </h2>
                <p className="mt-2 text-right text-sm leading-6 text-slate-500">
                  اطلاعات را وارد کن تا همکاران ما در اولین فرصت پاسخ بدهند.
                </p>
              </div>
              <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-700 sm:flex">
                <Send className="h-6 w-6" />
              </span>
            </div>

            {submitted ? (
              <div
                ref={successMessageRef}
                role="status"
                tabIndex={-1}
                aria-live="polite"
                className="mt-6 scroll-mt-24 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center outline-none sm:mt-8 sm:scroll-mt-32 sm:rounded-3xl sm:p-8"
              >
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h3 className="mt-4 text-xl font-black text-emerald-950">
                  پیام شما ثبت شد
                </h3>
                <p className="mt-2 text-sm leading-7 text-emerald-800">
                  ممنون که با رواج در ارتباط هستید. تیم پشتیبانی به‌زودی پاسخ
                  خواهد داد.
                </p>
                {trackingId ? (
                  <p dir="ltr" className="mx-auto mt-3 w-fit rounded-xl bg-white px-4 py-2 font-mono text-sm font-black text-emerald-800 ring-1 ring-emerald-200">
                    {trackingId}
                  </p>
                ) : null}
                <button
                  type="button"
                  onClick={() => { setSubmitted(false); setTrackingId(""); }}
                  className="mt-5 cursor-pointer rounded-xl border border-emerald-300 bg-white px-5 py-2.5 text-sm font-bold text-emerald-700 transition duration-300 hover:-translate-y-0.5 hover:bg-emerald-100 hover:shadow-md active:scale-[.98]"
                >
                  ارسال پیام جدید
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="mt-6 space-y-4 text-right sm:mt-7 sm:space-y-5"
              >
                <label className="block text-right">
                  <span className="mb-2 block text-right text-sm font-bold text-slate-700">
                    نام و نام خانوادگی
                  </span>
                  <input
                    dir="rtl"
                    name="name"
                    required
                    autoComplete="name"
                    placeholder="مثال: علی محمدی"
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-right text-sm outline-none transition duration-300 placeholder:text-right placeholder:text-slate-400 hover:border-violet-300 hover:shadow-sm focus:-translate-y-0.5 focus:border-violet-500 focus:shadow-md focus:ring-4 focus:ring-violet-100 sm:text-base"
                  />
                </label>

                <label className="block text-right">
                  <span className="mb-2 block text-right text-sm font-bold text-slate-700">
                    ایمیل یا شماره تماس
                  </span>
                  <input
                    dir="rtl"
                    name="contact"
                    required
                    inputMode="email"
                    placeholder="مثال: ali@example.com یا ۰۹۱۲..."
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-right text-sm outline-none transition duration-300 placeholder:text-right placeholder:text-slate-400 hover:border-violet-300 hover:shadow-sm focus:-translate-y-0.5 focus:border-violet-500 focus:shadow-md focus:ring-4 focus:ring-violet-100 sm:text-base"
                  />
                </label>

                <fieldset className="text-right">
                  <legend className="mb-3 text-right text-sm font-bold text-slate-700">
                    موضوع
                  </legend>
                  <div className={`grid grid-cols-1 gap-3 min-[460px]:grid-cols-2 md:grid-cols-3 [direction:rtl] ${subject === "other" ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>
                    {subjects.map((item) => {
                      const active = subject === item.value;

                      if (item.value === "other") {
                        return (
                          <div key={item.value} className={`flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2 transition duration-300 ${active ? "col-span-1 border-violet-500 bg-violet-50 text-violet-700 ring-2 ring-violet-100 min-[460px]:col-span-2" : "border-slate-200 text-slate-600 hover:border-violet-300 hover:bg-violet-50/70"}`}>
                            <button type="button" aria-pressed={active}
                              onClick={() => { setSubject("other"); setError(""); window.setTimeout(() => customSubjectRef.current?.focus(), 0); }}
                              className="flex shrink-0 cursor-pointer items-center gap-2 text-sm font-bold">
                              <PenLine className="h-4 w-4" />
                              {active ? <span className="sr-only">سایر موارد، انتخاب‌شده</span> : <span>سایر موارد</span>}
                            </button>
                            {active ? (
                              <input ref={customSubjectRef} name="customSubject" type="text" required minLength={2} maxLength={60}
                                value={customSubject} onChange={(event) => setCustomSubject(event.target.value)}
                                placeholder="موضوع دلخواه..." aria-label="موضوع دلخواه"
                                className="h-9 min-w-0 w-full flex-1 rounded-lg border border-violet-200 bg-white px-2 text-right text-xs font-bold outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100" />
                            ) : null}
                          </div>
                        );
                      }

                      return (
                        <label
                          key={item.value}
                          className={`group flex cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl border px-3 py-3 text-sm font-bold transition duration-300 active:scale-[.97] ${
                            active
                              ? "border-violet-500 bg-violet-50 text-violet-700 ring-2 ring-violet-100"
                              : "border-slate-200 text-slate-600 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/70 hover:shadow-sm"
                          }`}
                        >
                          <input
                            type="radio"
                            name="subject"
                            value={item.value}
                            checked={active}
                            onChange={() => { setSubject(item.value); setError(""); if (item.value === "other") window.setTimeout(() => customSubjectRef.current?.focus(), 0); }}
                            className="sr-only"
                          />
                          <span
                            aria-hidden="true"
                            className={`inline-flex shrink-0 transition-transform duration-300 ease-out ${item.iconMotion}`}
                          >
                            {item.icon}
                          </span>
                          <span className="transition-transform duration-300 group-hover:-translate-x-0.5">
                            {item.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </fieldset>

                <label className="block text-right">
                  <span className="mb-2 block text-right text-sm font-bold text-slate-700">
                    پیام شما
                  </span>
                  <textarea
                    dir="rtl"
                    name="message"
                    required
                    rows={5}
                    placeholder="لطفاً پیام خود را اینجا بنویسید..."
                    className="min-h-32 w-full resize-y rounded-xl border border-slate-200 bg-white px-4 py-3 text-right text-sm leading-7 outline-none transition duration-300 placeholder:text-right placeholder:text-slate-400 hover:border-violet-300 hover:shadow-sm focus:-translate-y-0.5 focus:border-violet-500 focus:shadow-md focus:ring-4 focus:ring-violet-100 sm:min-h-36 sm:text-base"
                  />
                </label>

                <ContactAttachmentPicker file={attachment} onFileChange={setAttachment} error={attachmentError} onError={setAttachmentError} />

                {error ? (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm font-bold text-rose-600">{error}</p>
                ) : null}

                <button
                  type="submit"
                  disabled={sending}
                  className="ravaj-shine group inline-flex min-h-[52px] w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-xl bg-gradient-to-l from-violet-800 via-violet-700 to-purple-600 px-5 py-3.5 text-base font-black text-white shadow-[0_14px_35px_rgba(109,40,217,.28)] transition-all duration-300 hover:-translate-y-1 hover:gap-3 hover:shadow-[0_20px_45px_rgba(109,40,217,.38)] active:translate-y-0 active:scale-[.985] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
                >
                  <Send className="h-5 w-5 shrink-0 transition-transform duration-300 ease-out group-hover:-rotate-3 group-hover:scale-110" />
                  <span className="transition-transform duration-300 ease-out group-hover:scale-[1.03]">
                    {sending ? "در حال ارسال..." : "ارسال پیام"}
                  </span>
                </button>

                <a
                  href="/faq"
                  className="group flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-violet-700 transition duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50 hover:shadow-sm active:scale-[.99]"
                >
                  مشاهده پرسش‌های متداول
                  <ChevronLeft className="h-4 w-4 transition-transform duration-300 group-hover:-translate-x-1" />
                </a>

                <p className="flex items-center justify-center gap-2 text-center text-xs leading-6 text-slate-400">
                  <ShieldCheck className="h-4 w-4" />
                  اطلاعات شما کاملاً امن و محرمانه باقی می‌ماند.
                </p>
              </form>
            )}
          </div>

          <aside className="ravaj-reveal grid gap-4 text-right md:grid-cols-5 xl:block xl:space-y-5" style={{ animationDelay: "130ms" }}>
            <div className="rounded-[2rem] border border-white bg-white p-5 shadow-[0_18px_55px_rgba(76,29,149,.07)] ring-1 ring-slate-100 transition duration-500 hover:-translate-y-1 hover:shadow-[0_24px_65px_rgba(76,29,149,.11)] md:col-span-3 xl:col-auto">
              <div className="flex items-center gap-3 rounded-2xl bg-gradient-to-l from-violet-50 to-purple-50 p-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white text-violet-700 shadow-sm">
                  <Clock3 className="h-6 w-6" />
                </span>
                <div className="text-right">
                  <h2 className="text-right font-black text-slate-900">
                    پیگیری درخواست‌ها
                  </h2>
                  <p className="mt-1 text-right text-sm text-slate-500">
                    پیام‌ها پس از ثبت بررسی می‌شوند.
                  </p>
                </div>
              </div>

              <div className="mt-5">
                <h3 className="text-right text-sm font-black text-slate-900">
                  راه‌های ارتباطی
                </h3>
                <div className="mt-3 space-y-3">
                  <a
                    href="mailto:support@ravaaj.ir"
                    className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-100 p-3 transition duration-300 hover:-translate-y-0.5 hover:border-violet-300 hover:bg-violet-50/70 hover:shadow-sm active:scale-[.99]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <Mail className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 text-right">
                      <span className="block text-right text-xs text-slate-400">
                        ایمیل
                      </span>
                      <span
                        dir="ltr"
                        className="mt-1 block break-all text-right text-xs font-semibold text-slate-700 [unicode-bidi:plaintext] sm:truncate"
                      >
                        support@ravaaj.ir
                      </span>
                    </span>
                    <ChevronLeft className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:-translate-x-1 group-hover:text-violet-600" />
                  </a>

                  <a
                    href="#contact-form-title"
                    className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-100 p-3 transition duration-300 hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-emerald-50/60 hover:shadow-sm active:scale-[.99]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <Mail className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 text-right">
                      <span className="block text-right text-xs text-slate-400">
                        فرم تماس
                      </span>
                      <span
                        dir="ltr"
                        className="mt-1 block text-right text-xs font-semibold text-slate-700 [unicode-bidi:plaintext]"
                      >
                        ارسال درخواست از همین صفحه
                      </span>
                    </span>
                    <ChevronLeft className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:-translate-x-1 group-hover:text-violet-600" />
                  </a>

                  <a
                    href="https://instagram.com/ravaj_platform"
                    target="_blank"
                    rel="noreferrer"
                    className="group flex cursor-pointer items-center gap-3 rounded-2xl border border-slate-100 p-3 transition duration-300 hover:-translate-y-0.5 hover:border-pink-300 hover:bg-pink-50/60 hover:shadow-sm active:scale-[.99]"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-100 text-pink-600 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                      <InstagramIcon className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1 text-right">
                      <span className="block text-right text-xs text-slate-400">
                        اینستاگرام
                      </span>
                      <span
                        dir="ltr"
                        className="mt-1 block text-right text-xs font-semibold text-slate-700 [unicode-bidi:plaintext]"
                      >
                        @ravaj_platform
                      </span>
                    </span>
                    <ChevronLeft className="h-4 w-4 text-slate-400 transition-transform duration-300 group-hover:-translate-x-1 group-hover:text-violet-600" />
                  </a>
                </div>
              </div>
            </div>

            <div className="rounded-[2rem] border border-amber-100 bg-gradient-to-br from-amber-50 to-white p-5 shadow-[0_18px_55px_rgba(180,83,9,.06)] transition duration-500 hover:-translate-y-1 hover:shadow-[0_24px_65px_rgba(180,83,9,.11)] md:col-span-2 md:flex md:h-full md:flex-col md:items-center md:justify-center md:text-center xl:col-auto xl:block xl:h-auto xl:text-right">
              <div className="flex items-start gap-3 md:flex-col md:items-center md:justify-center md:gap-4 xl:flex-row xl:items-start xl:justify-start xl:gap-3">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white text-amber-500 shadow-sm">
                  <Star className="h-6 w-6" />
                </span>
                <div className="text-right md:text-center xl:text-right">
                  <h3 className="text-right font-black text-slate-900 md:text-center xl:text-right">
                    محصولی برای معرفی داری؟
                  </h3>
                  <p className="mt-2 text-right text-sm leading-6 text-slate-500 md:text-center xl:text-right">
                    محصولت را برای ما بفرست تا تیم رواج آن را بررسی و معرفی کند.
                  </p>
                </div>
              </div>
              <a
                href="/me?view=product-submit"
                className="ravaj-shine group mt-5 inline-flex w-full cursor-pointer items-center justify-center gap-2 overflow-hidden rounded-2xl bg-amber-500 px-4 py-3 text-sm font-black text-white transition-all duration-300 ease-out hover:-translate-y-0.5 hover:bg-amber-600 hover:shadow-[0_10px_24px_rgba(217,119,6,.22)] active:translate-y-0 active:scale-[.99] md:mt-6 md:max-w-[15rem] xl:max-w-none"
              >
                <PackageCheck className="h-4 w-4 transition-transform duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6" />
                محصولم را معرفی کنم
              </a>
            </div>
          </aside>
        </div>
      </section>

      <section
        aria-labelledby="contact-reasons-title"
        className="mx-auto w-full max-w-[1520px] px-4 pt-12 sm:px-6 sm:pt-16 lg:px-8 xl:px-12"
      >
        <div className="text-center">
          <h2
            id="contact-reasons-title"
            className="text-center text-2xl font-black text-slate-950 sm:text-3xl"
          >
            برای چه مواردی می‌توانید با رواج در ارتباط باشید؟
          </h2>
          <div className="mx-auto mt-4 h-1 w-10 rounded-full bg-amber-400" />
        </div>

        <div className="mt-7 grid grid-cols-1 gap-4 min-[520px]:grid-cols-2 lg:mt-8 xl:grid-cols-4 [direction:rtl]">
          {useCases.map((item) => (
            <article
              key={item.title}
              style={{ animationDelay: `${useCases.indexOf(item) * 90}ms` }}
              className="ravaj-reveal group rounded-[1.5rem] border border-white bg-white p-4 text-center shadow-[0_16px_45px_rgba(76,29,149,.06)] ring-1 ring-slate-100 transition duration-300 hover:-translate-y-2 hover:shadow-[0_24px_60px_rgba(76,29,149,.12)] hover:ring-violet-200 sm:rounded-[1.75rem] sm:p-5"
            >
              <span
                className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl transition duration-300 group-hover:-rotate-3 group-hover:scale-110 ${item.iconClass}`}
              >
                {item.icon}
              </span>
              <h3 className="mt-5 text-lg font-black text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-7 text-slate-500 sm:min-h-14">
                {item.description}
              </p>
              <span
                className={`mt-5 inline-flex items-center gap-1 rounded-full px-4 py-2 text-sm font-bold transition duration-300 group-hover:gap-2 ${item.actionClass}`}
              >
                {item.action}
                <ChevronLeft className="h-4 w-4" />
              </span>
            </article>
          ))}
        </div>
      </section>

      <style jsx global>{`
        @keyframes ravaj-fade-up {
          from {
            opacity: 0;
            transform: translateY(24px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }


        @keyframes ravaj-icon-shake {
          0%, 100% { transform: rotate(0deg) scale(1); }
          25% { transform: rotate(-10deg) scale(1.14); }
          50% { transform: rotate(10deg) scale(1.18); }
          75% { transform: rotate(-6deg) scale(1.14); }
        }

        @keyframes ravaj-decor-float {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(8px, -15px, 0) scale(1.08); }
        }

        @keyframes ravaj-decor-drift {
          0%, 100% { transform: translate3d(0, 0, 0); }
          50% { transform: translate3d(-12px, -9px, 0); }
        }

        @keyframes ravaj-decor-twinkle {
          0%, 100% { opacity: .5; transform: scale(.78); }
          50% { opacity: 1; transform: scale(1.28); }
        }

        @keyframes ravaj-decor-star {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(-8deg) scale(1); }
          50% { transform: translate3d(4px, -12px, 0) rotate(10deg) scale(1.08); }
        }

        @keyframes ravaj-decor-star-alt {
          0%, 100% { transform: translate3d(0, 0, 0) rotate(8deg); }
          50% { transform: translate3d(-6px, -10px, 0) rotate(-10deg); }
        }

        @keyframes ravaj-decor-ring {
          0%, 100% { opacity: .42; transform: scale(.92); }
          50% { opacity: .9; transform: scale(1.12); }
        }

        .ravaj-decor-float {
          animation: ravaj-decor-float 4.8s ease-in-out infinite;
        }

        .ravaj-decor-drift {
          animation: ravaj-decor-drift 5.8s ease-in-out infinite 400ms;
        }

        .ravaj-decor-twinkle {
          animation: ravaj-decor-twinkle 2.7s ease-in-out infinite;
        }

        .ravaj-decor-star {
          animation: ravaj-decor-star 5.2s ease-in-out infinite;
        }

        .ravaj-decor-star-alt {
          animation: ravaj-decor-star-alt 4.4s ease-in-out infinite 250ms;
        }

        .ravaj-decor-ring,
        .ravaj-decor-ring-alt {
          animation: ravaj-decor-ring 3.6s ease-in-out infinite;
        }

        .ravaj-decor-ring-alt {
          animation-delay: 650ms;
        }

        .ravaj-reveal {
          opacity: 0;
          animation: ravaj-fade-up 700ms cubic-bezier(.22, 1, .36, 1) forwards;
        }


        .ravaj-shine {
          position: relative;
          isolation: isolate;
        }

        .ravaj-shine::after {
          content: "";
          position: absolute;
          inset-block: 0;
          left: -45%;
          width: 30%;
          pointer-events: none;
          transform: skewX(-20deg);
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent);
          transition: left 650ms ease;
        }

        .ravaj-shine:hover::after {
          left: 120%;
        }

        @media (min-width: 768px) and (max-width: 1199px) {
          .ravaj-decor-float,
          .ravaj-decor-drift,
          .ravaj-decor-ring {
            opacity: .62;
            animation-duration: 7.2s;
          }
        }

        @media (hover: none) {
          .contact-page a:hover,
          .contact-page button:hover,
          .contact-page label:hover {
            transform: none;
          }

          .ravaj-shine:hover::after {
            left: -45%;
          }
        }

        @media (max-width: 359px) {
          .contact-page {
            font-size: 15px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .ravaj-reveal,
          .ravaj-decor-float,
          .ravaj-decor-drift,
          .ravaj-decor-twinkle,
          .ravaj-decor-star,
          .ravaj-decor-star-alt,
          .ravaj-decor-ring,
          .ravaj-decor-ring-alt {
            opacity: 1;
            animation: none !important;
            transform: none !important;
          }

          .contact-page *,
          .contact-page *::before,
          .contact-page *::after {
            scroll-behavior: auto !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </main>
  );
}
