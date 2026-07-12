import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaymentSuccess from "@/components/payment/PaymentSuccess";
import { getPaymentReceipt } from "@/lib/data/payments";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir";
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

export default async function PaymentSuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const receipt = order ? await getPaymentReceipt(order) : null;

  // اگر پرداخت پیدا نشد یا ناموفق بود، کاربر را به مسیر درست هدایت کن
  if (!receipt) redirect("/products");
  if (receipt.status === "failed") redirect(`/payment/failed?order=${encodeURIComponent(receipt.orderCode)}`);

  const backLabel = receipt.entityLabel ? `مشاهده ${receipt.entityLabel}` : null;
  const depositNote = receipt.entityKind === "campaign" ? `آخرین واریزی شما به این همراهی: ${receipt.amount}` : null;

  return (
    <>
      <script
        id="payment-success-jsonld"
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <PaymentSuccess
        orderCode={receipt.orderCode}
        date={receipt.date}
        amount={receipt.amount}
        paymentMethod={receipt.method}
        status={receipt.statusLabel}
        payerName={receipt.payerName}
        mobile={receipt.payerPhone}
        itemTitle={receipt.title}
        entityLabel={receipt.entityLabel}
        entityName={receipt.entityName}
        depositNote={depositNote}
        backHref={receipt.backHref}
        backLabel={backLabel}
        dashboardHref="/me?view=payments"
        bannerImageSrc="/payment/payment-banner.webp"
        successCheckImageSrc="/payment/success-check.webp"
        securePaymentImageSrc="/payment/secure-payment.webp"
        productsHref="/products"
        supportHref="/contact"
      />
    </>
  );
}
