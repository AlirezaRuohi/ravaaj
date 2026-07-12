import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaymentReceipt from "@/components/payment/PaymentReceipt";
import { getPaymentReceipt } from "@/lib/data/payments";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

const pageTitle = "رسید پرداخت | پرداخت موفق";
const pageDescription =
  "مشاهده رسید پرداخت، اطلاعات تراکنش، کد سفارش، شماره پیگیری و وضعیت ارسال رسید.";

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
  const data = order ? await getPaymentReceipt(order) : null;
  if (!data) redirect("/me?view=payments");

  const receipt = {
    orderCode: data.orderCode,
    dateTime: data.dateTime,
    amount: data.amount,
    paymentMethod: data.method,
    trackingCode: data.gatewayRef,
    paymentReference: data.gatewayRef,
    gateway: "درگاه آزمایشی رواج",
    title: data.title,
    payerName: data.payerName ?? undefined,
    mobile: data.payerPhone ?? undefined,
    statusLabel: data.statusLabel,
    backHref: data.backHref ?? undefined,
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: pageTitle,
    description: pageDescription,
    inLanguage: "fa-IR",
    isPartOf: {
      "@type": "WebSite",
      name: "Payment"
    },
    mainEntity: {
      "@type": "Order",
      orderNumber: receipt.orderCode,
      orderStatus: "https://schema.org/OrderPaymentComplete",
      confirmationNumber: receipt.trackingCode
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <PaymentReceipt {...receipt} ordersHref="/me?view=payments" homeHref="/" supportHref="/contact" />
    </>
  );
}
