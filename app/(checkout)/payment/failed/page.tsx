import type { Metadata } from "next";
import { redirect } from "next/navigation";
import PaymentFailed from "@/components/payment/PaymentFailed";
import { getPaymentReceipt } from "@/lib/data/payments";
import { getSessionUserId } from "@/lib/auth/session";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

const pageTitle = "شبیه‌سازی ناموفق پرداخت | رواج";
const pageDescription =
  "شبیه‌سازی پرداخت تکمیل نشد؛ هیچ تراکنش بانکی یا سفارش واقعی ایجاد نشده است.";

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

export default async function PaymentFailedPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  const { order } = await searchParams;
  const [userId, admin] = await Promise.all([getSessionUserId(), getAdminSession()]);
  const receipt = order ? await getPaymentReceipt(order, { userId, isAdmin: Boolean(admin) }) : null;
  if (!receipt) redirect("/products");
  if (receipt.status === "success") redirect(`/payment/success?order=${encodeURIComponent(receipt.orderCode)}`);

  // تلاش مجدد → بازگشت به همان موجودیت تا کاربر دوباره پرداخت را شروع کند
  const retryHref = receipt.backHref ?? "/products";

  const payment = {
    orderCode: receipt.orderCode,
    dateTime: receipt.date,
    amount: receipt.amount,
    paymentMethod: receipt.method,
    failureReason: "پرداخت آزمایشی لغو شد یا ناموفق بود. می‌توانی دوباره تلاش کنی.",
    mobile: receipt.payerPhone ?? undefined,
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
      <PaymentFailed {...payment} retryHref={retryHref} changeMethodHref={retryHref} supportHref="/contact" />
    </>
  );
}
