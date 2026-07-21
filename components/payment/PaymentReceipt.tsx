"use client";


import { RuntimeImage } from "@/components/media/RuntimeImage";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  BadgeCheck,
  CalendarDays,
  Check,
  Copy,
  Download,
  Home,
  Mail,
  MessageCircle,
  Phone,
  ReceiptText,
  ShieldCheck,
  ShoppingBag
} from "lucide-react";

export type PaymentReceiptProps = {
  orderCode: string;
  dateTime: string;
  amount: string;
  paymentMethod: string;
  trackingCode: string;
  paymentReference: string;
  gateway: string;
  title?: string;
  payerName?: string;
  recipientName?: string;
  recipientPhone?: string;
  deliveryAddress?: string;
  postalCode?: string;
  baseAmount?: string;
  shippingCost?: string;
  pickupInstructions?: string;
  walletCashAmount?: string;
  walletBonusAmount?: string;
  gatewayAmount?: string;
  statusLabel?: string;
  backHref?: string;
  email?: string;
  mobile?: string;
  heroImageSrc?: string;
  homeHref?: string;
  ordersHref?: string;
  supportHref?: string;
  isDemo?: boolean;
};

export default function PaymentReceipt({
  orderCode,
  dateTime,
  amount,
  paymentMethod,
  trackingCode,
  paymentReference,
  gateway,
  title,
  payerName,
  recipientName,
  recipientPhone,
  deliveryAddress,
  postalCode,
  baseAmount,
  shippingCost,
  pickupInstructions,
  walletCashAmount,
  walletBonusAmount,
  gatewayAmount,
  statusLabel,
  backHref,
  email,
  mobile,
  heroImageSrc = "/payment/receipt/payment-receipt-hero.webp",
  homeHref = "/",
  ordersHref = "/me?view=payments",
  isDemo = false
}: PaymentReceiptProps) {
  const [copied, setCopied] = useState(false);
  const downloadReceipt = () => {
    if (typeof window !== "undefined") window.print();
  };

  const deliveryText = useMemo(() => {
    const receiptKind = isDemo ? "رسید آزمایشی" : "رسید پرداخت";
    if (email && mobile) return `${receiptKind} در حساب شما ذخیره شد؛ ارسال ایمیل یا پیامک انجام نشده است.`;
    if (email) return `${receiptKind} در حساب شما ذخیره شد؛ ارسال ایمیل انجام نشده است.`;
    if (mobile) return `${receiptKind} در حساب شما ذخیره شد؛ ارسال پیامک انجام نشده است.`;
    return `${receiptKind} در حساب شما ثبت شد.`;
  }, [email, mobile, isDemo]);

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
      className="min-h-screen overflow-x-hidden bg-[#fbf9ff] px-0 py-0 text-slate-950 md:px-5 md:py-4 lg:px-8 lg:py-6"
    >
      <style>{`
        .receipt-print { display: none; }
        @media print {
          @page { margin: 14mm; }
          body { background: #fff !important; }
          .receipt-screen { display: none !important; }
          .receipt-print {
            display: block !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        }
      `}</style>

      {/* نسخهٔ تمیز و مخصوص چاپ/دانلود رسید */}
      <div className="receipt-print" dir="rtl">
        <div className="mx-auto max-w-md px-2 py-4 text-slate-900">
          <div className="flex items-end justify-between border-b-2 border-violet-700 pb-3">
            <div className="flex items-center gap-2.5">
              {/* لوگوی رواج در خروجی PDF */}
              <RuntimeImage src="/icons/ravaj.svg" alt="رواج" width={44} height={44} className="h-11 w-11 shrink-0 object-contain" />
              <div>
                <p className="text-xl font-black leading-none text-violet-700">رواج</p>
                <p className="mt-1 text-[11px] font-bold text-slate-500">رسید پرداخت</p>
              </div>
            </div>
            <p className="text-[11px] font-bold text-slate-500">{dateTime}</p>
          </div>

          <table className="mt-5 w-full border-collapse text-[13px]">
            <tbody>
              <ReceiptPrintRow label="کد سفارش" value={orderCode} ltr />
              {payerName ? <ReceiptPrintRow label="پرداخت‌کننده" value={payerName} /> : null}
              {mobile ? <ReceiptPrintRow label="شماره موبایل" value={mobile} ltr /> : null}
              {title ? <ReceiptPrintRow label="بابت" value={title} /> : null}
              {deliveryAddress ? <ReceiptPrintRow label="گیرنده" value={[recipientName, recipientPhone].filter(Boolean).join(" — ")} /> : null}
              {deliveryAddress ? <ReceiptPrintRow label="نشانی تحویل" value={deliveryAddress} /> : null}
              {postalCode ? <ReceiptPrintRow label="کد پستی" value={postalCode} ltr /> : null}
              {pickupInstructions ? <ReceiptPrintRow label="تحویل حضوری" value={pickupInstructions} /> : null}
              {baseAmount ? <ReceiptPrintRow label="مبلغ سطح همراهی" value={baseAmount} /> : null}
              {shippingCost ? <ReceiptPrintRow label="هزینه ارسال" value={shippingCost} /> : null}
              {walletBonusAmount ? <ReceiptPrintRow label="از اعتبار هدیه" value={walletBonusAmount} /> : null}
              {walletCashAmount ? <ReceiptPrintRow label="از موجودی نقدی" value={walletCashAmount} /> : null}
              {gatewayAmount ? <ReceiptPrintRow label="از درگاه" value={gatewayAmount} /> : null}
              <ReceiptPrintRow label="روش پرداخت" value={paymentMethod} />
              <ReceiptPrintRow label="شماره پیگیری" value={trackingCode} ltr />
              <ReceiptPrintRow label="شماره مرجع" value={paymentReference} ltr />
              <ReceiptPrintRow label="درگاه پرداخت" value={gateway} />
              {statusLabel ? <ReceiptPrintRow label="وضعیت" value={statusLabel} /> : null}
            </tbody>
          </table>

          <div className="mt-5 flex items-center justify-between border-t-2 border-violet-700 pt-3">
            <span className="text-sm font-black text-slate-700">مبلغ پرداختی</span>
            <span className="text-xl font-black text-violet-700">{amount}</span>
          </div>

          <p className="mt-8 text-center text-[10px] font-bold leading-5 text-slate-400">
            این رسید توسط پلتفرم رواج صادر شده است. کد پیگیری بالا را برای هرگونه پشتیبانی نگه دارید.
          </p>
        </div>
      </div>

      <section className="receipt-screen mx-auto w-full max-w-none lg:max-w-6xl">
        <article className="relative overflow-hidden border-0 bg-transparent p-0 shadow-none lg:rounded-[2rem] lg:border lg:border-violet-100 lg:bg-white/95 lg:p-9 lg:shadow-[0_24px_80px_rgba(124,58,237,0.10)]">
          <section
            aria-labelledby="payment-receipt-heading"
            className="relative grid items-center gap-6 md:grid-cols-[minmax(210px,0.72fr)_minmax(0,1.28fr)] md:gap-4 md:[direction:ltr] lg:grid-cols-[minmax(300px,0.9fr)_minmax(0,1.1fr)] lg:gap-10"
          >
            <div dir="rtl" className="order-2 text-center md:order-2 md:text-right">
              <div className="flex items-center justify-center gap-2 md:justify-start lg:gap-3">
                <BadgeCheck className="size-9 shrink-0 text-emerald-500" aria-hidden="true" />
                <h1
                  id="payment-receipt-heading"
                  className="text-4xl font-black leading-[1.35] tracking-tight text-slate-950 sm:text-5xl md:text-[2rem] lg:whitespace-nowrap lg:text-[2.65rem] xl:text-6xl"
                >
                  رسید پرداخت
                </h1>
              </div>

              <p className="mx-auto mt-5 max-w-2xl text-sm font-bold leading-7 text-slate-600 md:mx-0 md:text-[13px] lg:whitespace-nowrap lg:text-base lg:leading-8">
                شبیه‌سازی پرداخت تکمیل شد؛ تراکنش بانکی انجام نشده است.
              </p>

              <p className="mx-auto mt-2 max-w-2xl text-sm font-bold leading-7 text-slate-500 md:mx-0 md:text-[13px] lg:whitespace-nowrap lg:text-base lg:leading-8">
                از خرید شما سپاسگزاریم.
              </p>
            </div>

            <div className="order-1 flex justify-center md:order-1 md:justify-start">
              <Image
                src={heroImageSrc}
                alt="تصویر کیف پول و رسید پرداخت"
                width={500}
                height={380}
                sizes="(max-width: 640px) 82vw, (max-width: 1024px) 260px, 430px"
                className="h-auto w-full max-w-[280px] object-contain sm:max-w-[330px] md:max-w-[260px] lg:max-w-[360px] xl:max-w-[420px]"
                priority
              />
            </div>
          </section>

          <section
            aria-label="اطلاعات اصلی رسید"
            className="relative mt-10 rounded-[1.75rem] border border-violet-100 bg-white/90 px-5 pb-6 pt-12 shadow-[0_18px_60px_rgba(15,23,42,0.06)] sm:px-8 sm:pb-8"
          >
            <div className="absolute left-1/2 top-0 flex size-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-violet-100 bg-white shadow-[0_12px_35px_rgba(124,58,237,0.14)]">
              <div className="flex size-11 items-center justify-center rounded-full bg-emerald-500 text-white">
                <Check className="size-7" aria-hidden="true" />
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              <TopInfo
                label="کد سفارش"
                value={orderCode}
                valueDir="ltr"
                icon={<ReceiptText className="size-6" />}
                action={
                  <button
                    type="button"
                    onClick={copyOrderCode}
                    className="relative flex size-10 cursor-pointer items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-100 hover:shadow-md active:scale-95"
                    aria-label="کپی کد سفارش"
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

              <TopInfo
                label="تاریخ و زمان پرداخت"
                value={dateTime}
                icon={<CalendarDays className="size-6" />}
              />
            </div>

            <div className="mt-6 overflow-hidden rounded-2xl border border-violet-100 bg-white">
              <div className="border-b border-violet-100 bg-violet-50/60 px-5 py-4">
                <h2 className="text-xl font-black text-violet-700">جزئیات پرداخت</h2>
              </div>

              <div className="divide-y divide-violet-100">
                {payerName ? <ReceiptRow label="پرداخت‌کننده" value={payerName} /> : null}
                {title ? <ReceiptRow label="بابت" value={title} /> : null}
                {deliveryAddress ? <ReceiptRow label="گیرنده" value={[recipientName, recipientPhone].filter(Boolean).join(" — ")} /> : null}
                {deliveryAddress ? <ReceiptRow label="نشانی تحویل" value={deliveryAddress} /> : null}
                {postalCode ? <ReceiptRow label="کد پستی" value={postalCode} valueDir="ltr" /> : null}
                {pickupInstructions ? <ReceiptRow label="تحویل حضوری" value={pickupInstructions} /> : null}
                {baseAmount ? <ReceiptRow label="مبلغ سطح همراهی" value={baseAmount} /> : null}
                {shippingCost ? <ReceiptRow label="هزینه ارسال" value={shippingCost} /> : null}
                {walletBonusAmount ? <ReceiptRow label="از اعتبار هدیه" value={walletBonusAmount} /> : null}
                {walletCashAmount ? <ReceiptRow label="از موجودی نقدی" value={walletCashAmount} /> : null}
                {gatewayAmount ? <ReceiptRow label="از درگاه" value={gatewayAmount} /> : null}
                <ReceiptRow label="مبلغ پرداختی" value={amount} valueClassName="text-violet-700" />
                {statusLabel ? <ReceiptRow label="وضعیت" value={statusLabel} valueClassName="text-emerald-600" /> : null}
                <ReceiptRow label="روش پرداخت" value={paymentMethod} />
                <ReceiptRow label="شماره پیگیری" value={trackingCode} valueDir="ltr" />
                <ReceiptRow label="شماره مرجع پرداخت" value={paymentReference} valueDir="ltr" />
                <ReceiptRow label="درگاه پرداخت" value={gateway} />
              </div>
            </div>

            {(email || mobile) ? (
              <section className="mt-6 rounded-2xl border border-violet-100 bg-violet-50/50 p-5">
                <div className="flex items-center gap-3">
                  <Mail className="size-7 text-violet-600" aria-hidden="true" />
                  <h2 className="text-xl font-black text-violet-700">اطلاعات ارسال رسید</h2>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-3">
                  {email ? (
                    <DeliveryInfo
                      label="ایمیل"
                      value={email}
                      valueDir="ltr"
                      icon={<Mail className="size-6" />}
                    />
                  ) : null}

                  {mobile ? (
                    <DeliveryInfo
                      label="شماره موبایل"
                      value={mobile}
                      valueDir="ltr"
                      icon={<Phone className="size-6" />}
                    />
                  ) : null}

                  <DeliveryInfo
                    label="وضعیت ارسال"
                    value={deliveryText}
                    icon={<MessageCircle className="size-6" />}
                  />
                </div>
              </section>
            ) : null}

            <section className="mt-6 rounded-2xl border border-violet-100 bg-white p-5">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <ShieldCheck className="size-8" aria-hidden="true" />
                </div>

                <div>
                  <h2 className="text-xl font-black text-violet-700">{isDemo ? "ثبت آزمایشی پرداخت" : "ثبت پرداخت"}</h2>
                  <p className="mt-3 text-sm font-bold leading-7 text-slate-500 sm:text-base">
                    {isDemo
                      ? "این رسید مربوط به درگاه آزمایشی رواج است؛ رکورد برای آزمودن جریان سفارش و پیگیری داخل سامانه ثبت شده است."
                      : "این رسید از روی تراکنش ثبت‌شده در رواج صادر شده و جزئیات منبع پرداخت را نشان می‌دهد."}
                  </p>
                </div>
              </div>
            </section>

            <nav aria-label="اقدامات رسید پرداخت" className="receipt-actions mt-7 grid gap-3 md:grid-cols-3 xl:gap-4">
              <button
                type="button"
                onClick={downloadReceipt}
                className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-violet-700 px-4 py-4 text-sm font-black whitespace-nowrap text-white shadow-lg shadow-violet-200 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-xl hover:shadow-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-200 active:scale-[0.98] sm:text-base md:px-3 md:text-[13px] lg:text-sm xl:gap-3 xl:px-6 xl:py-5 xl:text-base"
              >
                <Download className="size-5 shrink-0 xl:size-6" aria-hidden="true" />
                دانلود رسید
              </button>

              <Link
                href={ordersHref}
                className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-300 bg-white px-4 py-4 text-sm font-black whitespace-nowrap text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98] sm:text-base md:px-3 md:text-[13px] lg:text-sm xl:gap-3 xl:px-6 xl:py-5 xl:text-base"
              >
                <ShoppingBag className="size-5 shrink-0 xl:size-6" aria-hidden="true" />
                تراکنش‌های من
              </Link>

              {backHref ? (
                <Link
                  href={backHref}
                  className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-300 bg-white px-4 py-4 text-sm font-black whitespace-nowrap text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98] sm:text-base md:px-3 md:text-[13px] lg:text-sm xl:gap-3 xl:px-6 xl:py-5 xl:text-base"
                >
                  <ReceiptText className="size-5 shrink-0 xl:size-6" aria-hidden="true" />
                  مشاهده مورد حمایت‌شده
                </Link>
              ) : (
                <Link
                  href={homeHref}
                  className="group flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-violet-300 bg-white px-4 py-4 text-sm font-black whitespace-nowrap text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98] sm:text-base md:px-3 md:text-[13px] lg:text-sm xl:gap-3 xl:px-6 xl:py-5 xl:text-base"
                >
                  <Home className="size-5 shrink-0 xl:size-6" aria-hidden="true" />
                  صفحه اصلی
                </Link>
              )}
            </nav>
          </section>
        </article>
      </section>
    </main>
  );
}

