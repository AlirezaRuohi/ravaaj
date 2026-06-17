import type { Metadata } from "next";
import PaymentSuccess from "@/components/payment/PaymentSuccess";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://example.com";
const pageUrl = `${siteUrl}/payment/success`;

export const metadata: Metadata = {
  title: "پرداخت موفق | ثبت سفارش",
  description:
    "پرداخت شما با موفقیت انجام شد. در این صفحه وضعیت سفارش، جزئیات پرداخت و لینک‌های مشاهده سفارش، دانلود فاکتور و پشتیبانی نمایش داده می‌شود.",
  alternates: {
    canonical: "/payment/success"
  },
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true
    }
  },
  openGraph: {
    title: "پرداخت موفق | ثبت سفارش",
    description: "پرداخت شما با موفقیت انجام شد و سفارش ثبت گردید.",
    url: "/payment/success",
    siteName: "فروشگاه",
    locale: "fa_IR",
    type: "website",
    images: [
      {
        url: "/payment/payment-success-og.webp",
        width: 1200,
        height: 630,
        alt: "پرداخت موفق"
      }
    ]
  },
  twitter: {
    card: "summary_large_image",
    title: "پرداخت موفق | ثبت سفارش",
    description: "پرداخت شما با موفقیت انجام شد و سفارش ثبت گردید.",
    images: ["/payment/payment-success-og.webp"]
  }
};

const demoPayment = {
  orderCode: "RVJ-48291",
  date: "۱۴۰۵/۰۳/۲۵",
  amount: "۳,۷۸۰,۰۰۰ تومان",
  paymentMethod: "کارت بانکی",
  status: "موفق",
  email: "example@gmail.com",
  mobile: "۰۹۱۲۳۴۵۶۷۸۹"
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: "پرداخت موفق",
      description: "صفحه تایید پرداخت موفق و ثبت سفارش.",
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        url: siteUrl,
        name: "فروشگاه"
      }
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${pageUrl}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "خانه",
          item: siteUrl
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "پرداخت موفق",
          item: pageUrl
        }
      ]
    }
  ]
};

export default function PaymentSuccessPage() {
  return (
    <>
      <script
        id="payment-success-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <PaymentSuccess
        {...demoPayment}
        bannerImageSrc="/payment/payment-banner.webp"
        successCheckImageSrc="/payment/success-check.webp"
        securePaymentImageSrc="/payment/secure-payment.webp"
        productsHref="/products"
        orderHref={`/orders/${demoPayment.orderCode}`}
        invoiceHref={`/invoice/${demoPayment.orderCode}`}
        supportHref="/support"
      />
    </>
  );
}
