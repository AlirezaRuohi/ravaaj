import type { Metadata } from "next";
import CheckoutPayment from "@/components/payment/CheckoutPayment";

const pageTitle = "پرداخت سفارش | انتقال به درگاه";
const pageDescription =
  "بررسی مبلغ قابل پرداخت، مشاهده سفارش، اعمال کد تخفیف، مشاهده مالیات و انتقال امن به درگاه پرداخت.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  robots: {
    index: false,
    follow: false,
    nocache: true
  },
  alternates: {
    canonical: "/payment"
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/payment/checkout/payment-checkout-hero.webp",
        width: 1536,
        height: 1024,
        alt: "پرداخت سفارش"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/payment/checkout/payment-checkout-hero.webp"]
  }
};

export default function PaymentPage() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CheckoutPage",
    name: pageTitle,
    description: pageDescription,
    inLanguage: "fa-IR",
    isPartOf: {
      "@type": "WebSite",
      name: "Payment"
    }
  };

  return (
    <>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CheckoutPayment
        amount="۵۲۰,۰۰۰ تومان"
        orderTitle="اشتراک ویژه ۳۰ روزه"
        orderDescription="دسترسی کامل به امکانات ویژه"
        orderCode="ORDER-48291"
        subtotal="۶۲۰,۰۰۰ تومان"
        discountCode="EALIREZA20"
        discountLabel="۲۰٪ تخفیف"
        discountAmount="-۱۰۰,۰۰۰ تومان"
        tax="۰ تومان"
      />
    </>
  );
}
