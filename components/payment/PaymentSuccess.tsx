"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  Copy,
  CreditCard,
  Headphones,
  Mail,
  HandHeart,
  Phone,
  ReceiptText,
  Smartphone,
  Tag,
  User,
  WalletCards,
  MapPin
} from "lucide-react";

export type PaymentSuccessProps = {
  orderCode: string;
  date: string;
  amount: string;
  paymentMethod: string;
  status: string;
  email?: string | null;
  mobile?: string | null;
  payerName?: string | null;
  recipientName?: string | null;
  recipientPhone?: string | null;
  deliveryAddress?: string | null;
  postalCode?: string | null;
  baseAmount?: string | null;
  shippingCost?: string | null;
  pickupInstructions?: string | null;
  itemTitle?: string | null;
  entityLabel?: string | null;
  entityName?: string | null;
  depositNote?: string | null;
  bannerImageSrc?: string;
  successCheckImageSrc?: string;
  securePaymentImageSrc?: string;
  exploreHref?: string;
  backHref?: string | null;
  backLabel?: string | null;
  dashboardHref?: string;
  supportHref?: string;
  flowKind?: "demo" | "wallet" | "wallet_topup";
};

export default function PaymentSuccess({
  orderCode,
  date,
  amount,
  paymentMethod,
  status,
  email,
  mobile,
  payerName,
  recipientName,
  recipientPhone,
  deliveryAddress,
  postalCode,
  baseAmount,
  shippingCost,
  pickupInstructions,
  itemTitle,
  depositNote,
  bannerImageSrc = "/payment/payment-banner.webp",
  successCheckImageSrc = "/payment/success-check.webp",
  securePaymentImageSrc = "/payment/secure-payment.webp",
  exploreHref = "/hamrahi",
  backHref,
  backLabel,
  dashboardHref = "/me?view=payments",
  supportHref = "/contact",
  flowKind = "demo"
}: PaymentSuccessProps) {
  const [copied, setCopied] = useState(false);

  const supportMessage = useMemo(
    () => "اگر سوالی دارید، تیم پشتیبانی ما در تمام روزهای هفته در کنار شماست.",
    []
  );

  const receiptMessage = useMemo(() => {
    if (email && mobile) {
      return `${flowKind === "demo" ? "رسید آزمایشی" : "رسید پرداخت"} در حساب شما ثبت شد و از بخش پرداخت‌ها قابل مشاهده است.`;
    }

    if (email) {
      return `${flowKind === "demo" ? "رسید آزمایشی" : "رسید پرداخت"} در حساب شما ثبت شد و از بخش پرداخت‌ها قابل مشاهده است.`;
    }

    if (mobile) {
      return `${flowKind === "demo" ? "رسید آزمایشی" : "رسید پرداخت"} در حساب شما ثبت شد و از بخش پرداخت‌ها قابل مشاهده است.`;
    }

    return null;
  }, [email, mobile, flowKind]);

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
      className="min-h-screen overflow-x-hidden bg-[#fbf9ff] px-3 py-5 text-slate-950 sm:px-6 sm:py-8 lg:px-8"
    >
      <section className="mx-auto w-full max-w-6xl space-y-4 sm:space-y-6">
        <section
          aria-labelledby="payment-success-heading"
          className="relative overflow-hidden rounded-[1.5rem] border border-violet-100 bg-white/95 p-4 shadow-soft sm:rounded-card sm:p-7 lg:p-10 xl:p-12"
        >
          <Decorations />

          <div className="relative grid min-w-0 items-center gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,340px)] lg:gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(280px,460px)] xl:gap-12">
            <div className="min-w-0 text-center lg:text-right">
              <div className="mx-auto mb-0 w-[min(78vw,18rem)] lg:mx-0 lg:w-72">
                <Image
                  src={successCheckImageSrc}
                  alt="علامت تایید پرداخت موفق"
                  width={320}
                  height={160}
                  sizes="(max-width: 640px) 78vw, (max-width: 1024px) 288px, 288px"
                  className="-mb-8 h-auto w-full object-contain sm:-mb-10 lg:-mb-12"
                  priority
                />
              </div>

              <h1
                id="payment-success-heading"
                className="text-[clamp(1.75rem,6vw,2.75rem)] font-black leading-[1.45] tracking-tight text-slate-950 lg:whitespace-nowrap lg:text-[2rem] xl:text-[2.75rem]"
              >
                {flowKind === "wallet_topup" ? "شارژ کیف پول" : flowKind === "wallet" ? "پرداخت کیف پول" : "شبیه‌سازی"} با <span className="text-violet-600">موفقیت</span> انجام شد
              </h1>

              <p className="mx-auto mt-3 max-w-xl text-sm font-medium leading-8 text-slate-500 sm:mt-4 sm:text-base lg:mx-0 lg:max-w-none lg:whitespace-nowrap lg:text-[13px] xl:text-base">
                {flowKind === "wallet_topup"
                  ? "موجودی نقدی کیف پول به‌روزرسانی شد و تراکنش آن در دفتر کیف پول ثبت شد."
                  : flowKind === "wallet"
                    ? "مبلغ از کیف پول کسر و جزئیات آن در رسید و دفتر تراکنش‌ها ثبت شد."
                    : "درگاه آزمایشی جابه‌جایی بانکی ندارد، اما نتیجه روی داده‌های آزمایشی سامانه ثبت شده است."}
              </p>

              <div className="mx-auto mt-6 grid max-w-xl grid-cols-1 overflow-hidden rounded-2xl border border-violet-100 bg-violet-50/70 sm:mt-8 sm:grid-cols-2 lg:mx-0">
                <div className="flex min-w-0 items-center justify-between gap-4 border-b border-violet-100 px-4 py-4 sm:border-b-0 sm:border-l sm:px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-500">کد سفارش:</p>
                    <p className="mt-1 break-all font-mono font-black text-violet-700" dir="ltr">
                      {orderCode}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={copyOrderCode}
                    className="relative flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-xl text-violet-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-white hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-95"
                    aria-label="کپی کد سفارش"
                    aria-live="polite"
                  >
                    <Copy className="size-5" />
                    {copied ? (
                      <span className="absolute -top-9 whitespace-nowrap rounded-full bg-slate-950 px-3 py-1 text-xs font-bold text-white shadow-lg">
                        کپی شد
                      </span>
                    ) : null}
                  </button>
                </div>

                <div className="flex min-w-0 items-center justify-between gap-4 px-4 py-4 sm:px-5">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-500">تاریخ:</p>
                    <p className="mt-1 font-black text-slate-900">{date}</p>
                  </div>

                  <CalendarDays className="size-6 shrink-0 text-violet-600" aria-hidden="true" />
                </div>
              </div>
            </div>

            <div className="flex min-w-0 justify-center lg:justify-start">
              <Image
                src={bannerImageSrc}
                alt="تصویر کیف پول و رسید پرداخت"
                width={460}
                height={460}
                sizes="(max-width: 640px) 82vw, (max-width: 1024px) 340px, (max-width: 1280px) 340px, 460px"
                className="h-auto w-full max-w-[min(82vw,22rem)] object-contain sm:max-w-md lg:max-w-[340px] xl:max-w-[460px]"
                priority
              />
            </div>
          </div>
        </section>

        <section
          aria-label="جزئیات پرداخت"
          className="rounded-[1.5rem] border border-violet-100 bg-white/95 p-4 shadow-[0_20px_60px_rgba(124,58,237,0.08)] sm:rounded-card sm:p-7 lg:p-8"
        >
          <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(250px,320px)_minmax(0,1fr)] lg:gap-8">
            <div className="rounded-3xl border border-violet-100 bg-gradient-to-br from-violet-50 to-white p-5 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] sm:p-6">
              <div className="mx-auto mb-4 w-fit sm:mb-5">
                <Image
                  src={securePaymentImageSrc}
                  alt="علامت ثبت موفق پرداخت"
                  width={96}
                  height={96}
                  sizes="96px"
                  className="h-auto w-20 object-contain sm:w-24"
                />
              </div>

              <div className="flex items-center justify-center gap-2">
                <h2 className="text-lg font-black text-violet-700 sm:text-xl">{flowKind === "demo" ? "ثبت آزمایشی موفق" : "پرداخت موفق"}</h2>
                <CheckCircle2 className="size-5 shrink-0 text-violet-600" aria-hidden="true" />
              </div>

              <p className="mt-3 text-sm font-medium leading-7 text-slate-500 sm:mt-4">
                {flowKind === "demo"
                  ? "این عملیات از درگاه آزمایشی عبور کرده است و جابه‌جایی بانکی واقعی ندارد."
                  : flowKind === "wallet_topup"
                    ? "مبلغ شارژ به موجودی نقدی کیف پول افزوده و قابل استفاده در پرداخت‌های رواج است."
                    : "منبع پرداخت کیف پول در رسید ثبت شده و بازپرداخت احتمالی به همان منبع بازمی‌گردد."}
              </p>
            </div>

            <div className="min-w-0 space-y-1">
              {payerName ? (
                <PaymentRow
                  label="پرداخت‌کننده:"
                  value={payerName}
                  icon={<User className="size-5 sm:size-6" />}
                  valueClassName="text-slate-800"
                />
              ) : null}

              {itemTitle ? (
                <PaymentRow
                  label="بابت:"
                  value={itemTitle}
                  icon={<Tag className="size-5 sm:size-6" />}
                  valueClassName="text-slate-800"
                />
              ) : null}

              {baseAmount ? <PaymentRow label="مبلغ سطح همراهی:" value={baseAmount} icon={<WalletCards className="size-5 sm:size-6" />} /> : null}
              {shippingCost ? <PaymentRow label="هزینه ارسال:" value={shippingCost} icon={<MapPin className="size-5 sm:size-6" />} /> : null}
              {pickupInstructions ? <PaymentRow label="تحویل حضوری:" value={pickupInstructions} icon={<MapPin className="size-5 sm:size-6" />} /> : null}

              <PaymentRow
                label="مبلغ پرداخت‌شده:"
                value={amount}
                icon={<WalletCards className="size-5 sm:size-6" />}
                valueClassName="text-violet-700"
              />

              <PaymentRow
                label="روش پرداخت:"
                value={paymentMethod}
                icon={<CreditCard className="size-5 sm:size-6" />}
              />

              <PaymentRow
                label="وضعیت:"
                value={status}
                icon={<CheckCircle2 className="size-5 sm:size-6" />}
                valueClassName="text-emerald-600"
                iconClassName="bg-emerald-50 text-emerald-500"
              />

              {email ? (
                <PaymentRow
                  label="ایمیل رسید:"
                  value={email}
                  icon={<Mail className="size-5 sm:size-6" />}
                  valueClassName="text-slate-600"
                  valueDir="ltr"
                />
              ) : null}

              {mobile ? (
                <PaymentRow
                  label="شماره موبایل:"
                  value={mobile}
                  icon={<Smartphone className="size-5 sm:size-6" />}
                  valueClassName="text-slate-600"
                  valueDir="ltr"
                />
              ) : null}

              {deliveryAddress ? (
                <PaymentRow
                  label="نشانی تحویل:"
                  value={[recipientName, recipientPhone, deliveryAddress, postalCode ? `کد پستی ${postalCode}` : ""].filter(Boolean).join(" — ")}
                  icon={<MapPin className="size-5 sm:size-6" />}
                  valueClassName="text-slate-700"
                />
              ) : null}
            </div>
          </div>
        </section>

        {depositNote ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-violet-100 bg-violet-50 px-4 py-4 text-center text-sm font-black leading-7 text-violet-700 shadow-sm sm:px-5">
            <WalletCards className="size-5 shrink-0 text-violet-600 sm:size-6" aria-hidden="true" />
            <span>{depositNote}</span>
          </div>
        ) : null}

        {receiptMessage ? (
          <div className="flex items-center justify-center gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-4 text-center text-sm font-bold leading-7 text-slate-600 shadow-sm sm:px-5">
            {email ? (
              <Mail className="size-5 shrink-0 text-emerald-600 sm:size-6" aria-hidden="true" />
            ) : (
              <Phone className="size-5 shrink-0 text-emerald-600 sm:size-6" aria-hidden="true" />
            )}
            <span>{receiptMessage}</span>
          </div>
        ) : null}

        <nav aria-label="اقدامات پرداخت" className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
          {backHref ? (
            <Link
              href={backHref}
              className="group flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-2xl bg-violet-700 px-5 py-4 text-center text-sm font-black text-white shadow-lg shadow-violet-200 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-xl hover:shadow-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-200 active:scale-[0.98] sm:px-6 sm:py-5 sm:text-base"
            >
              <ChevronLeft className="size-5 shrink-0 transition-transform duration-300 group-hover:-translate-x-1 sm:size-6" />
              {backLabel || "بازگشت و مشاهده"}
            </Link>
          ) : (
            <Link
              href={exploreHref}
              className="group flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-2xl bg-violet-700 px-5 py-4 text-center text-sm font-black text-white shadow-lg shadow-violet-200 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-xl hover:shadow-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-200 active:scale-[0.98] sm:px-6 sm:py-5 sm:text-base"
            >
              <ChevronLeft className="size-5 shrink-0 transition-transform duration-300 group-hover:-translate-x-1 sm:size-6" />
              مشاهده همراهی‌ها
            </Link>
          )}

          <Link
            href={dashboardHref}
            className="group flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-2xl border border-violet-200 bg-white px-5 py-4 text-center text-sm font-black text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98] sm:px-6 sm:py-5 sm:text-base"
          >
            <ReceiptText className="size-5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 sm:size-6" />
            تراکنش‌های من
          </Link>

          <Link
            href={exploreHref}
            className="group flex min-h-14 cursor-pointer items-center justify-center gap-3 rounded-2xl border border-violet-200 bg-white px-5 py-4 text-center text-sm font-black text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98] sm:col-span-2 sm:px-6 sm:py-5 sm:text-base lg:col-span-1"
          >
            <HandHeart className="size-5 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 sm:size-6" />
            مشاهده همراهی‌ها
          </Link>
        </nav>

        <section className="rounded-[1.5rem] border border-violet-100 bg-gradient-to-l from-violet-100/80 via-white to-violet-50 p-4 shadow-[0_18px_50px_rgba(124,58,237,0.08)] sm:rounded-card sm:p-6">
          <div className="flex min-w-0 flex-col items-center justify-center gap-5 md:flex-row-reverse md:items-center md:gap-8 xl:justify-between">
            <div className="flex size-20 shrink-0 items-center justify-center rounded-full bg-violet-100 text-violet-700 sm:size-24 lg:size-28">
              <Headphones className="size-11 sm:size-14 lg:size-16" aria-hidden="true" />
            </div>

            <div className="min-w-0 text-center md:max-w-2xl md:text-right">
              <div className="flex items-center justify-center gap-2 md:justify-start">
                <h2 className="text-xl font-black text-violet-700 sm:text-2xl">پشتیبانی ۲۴/۷</h2>
                <CheckCircle2 className="size-5 shrink-0 text-violet-600 sm:size-6" aria-hidden="true" />
              </div>

              <p className="mt-2 text-sm font-medium leading-7 text-slate-500 sm:mt-3">
                {supportMessage}
              </p>

              <Link
                href={supportHref}
                className="group mt-4 flex min-h-14 w-full cursor-pointer items-center justify-center gap-3 rounded-2xl bg-white px-5 py-4 text-sm font-black text-violet-600 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:bg-violet-700 hover:text-white hover:shadow-lg hover:shadow-violet-200 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98] sm:mx-auto sm:w-fit sm:px-6 sm:text-base md:mx-0"
              >
                <Headphones className="size-5 shrink-0 sm:size-6" />
                تماس با پشتیبانی
              </Link>
            </div>
          </div>
        </section>
      </section>
    </main>
  );
}

