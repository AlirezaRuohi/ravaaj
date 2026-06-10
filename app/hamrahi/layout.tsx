import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://ravaj.ir";
const pagePath = "/hamrahi";
const pageUrl = `${siteUrl}${pagePath}`;
const ogImage = "/images/hamrahi/hero-banner.webp";

const pageTitle =
  "همراهی رواج | حمایت از ایده‌ها و محصولات در حال ساخت";
const pageDescription =
  "در صفحه همراهی رواج، دعوت‌های فعال برای حمایت از ایده‌ها و محصولات در حال ساخت را ببین، مرحله ساخت، هدف مالی، هدیه همراهی و وضعیت سازنده را بررسی کن.";

const invitations = [
  {
    slug: "instagram-order-manager",
    name: "پنل پاسخگویی فروشگاه",
    description:
      "پنل هوشمند مدیریت پیام‌ها، سفارش‌ها و وضعیت ارسال برای فروشگاه‌های اینستاگرامی.",
    category: "فروشگاه",
    stage: "دموی آماده",
    gift: "یک ماه رایگان",
  },
  {
    slug: "kids-education-kit",
    name: "کیت آموزشی کودک",
    description:
      "بسته‌ای برای تمرین خلاقیت، تمرکز و مهارت‌های پایه کودکان با بازی‌های مرحله‌ای.",
    category: "آموزش",
    stage: "نمونه اولیه",
    gift: "یک ماه رایگان",
  },
  {
    slug: "travel-cost-splitter",
    name: "اپ تقسیم سفر گروهی",
    description:
      "اپلیکیشنی برای ثبت خرج‌ها، تقسیم هزینه‌ها و تسویه شفاف در سفرهای گروهی.",
    category: "حمل‌ونقل",
    stage: "بتا",
    gift: "اعتبار خرید",
  },
  {
    slug: "city-services-search",
    name: "جست‌وجوی هوشمند خدمات شهری",
    description:
      "جست‌وجو، مقایسه امتیاز و رزرو خدمات شهری برای تعمیر، نظافت و کارهای روزمره.",
    category: "خدمات شهری",
    stage: "نمونه اولیه",
    gift: "تخفیف ویژه",
  },
  {
    slug: "web-plugin-builder",
    name: "پلتفرم ساخت افزونه وب",
    description:
      "ابزاری برای ساخت، تست و انتشار افزونه‌های کوچک وب با قالب‌های آماده و بدون پیچیدگی.",
    category: "ابزار وب",
    stage: "دموی آماده",
    gift: "دسترسی زودتر",
  },
  {
    slug: "price-compare-store",
    name: "سرویس مقایسه قیمت",
    description:
      "مقایسه قیمت کالاهای پرمصرف در فروشگاه‌های آنلاین و محلی با هشدار تغییر قیمت.",
    category: "مالی",
    stage: "بتا",
    gift: "تخفیف ویژه",
  },
  {
    slug: "appointment-manager",
    name: "اپ مدیریت نوبت",
    description:
      "مدیریت نوبت، پیامک یادآوری و تقویم کاری برای سالن‌ها، کلینیک‌ها و آموزشگاه‌ها.",
    category: "خدمات شهری",
    stage: "آماده عرضه",
    gift: "یک ماه رایگان",
  },
  {
    slug: "smart-plant-box",
    name: "جعبه گیاه هوشمند",
    description:
      "گجتی برای پایش نور، رطوبت و زمان آبیاری گیاهان آپارتمانی با هشدار موبایل.",
    category: "خانه و زندگی",
    stage: "نمونه اولیه",
    gift: "دسترسی زودتر",
  },
] as const;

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
    "همراهی رواج",
    "دعوت‌های همراهی",
    "حمایت از ایده",
    "حمایت از محصول",
    "محصول در حال ساخت",
    "پیش‌فروش محصول",
    "حمایت جمعی",
    "توسعه محصول",
    "ایده‌های نوپا",
    "استارتاپ ایرانی",
    "محصول ایرانی",
    "هدیه همراهی",
    "دسترسی زودتر",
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
        alt: "صفحه همراهی رواج برای حمایت از ایده‌ها و محصولات در حال ساخت",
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
  category: "crowdfunding",
  classification: "Idea support and product discovery",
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
  headline: "دعوت‌های همراهی رواج",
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
    "حمایت از ایده‌ها",
    "دعوت‌های همراهی",
    "محصول‌های در حال ساخت",
    "هدیه همراهی",
    "دسترسی زودتر",
  ],
};

const itemListSchema = {
  "@context": "https://schema.org",
  "@type": "ItemList",
  "@id": `${pageUrl}#item-list`,
  name: "لیست دعوت‌های همراهی رواج",
  description: "دعوت‌های فعال همراهی برای حمایت از ایده‌ها و محصولات رواج.",
  numberOfItems: invitations.length,
  itemListOrder: "https://schema.org/ItemListOrderAscending",
  itemListElement: invitations.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    url: `${pageUrl}/${item.slug}`,
    name: item.name,
    description: item.description,
  })),
};

const offerCatalogSchema = {
  "@context": "https://schema.org",
  "@type": "OfferCatalog",
  "@id": `${pageUrl}#offer-catalog`,
  name: "هدیه‌ها و دعوت‌های همراهی رواج",
  url: pageUrl,
  itemListElement: invitations.map((item) => ({
    "@type": "Offer",
    url: `${pageUrl}/${item.slug}`,
    name: item.name,
    description: item.description,
    category: item.category,
    itemOffered: {
      "@type": "CreativeWork",
      name: item.name,
      description: item.description,
      additionalProperty: [
        {
          "@type": "PropertyValue",
          name: "مرحله ساخت",
          value: item.stage,
        },
        {
          "@type": "PropertyValue",
          name: "هدیه همراهی",
          value: item.gift,
        },
      ],
    },
  })),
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
      name: "همراهی",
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
      name: "همراهی در رواج چیست؟",
      acceptedAnswer: {
        "@type": "Answer",
        text: "همراهی یعنی دیدن یک ایده یا محصول در حال ساخت، بررسی شرایط آن و حمایت از سازنده در برابر دریافت هدیه مشخص یا دسترسی زودتر.",
      },
    },
    {
      "@type": "Question",
      name: "آیا همراهی در رواج سرمایه‌گذاری است؟",
      acceptedAnswer: {
        "@type": "Answer",
        text: "خیر. همراهی در رواج سرمایه‌گذاری نیست و کاربر در برابر همراهی، هدیه یا شرایط مشخص‌شده توسط سازنده را دریافت می‌کند.",
      },
    },
    {
      "@type": "Question",
      name: "در دعوت‌های همراهی چه اطلاعاتی نمایش داده می‌شود؟",
      acceptedAnswer: {
        "@type": "Answer",
        text: "در هر دعوت، توضیح ایده، مرحله ساخت، هدف مالی، تعداد همراه‌ها، زمان باقی‌مانده، هدیه همراهی و وضعیت سازنده نمایش داده می‌شود.",
      },
    },
  ],
};

const structuredData = [
  organizationSchema,
  websiteSchema,
  webPageSchema,
  itemListSchema,
  offerCatalogSchema,
  breadcrumbSchema,
  faqSchema,
];

type LayoutProps = {
  children: ReactNode;
};

export default function Layout({ children }: LayoutProps) {
  return (
    <section
      dir="rtl"
      className="relative min-h-screen bg-[#f9f7fe] text-[#151126]"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <RavajHeader />
      <main className="relative z-10">{children}</main>
      <RavajFooter showCta={false} showIdeaCta/>
    </section>
  );
}
