import type { Metadata } from "next";
import PaymentFailed from "@/components/payment/PaymentFailed";

const pageTitle = "پرداخت ناموفق | تلاش مجدد برای پرداخت";
const pageDescription =
  "پرداخت شما ناموفق بود. اطلاعات تراکنش را بررسی کنید، دوباره تلاش کنید یا روش پرداخت دیگری انتخاب کنید.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  robots: {
    index: false,
    follow: false,
    nocache: true
  },
  alternates: {
    canonical: "/payment/failed"
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/payment/failed/payment-failed-hero.webp",
        width: 1086,
        height: 1448,
        alt: "پرداخت ناموفق"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/payment/failed/payment-failed-hero.webp"]
  }
};

export default function PaymentFailedPage() {
  const payment = {
    orderCode: "#۱۲۳۴۵۶۸۷",
    dateTime: "۱۴۰۳/۰۳/۲۰ - ۱۲:۴۵",
    amount: "۳,۷۸۰ تومان",
    paymentMethod: "کارت بانکی",
    failureReason: "تراکنش انجام نشد. لطفاً دوباره تلاش کنید.",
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
      orderNumber: payment.orderCode,
      orderStatus: "https://schema.org/OrderPaymentDue"
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <PaymentFailed {...payment} />
    </>
  );
}
