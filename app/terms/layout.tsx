import type { Metadata } from "next";
import type { ReactNode } from "react";

import { termsSections } from "./terms-data";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";
import { serializeJsonLd } from "@/lib/seo/json-ld";

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "https://rawag.ir";

const PAGE_PATH = "/terms";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const HERO_IMAGE_URL = `${SITE_URL}/images/terms-hero.webp`;

const SEO_TITLE = "قوانین و شرایط استفاده از رواج";
const SEO_DESCRIPTION =
  "متن کامل قوانین و شرایط استفاده از رواج؛ شامل حساب کاربری، ثبت و انتشار محصول، همراهی و کمپین‌ها، پرداخت و کارمزد، بازگشت وجه، حریم خصوصی، شکایت‌ها و مسئولیت کاربران و سازندگان.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    absolute: SEO_TITLE,
  },

  description: SEO_DESCRIPTION,
  applicationName: "رواج",
  creator: "رواج",
  publisher: "رواج",
  authors: [
    {
      name: "رواج",
      url: SITE_URL,
    },
  ],

  keywords: [
    "قوانین رواج",
    "شرایط استفاده از رواج",
    "قوانین ثبت محصول",
    "قوانین سازندگان",
    "قوانین کاربران",
    "قوانین کمپین",
    "پرداخت و بازگشت وجه",
    "حریم خصوصی رواج",
    "شرایط همراهی با محصول",
    "قوانین پلتفرم رواج",
  ],

  alternates: {
    canonical: PAGE_PATH,
    languages: {
      "fa-IR": PAGE_PATH,
    },
  },

  openGraph: {
    type: "website",
    url: PAGE_URL,
    siteName: "رواج",
    locale: "fa_IR",
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    images: [
      {
        url: HERO_IMAGE_URL,
        alt: "قوانین و شرایط استفاده از رواج",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: SEO_TITLE,
    description: SEO_DESCRIPTION,
    images: [HERO_IMAGE_URL],
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },

  category: "legal",
  referrer: "origin-when-cross-origin",

  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: "رواج",
      url: SITE_URL,
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      url: SITE_URL,
      name: "رواج",
      inLanguage: "fa-IR",
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "خانه",
          item: SITE_URL,
        },
        {
          "@type": "ListItem",
          position: 2,
          name: SEO_TITLE,
          item: PAGE_URL,
        },
      ],
    },
    {
      "@type": "WebPage",
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: SEO_TITLE,
      headline: SEO_TITLE,
      description: SEO_DESCRIPTION,
      inLanguage: "fa-IR",
      dateModified: "2026-06-11",
      isPartOf: {
        "@id": `${SITE_URL}/#website`,
      },
      publisher: {
        "@id": `${SITE_URL}/#organization`,
      },
      breadcrumb: {
        "@id": `${PAGE_URL}#breadcrumb`,
      },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: HERO_IMAGE_URL,
        contentUrl: HERO_IMAGE_URL,
        caption: "قوانین و شرایط استفاده | رواج",
      },
      hasPart: termsSections.map((section, index) => ({
        "@type": "WebPageElement",
        "@id": `${PAGE_URL}#section-${index + 1}`,
        name: `${section.number}. ${section.title}`,
        isPartOf: {
          "@id": `${PAGE_URL}#webpage`,
        },
      })),
    },
  ],
};

type TermsLayoutProps = Readonly<{
  children: ReactNode;
}>;

export default function TermsLayout({ children }: TermsLayoutProps) {
  return (
    <>
      <RavajHeader />

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(jsonLd),
        }}
      />
      {children}
      <RavajFooter showCta={false} />
    </>
  );
}
