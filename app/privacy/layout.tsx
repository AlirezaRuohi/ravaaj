import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();
const title = "حریم خصوصی رواج | سیاست حفظ حریم خصوصی";
const description =
  "صفحه حریم خصوصی رواج؛ توضیح شفاف درباره داده‌های جمع‌آوری‌شده، شیوه استفاده، اشتراک‌گذاری، امنیت، کوکی‌ها و حقوق کاربران.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "رواج",
  keywords: [
    "حریم خصوصی رواج",
    "سیاست حفظ حریم خصوصی",
    "امنیت اطلاعات",
    "کوکی‌ها",
    "حقوق کاربران",
    "داده‌های کاربران",
  ],
  alternates: {
    canonical: "/privacy",
  },
  openGraph: {
    title,
    description,
    url: "/privacy",
    siteName: "رواج",
    locale: "fa_IR",
    type: "article",
    images: [
      {
        url: "/images/privacy/privacy-hero.webp",
        width: 1200,
        height: 630,
        alt: "حریم خصوصی رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/images/privacy/privacy-hero.webp"],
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
};

export default function PrivacyLayout({ children }: { children: ReactNode }) {
  return (
    <section lang="fa" dir="rtl" className="min-h-screen bg-[#fbfaff] text-right text-slate-950 antialiased">
      <RavajHeader />
      {children}
      <RavajFooter showCta={false} />
    </section>
  );
}
