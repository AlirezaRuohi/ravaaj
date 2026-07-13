import type { Metadata } from "next";
import AuthFlowClient from "@/components/auth/AuthFlowClient";
import { serializeJsonLd } from "@/lib/seo/json-ld";

// جریان واحد ورود/ثبت‌نام رواج مبتنی بر OTP (بدون رمز عبور) — منبع حقیقت در همین مسیر /auth.

export const metadata: Metadata = {
  metadataBase: new URL("https://rawag.ir"),
  title: "ورود و ثبت‌نام رواج",
  description:
    "ورود و ثبت‌نام در رواج؛ با شماره موبایل یا ایمیل وارد شوید، کد تایید را ثبت کنید، حساب کاربری را تکمیل کنید و از امکانات رواج استفاده کنید.",
  keywords: [
    "ورود رواج",
    "ثبت نام رواج",
    "ورود با موبایل",
    "ورود با ایمیل",
    "ثبت نام در رواج",
    "حساب کاربری رواج",
    "Rawag login",
  ],
  alternates: {
    canonical: "/auth",
  },
  openGraph: {
    title: "ورود و ثبت‌نام رواج",
    description:
      "به رواج وارد شوید، محصولات را ذخیره کنید، نیازهایتان را ثبت کنید و همراهی‌های موردنظرتان را دنبال کنید.",
    url: "/auth",
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/images/auth/og-auth.jpg",
        width: 1200,
        height: 630,
        alt: "ورود و ثبت‌نام رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "ورود و ثبت‌نام رواج",
    description: "ورود امن و سریع به رواج با موبایل یا ایمیل و تکمیل حساب کاربری.",
    images: ["/images/auth/og-auth.jpg"],
  },
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
};

const jsonLd = [
  {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "ورود و ثبت‌نام رواج",
    description:
      "صفحه ورود و ثبت‌نام رواج برای ورود با شماره موبایل یا ایمیل و تکمیل حساب کاربری.",
    url: "https://rawag.ir/auth",
    inLanguage: "fa-IR",
    isPartOf: {
      "@type": "WebSite",
      name: "رواج",
      url: "https://rawag.ir",
    },
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "خانه",
        item: "https://rawag.ir",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "ورود و ثبت‌نام",
        item: "https://rawag.ir/auth",
      },
    ],
  },
];

export default function AuthPage() {
  const emailEnabled = Boolean(
    process.env.RESEND_API_KEY?.trim() && process.env.EMAIL_OTP_FROM?.trim(),
  );

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />
      <AuthFlowClient emailEnabled={emailEnabled} />
    </>
  );
}
