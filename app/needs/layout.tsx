import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir";
const pagePath = "/needs";
const pageUrl = `${siteUrl}${pagePath}`;
const ogImage = "/images/og/needs.png";

const pageTitle = "نیازهای رواج | کاش یکی می‌ساخت";
const pageDescription =
  "در صفحه نیازهای رواج، درخواست‌ها و نیازهایی را ببین که کاربران دوست دارند توسط سازنده‌ها به محصول واقعی تبدیل شوند؛ نیازت را ثبت کن یا از ایده‌های قابل ساخت حمایت کن.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "رواج",
  title: {
    default: pageTitle,
    template: "%s | رواج",
  },
  description: pageDescription,
  keywords: [
    "رواج",
    "نیازهای رواج",
    "کاش یکی می‌ساخت",
    "ثبت نیاز",
    "درخواست محصول",
    "ایده محصول",
    "ایده‌های قابل ساخت",
    "محصول ایرانی",
    "سازنده ایرانی",
    "ساخت محصول",
    "نیاز کاربران",
    "حل مسئله",
    "پیشنهاد محصول",
    "ایده استارتاپی",
    "بازار نیازها",
  ],
  alternates: {
    canonical: pagePath,
  },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: pageUrl,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: "صفحه نیازهای رواج برای ثبت نیاز و تبدیل ایده‌ها به محصول",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: [ogImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-snippet": -1,
      "max-image-preview": "large",
      "max-video-preview": -1,
    },
  },
  creator: "رواج",
  publisher: "رواج",
  category: "product ideas",
  classification: "User needs and product ideas",
  referrer: "origin-when-cross-origin",
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#7c3aed",
  colorScheme: "light",
};

const organizationSchema = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": `${siteUrl}#organization`,
  name: "رواج",
  url: siteUrl,
  logo: `${siteUrl}/images/logo.png`,
};

const websiteSchema = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${siteUrl}#website`,
  name: "رواج",
  url: siteUrl,
  inLanguage: "fa-IR",
  publisher: {
    "@id": `${siteUrl}#organization`,
  },
};

const webPageSchema = {
  "@context": "https://schema.org",
  "@type": ["WebPage", "CollectionPage"],
  "@id": `${pageUrl}#webpage`,
  url: pageUrl,
  name: pageTitle,
  headline: "کاش یکی می‌ساخت",
  description: pageDescription,
  inLanguage: "fa-IR",
  isPartOf: {
    "@id": `${siteUrl}#website`,
  },
  publisher: {
    "@id": `${siteUrl}#organization`,
  },
  primaryImageOfPage: {
    "@type": "ImageObject",
    url: `${siteUrl}${ogImage}`,
    width: 1200,
    height: 630,
  },
  about: [
    "ثبت نیاز کاربران",
    "ایده‌های قابل ساخت",
    "درخواست محصول",
    "تبدیل نیاز به محصول",
    "همکاری کاربر و سازنده",
  ],
  potentialAction: [
    {
      "@type": "CreateAction",
      name: "ثبت نیاز جدید",
      target: `${pageUrl}#submit-need`,
    },
    {
      "@type": "ViewAction",
      name: "مشاهده نیازهای قابل ساخت",
      target: pageUrl,
    },
  ],
};

const itemListSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  "@id": `${pageUrl}#need-types`,
  name: "دسته‌های نیاز در رواج",
  description:
    "نمونه دسته‌هایی از نیازها و درخواست‌هایی که می‌توانند در رواج ثبت شوند و به محصول واقعی تبدیل شوند.",
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "نیازهای روزمره کاربران",
      description: "مسئله‌ها و درخواست‌هایی که کاربران دوست دارند برایشان یک راه‌حل یا محصول ساخته شود.",
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "ایده‌های قابل ساخت",
      description: "ایده‌هایی که سازنده‌ها می‌توانند بررسی کنند و از آن‌ها محصول یا سرویس بسازند.",
    },
    {
      "@type": "ListItem",
      position: 3,
      name: "درخواست‌های محصول ایرانی",
      description: "درخواست‌هایی برای ساخت ابزار، سرویس یا محصولی که برای بازار ایران کاربرد دارد.",
    },
  ],
};

const breadcrumbSchema = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  "@id": `${pageUrl}#breadcrumb`,
  itemListElement: [
    {
      "@type": "ListItem",
      position: 1,
      name: "رواج",
      item: siteUrl,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: "نیازها",
      item: pageUrl,
    },
  ],
};

const faqSchema = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "@id": `${pageUrl}#faq`,
  inLanguage: "fa-IR",
  mainEntity: [
    {
      "@type": "Question",
      name: "صفحه نیازهای رواج برای چیست؟",
      acceptedAnswer: {
        "@type": "Answer",
        text: "صفحه نیازهای رواج جایی است برای ثبت، مشاهده و بررسی نیازهایی که کاربران دوست دارند توسط سازنده‌ها به محصول واقعی تبدیل شوند.",
      },
    },
    {
      "@type": "Question",
      name: "چه نیازی را می‌توانم در رواج ثبت کنم؟",
      acceptedAnswer: {
        "@type": "Answer",
        text: "هر نیاز، مسئله یا درخواست محصولی که فکر می‌کنی می‌تواند برای کاربران دیگر هم مفید باشد، می‌تواند به‌عنوان ایده قابل ساخت ثبت شود.",
      },
    },
    {
      "@type": "Question",
      name: "سازنده‌ها از نیازهای ثبت‌شده چه استفاده‌ای می‌کنند؟",
      acceptedAnswer: {
        "@type": "Answer",
        text: "سازنده‌ها می‌توانند نیازهای کاربران را ببینند، تقاضا را بهتر بفهمند و بر اساس نیازهای واقعی، محصول یا سرویس قابل ارائه بسازند.",
      },
    },
  ],
};

const structuredData = [
  organizationSchema,
  websiteSchema,
  webPageSchema,
  itemListSchema,
  breadcrumbSchema,
  faqSchema,
];

type NeedsLayoutProps = {
  children: ReactNode;
};

export default function NeedsLayout({ children }: NeedsLayoutProps) {
  return (
    <section
      dir="rtl"
      className="relative min-h-screen bg-[#f9f7fe] text-[#151126]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(structuredData),
        }}
      />
      <RavajHeader />
      <div className="relative z-10 pt-10">{children}</div>
      <RavajFooter showCta={false} showNeedsCta />
    </section>
  );
}
