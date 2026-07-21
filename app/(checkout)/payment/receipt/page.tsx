import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaymentReceipt from "@/components/payment/PaymentReceipt";
import { getPaymentReceipt } from "@/lib/data/payments";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

const pageTitle = "رسید شبیه‌سازی پرداخت | رواج";
const pageDescription =
  "رسید شبیه‌سازی پرداخت در رواج؛ این رسید سند بانکی یا سفارش واقعی نیست.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  robots: {
    index: false,
    follow: false,
    nocache: true
  },
  alternates: {
    canonical: "/payment/receipt"
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/payment/receipt/payment-receipt-hero.webp",
        width: 1254,
        height: 940,
        alt: "رسید پرداخت"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/payment/receipt/payment-receipt-hero.webp"]
  }
};

export default async function PaymentReceiptPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const data = order ? await getPaymentReceipt(order, { userId, isAdmin: Boolean(admin) }) : null;
  if (!data) redirect("/me?view=payments");

  const receipt = {
    orderCode: data.orderCode,
    dateTime: data.dateTime,
    amount: data.amount,
    paymentMethod: data.method,
    trackingCode: data.gatewayRef,
    paymentReference: data.gatewayRef,
    gateway: data.gatewayAmount ? "درگاه انتخاب‌شده رواج" : "بدون نیاز به درگاه بانکی",
    title: data.title,
    payerName: data.payerName ?? undefined,
    mobile: data.payerPhone ?? undefined,
    recipientName: data.recipientName ?? undefined,
    recipientPhone: data.recipientPhone ?? undefined,
    deliveryAddress: data.deliveryAddress ?? undefined,
    postalCode: data.postalCode ?? undefined,
    baseAmount: data.baseAmount ?? undefined,
    shippingCost: data.shippingCost ?? undefined,
    pickupInstructions: data.pickupInstructions ?? undefined,
    walletCashAmount: data.walletCashAmount ?? undefined,
    walletBonusAmount: data.walletBonusAmount ?? undefined,
    gatewayAmount: data.gatewayAmount ?? undefined,
    statusLabel: data.statusLabel,
    backHref: data.backHref ?? undefined,
    isDemo: data.mock,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: pageTitle,
    description: pageDescription,
    inLanguage: "fa-IR",
    isPartOf: {
      "@type": "WebSite",
      name: "رواج"
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PaymentReceipt {...receipt} ordersHref={data.entityKind === "wallet" ? "/me?view=wallet" : "/me?view=payments"} homeHref="/" supportHref="/contact" />
    </>
  );
}