type TopInfoProps = {
  label: string;
  value: string;
  icon: ReactNode;
  valueDir?: "rtl" | "ltr";
  action?: ReactNode;
};

function TopInfo({ label, value, icon, valueDir = "rtl", action }: TopInfoProps) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-violet-100 bg-white px-5 py-4 shadow-sm">
      <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
        {icon}
      </div>

      <div className="min-w-0 flex-1 text-right">
        <p className="text-sm font-bold text-slate-500">{label}</p>
        <p className="mt-1 break-words text-right font-black text-slate-950" dir={valueDir}>
          {value}
        </p>
      </div>

      {action}
    </div>
  );
}

function ReceiptPrintRow({ label, value, ltr = false }: { label: string; value: string; ltr?: boolean }) {
  return (
    <tr className="border-b border-dashed border-slate-200">
      <td className="py-2 text-slate-500">{label}</td>
      <td className="py-2 text-left font-black text-slate-900" dir={ltr ? "ltr" : "rtl"}>{value}</td>
    </tr>
  );
}

type ReceiptRowProps = {
  label: string;
  value: string;
  valueClassName?: string;
  valueDir?: "rtl" | "ltr";
};

function ReceiptRow({
  label,
  value,
  valueClassName = "text-slate-950",
  valueDir = "rtl"
}: ReceiptRowProps) {
  return (
    <div className="grid grid-cols-1 gap-2 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
      <p className="font-bold text-slate-500">{label}</p>
      <p className={`break-words font-black ${valueClassName}`} dir={valueDir}>
        {value}
      </p>
    </div>
  );
}

type DeliveryInfoProps = {
  label: string;
  value: string;
  icon: ReactNode;
  valueDir?: "rtl" | "ltr";
};

function DeliveryInfo({ label, value, icon, valueDir = "rtl" }: DeliveryInfoProps) {
  return (
    <div className="rounded-2xl border border-violet-100 bg-white px-4 py-5 text-center shadow-sm">
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
        {icon}
      </div>
      <p className="mt-3 text-sm font-bold text-slate-500 md:text-[13px] xl:text-sm">{label}</p>
      <p className="mt-2 break-words text-[15px] font-black leading-7 text-slate-950 md:text-sm xl:text-base" dir={valueDir}>
        {value}
      </p>
    </div>
  );
}
