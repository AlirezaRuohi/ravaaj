"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  Copy,
  CreditCard,
  MessageCircle,
  Phone,
  ReceiptText,
  RefreshCcw,
  RotateCcw,
  WalletCards
} from "lucide-react";

export type PaymentFailedProps = {
  orderCode: string;
  dateTime: string;
  amount: string;
  paymentMethod: string;
  failureTitle?: string;
  failureMessage?: string;
  failureReason?: string;
  email?: string;
  mobile?: string;
  heroImageSrc?: string;
  failedMarkImageSrc?: string;
  supportImageSrc?: string;
  retryHref?: string;
  changeMethodHref?: string;
  supportHref?: string;
  supportPhone?: string;
};

export default function PaymentFailed({
  orderCode,
  dateTime,
  amount,
  paymentMethod,
  failureTitle = "شبیه‌سازی تکمیل نشد",
  failureMessage = "هیچ مبلغی جابه‌جا و سفارش واقعی ثبت نشده است.",
  failureReason = "شبیه‌سازی انجام نشد. می‌توانی دوباره تلاش کنی.",
  email,
  mobile,
  heroImageSrc = "/payment/failed/payment-failed-hero.webp",
  failedMarkImageSrc = "/payment/failed/payment-failed-mark.webp",
  supportImageSrc = "/payment/failed/payment-failed-support.webp",
  retryHref = "/payment",
  changeMethodHref = "/payment",
  supportHref = "/contact",
  supportPhone = "۰۲۱-۱۲۳۴۵۶۷۸"
}: PaymentFailedProps) {
  const [copied, setCopied] = useState(false);

  const receiptTargets = useMemo(() => {
    const targets: string[] = [];

    if (email) {
      targets.push("ایمیل");
    }

    if (mobile) {
      targets.push("شماره موبایل");
    }

    return targets;
  }, [email, mobile]);

  const receiptNotice = useMemo(() => {
    if (receiptTargets.length === 2) {
      return "جزئیات تلاش آزمایشی در حساب شما قابل مشاهده است و پیام جداگانه‌ای ارسال نشده است.";
    }

    if (receiptTargets.length === 1) {
      return `اطلاعات تراکنش برای ${receiptTargets[0]} شما قابل ارسال است.`;
    }

    return "اطلاعات تراکنش برای پیگیری در همین صفحه نمایش داده شده است.";
  }, [receiptTargets]);

  const copyOrderCode = async () => {
    try {
      await navigator.clipboard.writeText(orderCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#fffafa] px-4 py-6 text-slate-950 sm:px-6 lg:px-8"
    >
      <section className="mx-auto w-full max-w-6xl space-y-5 sm:space-y-6">
        <section
          aria-labelledby="payment-failed-heading"
          className="relative overflow-hidden rounded-[2rem] border border-rose-100 bg-white/95 p-5 shadow-[0_24px_80px_rgba(244,63,94,0.08)] sm:p-7 lg:p-10"
        >
          <Decorations />

          <div className="relative grid items-center gap-7 lg:grid-cols-[minmax(300px,0.92fr)_minmax(0,1.08fr)] lg:gap-8 xl:grid-cols-2 xl:gap-10">
            <div className="order-2 text-center lg:order-1 lg:text-right">
              <h1
                id="payment-failed-heading"
                className="text-3xl font-black leading-[1.35] tracking-tight text-slate-950 sm:text-4xl lg:whitespace-nowrap lg:text-[2.25rem] xl:text-5xl"
              >
                شبیه‌سازی <span className="text-rose-500">ناموفق</span>
              </h1>

              <p className="mx-auto mt-4 max-w-2xl text-sm font-bold leading-8 text-slate-500 sm:text-base lg:mx-0 lg:whitespace-nowrap lg:text-[15px] xl:text-base">
                این تلاش فقط آزمایشی بود و تراکنش بانکی انجام نشد.
              </p>

              <p className="mx-auto mt-2 max-w-2xl text-sm font-bold leading-8 text-slate-500 sm:text-base lg:mx-0 lg:whitespace-nowrap lg:text-[15px] xl:text-base">
                لطفاً اطلاعات خود را بررسی کرده و دوباره تلاش کنید.
              </p>
            </div>

            <div className="order-1 flex justify-center lg:order-2 lg:justify-start">
              <Image
                src={heroImageSrc}
                alt="تصویر پرداخت ناموفق"
                width={520}
                height={520}
                sizes="(max-width: 640px) 86vw, (max-width: 1024px) 330px, (max-width: 1280px) 420px, 500px"
                className="h-auto w-full max-w-[300px] object-contain sm:max-w-[360px] lg:max-w-[330px] xl:max-w-[460px]"
                priority
              />
            </div>
          </div>
        </section>

        <section
          aria-label="جزئیات پرداخت ناموفق"
          className="rounded-[2rem] border border-slate-100 bg-white/95 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.06)] sm:p-7 lg:p-9"
        >
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <Image
              src={failedMarkImageSrc}
              alt="علامت ضربدر پرداخت ناموفق"
              width={132}
              height={132}
              sizes="(max-width: 640px) 96px, 132px"
              className="-mb-5 h-auto w-24 object-contain sm:-mb-6 sm:w-32"
              priority
            />

            <h2 className="mt-1 text-2xl font-black text-slate-950 sm:text-3xl">
              {failureTitle}
            </h2>

            <p className="mt-4 text-sm font-bold leading-7 text-slate-500 sm:text-base">
              {failureMessage}
            </p>

            <div className="mt-6 flex w-full max-w-xl items-start gap-4 rounded-2xl border border-rose-200 bg-rose-50/70 px-5 py-4 text-right shadow-[0_14px_40px_rgba(244,63,94,0.08)] sm:px-7">
              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-rose-500 shadow-sm">
                <AlertTriangle className="size-7" aria-hidden="true" />
              </div>

              <div>
                <h3 className="font-black text-rose-600">خطای پرداخت</h3>
                <p className="mt-2 text-sm font-bold leading-7 text-slate-500">
                  {failureReason}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-200 pt-7">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <InfoItem
                label="مبلغ"
                value={amount}
                icon={<WalletCards className="size-7" />}
                valueClassName="text-rose-500"
              />

              <InfoItem
                label="شماره سفارش"
                value={orderCode}
                valueDir="ltr"
                icon={<ReceiptText className="size-7" />}
                action={
                  <button
                    type="button"
                    onClick={copyOrderCode}
                    className="relative flex size-9 cursor-pointer items-center justify-center rounded-xl text-violet-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-md active:scale-95"
                    aria-label="کپی شماره سفارش"
                  >
                    <Copy className="size-4" aria-hidden="true" />
                    {copied ? (
                      <span className="absolute -top-9 whitespace-nowrap rounded-full bg-slate-950 px-3 py-1 text-xs font-bold text-white shadow-lg">
                        کپی شد
                      </span>
                    ) : null}
                  </button>
                }
              />

              <InfoItem
                label="تاریخ و زمان"
                value={dateTime}
                icon={<CalendarDays className="size-7" />}
              />

              <InfoItem
                label="روش پرداخت"
                value={paymentMethod}
                icon={<CreditCard className="size-7" />}
              />
            </div>

            {(email || mobile) ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {email ? (
                  <InfoItem
                    label="ایمیل پیگیری"
                    value={email}
                    valueDir="ltr"
                    icon={<MessageCircle className="size-7" />}
                  />
                ) : null}

                {mobile ? (
                  <InfoItem
                    label="شماره موبایل"
                    value={mobile}
                    valueDir="ltr"
                    icon={<Phone className="size-7" />}
                  />
                ) : null}
              </div>
            ) : null}

            <div className="mt-5 rounded-2xl border border-amber-100 bg-amber-50/70 px-5 py-4 text-center text-sm font-bold leading-7 text-slate-600">
              {receiptNotice}
            </div>

            <div className="mt-7 grid gap-4 md:grid-cols-2">
              <Link
                href={retryHref}
                className="group flex cursor-pointer items-center justify-center gap-3 rounded-2xl bg-violet-700 px-6 py-5 font-black text-white shadow-lg shadow-violet-200 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-xl hover:shadow-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-200 active:scale-[0.98]"
              >
                <RefreshCcw className="size-6 transition-transform duration-300 group-hover:rotate-180" aria-hidden="true" />
                تلاش مجدد
              </Link>

              <Link
                href={changeMethodHref}
                className="group flex cursor-pointer items-center justify-center gap-3 rounded-2xl border border-violet-200 bg-white px-6 py-5 font-black text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98]"
              >
                <RotateCcw className="size-6 transition-transform duration-300 group-hover:-translate-x-1" aria-hidden="true" />
                بازگشت و انتخاب روش دیگر
              </Link>
            </div>
          </div>
        </section>

        <section
          aria-label="پشتیبانی پرداخت"
          className="rounded-[2rem] border border-violet-100 bg-gradient-to-l from-violet-100/80 via-white to-rose-50 p-5 shadow-[0_18px_50px_rgba(124,58,237,0.08)] sm:p-7"
        >
          <div className="grid items-center gap-6 lg:grid-cols-[1fr_auto]">
            <div className="order-2 flex flex-col items-center text-center lg:order-1 lg:items-start lg:text-right">
              <h2 className="text-2xl font-black text-slate-950">به کمک نیاز دارید؟</h2>
              <p className="mt-3 max-w-2xl text-sm font-bold leading-7 text-slate-500 sm:text-base">
                اگر مشکل همچنان ادامه داشت، با پشتیبانی ما تماس بگیرید.
              </p>

              <div className="mt-5 grid w-full gap-3 sm:max-w-xl sm:grid-cols-2">
                <a
                  href={`tel:${supportPhone.replace(/[^\d+]/g, "")}`}
                  className="group flex cursor-pointer items-center justify-center gap-3 rounded-2xl border border-violet-100 bg-white px-5 py-4 font-black text-slate-700 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:text-violet-700 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98]"
                  dir="ltr"
                >
                  <Phone className="size-5 text-violet-600" aria-hidden="true" />
                  {supportPhone}
                </a>

                <Link
                  href={supportHref}
                  className="group flex cursor-pointer items-center justify-center gap-3 rounded-2xl border border-violet-100 bg-white px-5 py-4 font-black text-slate-700 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:text-violet-700 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98]"
                >
                  <MessageCircle className="size-5 text-violet-600" aria-hidden="true" />
                  چت با پشتیبانی
                </Link>
              </div>
            </div>

            <div className="order-1 flex justify-center lg:order-2">
              <Image
                src={supportImageSrc}
                alt="تصویر پشتیبانی پرداخت"
                width={240}
                height={180}
                sizes="(max-width: 640px) 180px, 240px"
                className="h-auto w-44 object-contain sm:w-56 lg:w-60"
              />
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}

type InfoItemProps = {
  label: string;
  value: string;
  icon: ReactNode;
  valueClassName?: string;
  valueDir?: "rtl" | "ltr";
  action?: ReactNode;
};

function InfoItem({
  label,
  value,
  icon,
  valueClassName = "text-slate-900",
  valueDir = "rtl",
  action
}: InfoItemProps) {
  return (
    <div className="rounded-2xl border border-slate-100 bg-white px-4 py-5 text-center shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-slate-100">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
        {icon}
      </div>

      <p className="mt-3 text-sm font-bold text-slate-500">{label}</p>

      <div className="mt-2 flex items-center justify-center gap-2">
        <p className={`break-words font-black ${valueClassName}`} dir={valueDir}>
          {value}
        </p>
        {action}
      </div>
    </div>
  );
}

function Decorations() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_16%_16%,rgba(244,63,94,0.10),transparent_30%),radial-gradient(circle_at_82%_20%,rgba(124,58,237,0.12),transparent_32%)]" />
      <span className="absolute left-[16%] top-[22%] size-3 rotate-12 rounded-[4px] bg-rose-300 opacity-80" />
      <span className="absolute left-[38%] top-[18%] size-3 rotate-45 rounded-[4px] bg-amber-400 opacity-80" />
      <span className="absolute right-[16%] top-[22%] size-2 rounded-full bg-violet-400 opacity-80" />
      <span className="absolute right-[38%] top-[62%] size-2 rotate-45 rounded-[3px] bg-rose-300 opacity-80" />
    </div>
  );
}
