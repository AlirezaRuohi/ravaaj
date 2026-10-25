import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://rawag.ir";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "تماس با ما | رواج",
  description:
    "برای راهنمایی، پیگیری درخواست، گزارش مشکل، همکاری یا معرفی محصول با تیم رواج در ارتباط باشید.",
  alternates: {
    canonical: "/contact",
  },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/contact",
    siteName: "رواج",
    title: "تماس با ما | رواج",
    description:
      "تیم رواج از طریق ایمیل، واتساپ و شبکه‌های اجتماعی پاسخ‌گوی شماست.",
    images: [
      {
        url: "/images/contact-og.webp",
        width: 1200,
        height: 630,
        alt: "تماس با تیم رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "تماس با ما | رواج",
    description:
      "برای دریافت راهنمایی، پیگیری درخواست یا همکاری با تیم رواج در ارتباط باشید.",
    images: ["/images/contact-og.webp"],
  },
  robots: {
    index: true,
    follow: true,
  },
};

const contactPageJsonLd = {
  "@context": "https://schema.org",
  "@type": "ContactPage",
  name: "تماس با رواج",
  url: `${siteUrl}/contact`,
  inLanguage: "fa-IR",
  description:
    "صفحه تماس با تیم رواج برای راهنمایی، پیگیری درخواست، گزارش مشکل و همکاری.",
  mainEntity: {
    "@type": "Organization",
    "@id": `${siteUrl}#organization`,
    name: "رواج",
    url: siteUrl,
    logo: {
      "@type": "ImageObject",
      url: `${siteUrl}/icons/ravaj.svg`,
      contentUrl: `${siteUrl}/icons/ravaj.svg`,
      caption: "رواج",
    },
    email: "support@ravaj.com",
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      availableLanguage: ["fa"],
    },
  },
};

export default function ContactLayout({ children }: { children: ReactNode }) {
  return (
    <div
      dir="rtl"
      lang="fa"
      className="min-h-screen bg-[#fbfaff] text-right text-slate-900 [direction:rtl]"
      style={{ direction: "rtl", textAlign: "right" }}
    >
      <RavajHeader />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(contactPageJsonLd),
        }}
      />
      {children}
      <RavajFooter showCta={false} />
    </div>
  );
}
