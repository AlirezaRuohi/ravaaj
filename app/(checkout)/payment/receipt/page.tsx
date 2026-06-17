import type { Metadata } from "next";
import PaymentReceipt from "@/components/payment/PaymentReceipt";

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

export default function PaymentReceiptPage() {
  const receipt = {
    orderCode: "#۱۲۳۴۵۶۷۸۹",
    dateTime: "۱۴۰۳/۰۳/۲۰ - ۱۲:۴۵",
    amount: "۳,۷۸۰,۰۰۰ تومان",
    paymentMethod: "کارت بانکی",
    trackingCode: "۸۷۶۵۴۳۲۱۰۹۸۷",
    paymentReference: "۵۴۳۲۱۰۹۸۷۶۵",
    gateway: "پرداخت امن زرین پال",
    email: "example@gmail.com",
    mobile: "۰۹۱۲۳۴۵۶۷۸۹"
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
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PaymentReceipt {...receipt} />
    </>
  );
}
