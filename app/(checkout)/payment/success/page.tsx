import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaymentSuccess from "@/components/payment/PaymentSuccess";
import { getPaymentReceipt } from "@/lib/data/payments";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir";
const pageUrl = `${siteUrl}/payment/success`;

export const metadata: Metadata = {
  title: "شبیه‌سازی پرداخت | رواج",
  description: "نتیجه شبیه‌سازی پرداخت در محیط آزمایشی رواج؛ بدون جابه‌جایی بانکی و ثبت سفارش واقعی.",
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
    title: "شبیه‌سازی پرداخت | رواج",
    description: "نتیجه شبیه‌سازی پرداخت بدون جابه‌جایی بانکی.",
    url: "/payment/success",
    siteName: "رواج",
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
    title: "شبیه‌سازی پرداخت | رواج",
    description: "نتیجه شبیه‌سازی پرداخت بدون جابه‌جایی بانکی.",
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
      name: "شبیه‌سازی پرداخت",
      description: "صفحه نتیجه شبیه‌سازی پرداخت؛ بدون تراکنش بانکی.",
      inLanguage: "fa-IR",
      isPartOf: {
        "@type": "WebSite",
        "@id": `${siteUrl}#website`,
        url: siteUrl,
        name: "رواج"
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
          name: "شبیه‌سازی پرداخت",
          item: pageUrl
        }
      ]
    }
  ]
};

export default async function PaymentSuccessPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const receipt = order ? await getPaymentReceipt(order, { userId, isAdmin: Boolean(admin) }) : null;

  // اگر پرداخت پیدا نشد یا ناموفق بود، کاربر را به مسیر درست هدایت کن
  if (!receipt) redirect("/payment");
  if (receipt.status === "failed") redirect(`/payment/failed?order=${encodeURIComponent(receipt.orderCode)}`);

  const backLabel = receipt.entityKind === "wallet" ? "بازگشت به کیف پول" : receipt.entityLabel ? `مشاهده ${receipt.entityLabel}` : null;
  const depositNote = receipt.entityKind === "campaign"
    ? `آخرین واریزی شما به این همراهی: ${receipt.amount}`
    : receipt.entityKind === "wallet" ? `${receipt.amount} به موجودی نقدی کیف پول اضافه شد.` : null;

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
        recipientName={receipt.recipientName}
        recipientPhone={receipt.recipientPhone}
        deliveryAddress={receipt.deliveryAddress}
        postalCode={receipt.postalCode}
        baseAmount={receipt.baseAmount}
        shippingCost={receipt.shippingCost}
        pickupInstructions={receipt.pickupInstructions}
        itemTitle={receipt.title}
        entityLabel={receipt.entityLabel}
        entityName={receipt.entityName}
        depositNote={depositNote}
        backHref={receipt.backHref}
        backLabel={backLabel}
        dashboardHref={receipt.entityKind === "wallet" ? "/me?view=wallet" : "/me?view=payments"}
        bannerImageSrc="/payment/payment-banner.webp"
        successCheckImageSrc="/payment/success-check.webp"
        securePaymentImageSrc="/payment/secure-payment.webp"
        exploreHref="/hamrahi"
        supportHref="/contact"
        flowKind={receipt.entityKind === "wallet" ? "wallet_topup" : receipt.mock ? "demo" : "wallet"}
      />
    </>
  );
}
