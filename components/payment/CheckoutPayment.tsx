"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ReceiptText,
  ShieldCheck,
  ShoppingBag,
  Tag,
  WalletCards,
  X
} from "lucide-react";

export type CheckoutPaymentProps = {
  amount: string;
  orderTitle: string;
  orderDescription?: string;
  orderCode?: string;
  subtotal?: string;
  discountCode?: string;
  discountLabel?: string;
  discountAmount?: string;
  tax?: string | null;
  heroImageSrc?: string;
  gatewayHref?: string;
  cartHref?: string;
  onApplyDiscount?: (code: string) => void;
};

export default function CheckoutPayment({
  amount,
  orderTitle,
  orderDescription,
  orderCode,
  subtotal,
  discountCode = "EALIREZA20",
  discountLabel = "۲۰٪ تخفیف",
  discountAmount = "-۱۰۰,۰۰۰ تومان",
  tax,
  heroImageSrc = "/payment/checkout/payment-checkout-hero.webp",
  gatewayHref = "/payment/gateway",
  cartHref = "/products",
  onApplyDiscount
}: CheckoutPaymentProps) {
  const [coupon, setCoupon] = useState(discountCode);
  const [appliedCoupon, setAppliedCoupon] = useState(discountCode);

  const applyDiscount = (code: string) => {
    const normalizedCoupon = code.trim();

    setAppliedCoupon(normalizedCoupon);
    onApplyDiscount?.(normalizedCoupon);
  };

  const handleCouponChange = (value: string) => {
    setCoupon(value);

    if (!value.trim()) {
      applyDiscount("");
    }
  };

  const handleClearCoupon = () => {
    setCoupon("");
    applyDiscount("");
  };

  const hasAppliedDiscount = Boolean(appliedCoupon);

  const gatewayUrl =
    `${gatewayHref}?amount=${encodeURIComponent(amount)}&title=${encodeURIComponent(orderTitle)}` +
    (orderCode ? `&order=${encodeURIComponent(orderCode)}` : "");

  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-x-hidden bg-[#fbf9ff] px-4 py-4 text-slate-950 sm:px-5 lg:px-8 lg:py-5"
    >
      <section className="mx-auto w-full max-w-5xl">
        <section
          aria-labelledby="checkout-payment-heading"
          className="grid items-center gap-4 md:grid-cols-[minmax(190px,0.75fr)_minmax(0,1.25fr)] md:[direction:ltr] lg:gap-6"
        >
          <div className="flex justify-center md:justify-start">
            <Image
              src={heroImageSrc}
              alt="تصویر کارت بانکی و کیف پول"
              width={420}
              height={300}
              sizes="(max-width: 640px) 68vw, (max-width: 1024px) 230px, 300px"
              className="h-auto w-full max-w-[200px] object-contain sm:max-w-[230px] lg:max-w-[290px]"
              priority
            />
          </div>

          <div dir="rtl" className="text-center md:text-right">
            <div className="flex items-center justify-center gap-2 md:justify-start">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
                <WalletCards className="size-6" aria-hidden="true" />
              </div>

              <h1
                id="checkout-payment-heading"
                className="text-2xl font-black leading-[1.35] text-slate-950 sm:text-3xl lg:text-4xl"
              >
                پرداخت سفارش
              </h1>
            </div>

            <p className="mx-auto mt-2 max-w-xl text-sm font-bold leading-6 text-slate-500 md:mx-0">
              مبلغ نهایی را بررسی کنید و برای انتخاب درگاه پرداخت ادامه دهید.
            </p>
          </div>
        </section>

        <div className="my-5 h-px w-full bg-violet-100" />

        <section aria-label="مبلغ قابل پرداخت" className="text-center">
          <p className="text-sm font-black text-slate-500">مبلغ قابل پرداخت</p>

          <div className="mt-2 flex items-end justify-center gap-2">
            <span className="text-4xl font-black leading-none text-violet-700 sm:text-5xl lg:text-6xl">
              {amount}
            </span>
          </div>
        </section>

        <section className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <section
            aria-labelledby="order-info-heading"
            className="rounded-2xl border border-violet-100 bg-white/80 p-3.5 shadow-sm md:col-span-2 xl:col-span-2"
          >
            <div className="mb-3 flex items-center gap-2 text-violet-700">
              <ShoppingBag className="size-5" aria-hidden="true" />
              <h2 id="order-info-heading" className="text-lg font-black">
                سفارش
              </h2>
            </div>

            <div className="grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
              <div className="min-w-0">
                <p className="break-words font-black text-slate-950">{orderTitle}</p>

                {(orderDescription || orderCode) ? (
                  <p className="mt-1 text-sm font-bold leading-6 text-slate-500">
                    {orderDescription}
                    {orderDescription && orderCode ? " • " : ""}
                    {orderCode ? <span dir="ltr">{orderCode}</span> : null}
                  </p>
                ) : null}
              </div>

              {subtotal ? (
                <p className="font-black text-violet-700">{subtotal}</p>
              ) : null}
            </div>
          </section>

          <section
            aria-labelledby="discount-code-heading"
            className="rounded-2xl border border-violet-100 bg-white/80 p-3.5 shadow-sm xl:col-span-1"
          >
            <div className="mb-3 flex items-center gap-2 text-violet-700">
              <Tag className="size-5" aria-hidden="true" />
              <h2 id="discount-code-heading" className="text-lg font-black">
                کد تخفیف
              </h2>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <label className="sr-only" htmlFor="discount-code">
                  کد تخفیف
                </label>

                <input
                  id="discount-code"
                  value={coupon}
                  onChange={(event) => handleCouponChange(event.target.value)}
                  className="h-11 w-full rounded-xl border border-violet-100 bg-white px-3 pl-10 text-right text-sm font-black text-violet-700 outline-none transition-all duration-300 placeholder:text-slate-400 focus:border-violet-400 focus:ring-4 focus:ring-violet-100"
                  placeholder="کد تخفیف"
                  dir="ltr"
                />

                {coupon ? (
                  <button
                    type="button"
                    onClick={handleClearCoupon}
                    className="absolute left-2 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg bg-rose-50 text-rose-500 transition-all duration-300 hover:-translate-y-[55%] hover:bg-rose-100 hover:text-rose-600 hover:shadow-md active:scale-95"
                    aria-label="حذف کد تخفیف"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => applyDiscount(coupon)}
                className="h-11 w-full cursor-pointer rounded-xl border border-violet-300 bg-white px-4 text-sm font-black text-violet-600 transition-all duration-300 hover:-translate-y-0.5 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98]"
              >
                اعمال کد
              </button>

              {hasAppliedDiscount ? (
                <div className="grid gap-2 sm:grid-cols-2">
                  <span className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-emerald-50 px-3 text-sm font-black text-emerald-600">
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    {discountLabel}
                  </span>

                  <span className="inline-flex h-10 items-center justify-center rounded-xl bg-white px-3 text-sm font-black text-emerald-600">
                    {discountAmount}
                  </span>
                </div>
              ) : null}
            </div>
          </section>

          <section
            aria-labelledby="payment-breakdown-heading"
            className="rounded-2xl border border-violet-100 bg-white/80 p-3.5 shadow-sm xl:col-span-1"
          >
            <div className="mb-3 flex items-center gap-2 text-violet-700">
              <ReceiptText className="size-5" aria-hidden="true" />
              <h2 id="payment-breakdown-heading" className="text-lg font-black">
                جزئیات مبلغ
              </h2>
            </div>

            <div className="divide-y divide-violet-100">
              {subtotal ? <AmountRow label="مبلغ سفارش" value={subtotal} /> : null}
              {hasAppliedDiscount ? (
                <AmountRow label="تخفیف" value={discountAmount} valueClassName="text-emerald-600" />
              ) : null}
              {tax ? <AmountRow label="مالیات" value={tax} /> : null}
              <AmountRow label="مبلغ قابل پرداخت" value={amount} valueClassName="text-violet-700" strong />
            </div>
          </section>

          <section className="rounded-2xl border border-violet-100 bg-white/80 p-3.5 shadow-sm md:col-span-2 xl:col-span-2 xl:self-start">
            <div className="mb-3 flex items-start gap-2 text-right">
              <ShieldCheck className="mt-1 size-5 shrink-0 text-emerald-500" aria-hidden="true" />
              <p className="text-sm font-bold leading-6 text-slate-500">
                درگاه فعال را در مرحله بعد انتخاب می‌کنی؛ وضعیت نهایی پرداخت پس از پاسخ همان درگاه ثبت می‌شود.
              </p>
            </div>

            <nav
              aria-label="اقدامات پرداخت"
              className="grid gap-2.5 sm:grid-cols-[0.75fr_1.25fr] sm:[direction:ltr]"
            >
              <Link
                href={cartHref}
                dir="rtl"
                className="group flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-violet-300 bg-white px-4 py-2.5 text-sm font-black text-violet-600 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-50 hover:shadow-lg hover:shadow-violet-100 focus:outline-none focus:ring-4 focus:ring-violet-100 active:scale-[0.98]"
              >
                <ChevronLeft className="size-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                بازگشت به سبد خرید
              </Link>

              <Link
                href={gatewayUrl}
                dir="rtl"
                className="group flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-black text-white shadow-lg shadow-violet-200 transition-all duration-300 hover:-translate-y-1 hover:bg-violet-800 hover:shadow-xl hover:shadow-violet-300 focus:outline-none focus:ring-4 focus:ring-violet-200 active:scale-[0.98]"
              >
                ادامه به انتخاب درگاه
              </Link>
            </nav>
          </section>
        </section>
      </section>
    </main>
  );
}

type AmountRowProps = {
  label: string;
  value: string;
  valueClassName?: string;
  strong?: boolean;
};

function AmountRow({
  label,
  value,
  valueClassName = "text-slate-950",
  strong = false
}: AmountRowProps) {
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-4 py-2">
      <p className={strong ? "font-black text-violet-700" : "text-sm font-bold text-slate-500"}>
        {label}
      </p>
      <p className={`font-black ${valueClassName}`}>{value}</p>
    </div>
  );
}