type PaymentRowProps = {
  label: string;
  value: string;
  icon: ReactNode;
  valueClassName?: string;
  iconClassName?: string;
  valueDir?: "rtl" | "ltr";
};

function PaymentRow({
  label,
  value,
  icon,
  valueClassName = "text-slate-800",
  iconClassName = "bg-violet-50 text-violet-600",
  valueDir = "rtl"
}: PaymentRowProps) {
  return (
    <div className="grid min-w-0 grid-cols-[48px_minmax(0,1fr)] items-center gap-3 border-b border-dashed border-slate-200 py-4 last:border-b-0 sm:grid-cols-[56px_minmax(0,1fr)] sm:gap-4 sm:py-5">
      <div className={`flex size-10 shrink-0 items-center justify-center rounded-2xl sm:size-12 ${iconClassName}`}>
        {icon}
      </div>

      <div className="grid min-w-0 gap-1 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4">
        <p className="text-sm font-bold text-slate-500">{label}</p>
        <p
          className={`min-w-0 break-words text-sm font-black sm:text-base sm:text-left ${valueClassName}`}
          dir={valueDir}
        >
          {value}
        </p>
      </div>
    </div>
  );
}

function Decorations() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_18%_18%,rgba(139,92,246,0.14),transparent_32%),radial-gradient(circle_at_72%_28%,rgba(16,185,129,0.12),transparent_28%)]" />
      <span className="absolute left-[12%] top-[18%] hidden size-3 rotate-12 rounded-[4px] bg-violet-400 opacity-80 sm:block" />
      <span className="absolute left-[32%] top-[23%] hidden size-3 rotate-45 rounded-[4px] bg-amber-400 opacity-80 sm:block" />
      <span className="absolute left-[18%] top-[70%] hidden size-2 rotate-45 rounded-[3px] bg-violet-500 opacity-70 sm:block" />
      <span className="absolute right-[18%] top-[16%] size-2 rounded-full bg-emerald-400 opacity-80" />
      <span className="absolute right-[32%] top-[55%] hidden size-2 rotate-45 rounded-[3px] bg-amber-400 opacity-80 sm:block" />
    </div>
  );
}
