import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "راهنمای رواج",
    template: "%s | رواج",
  },
  description:
    "راهنمای کامل و مرحله‌به‌مرحله رواج برای ثبت‌نام، ثبت نیاز، ثبت محصول، ساخت همراهی، گفت‌وگو، همراهی با محصولات، پرداخت‌ها و مدیریت فعالیت‌ها.",
  keywords: [
    "راهنمای رواج",
    "آموزش رواج",
    "ثبت نام در رواج",
    "ثبت محصول",
    "ثبت همراهی",
    "مدیریت همراهی",
    "پرداخت در رواج",
    "راهنمای کاربران رواج",
  ],
  applicationName: "رواج",
  creator: "رواج",
  publisher: "رواج",
  authors: [{ name: "رواج" }],
  category: "راهنما و آموزش",
  alternates: {
    canonical: "/guide",
  },
  openGraph: {
    title: "راهنمای رواج",
    description:
      "هر چیزی که برای شروع در رواج نیاز داری، اینجا قدم‌به‌قدم یاد بگیر.",
    url: "/guide",
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/images/guide/og-guide.jpg",
        width: 1200,
        height: 630,
        alt: "راهنمای رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "راهنمای رواج",
    description:
      "راهنمای کامل و مرحله‌به‌مرحله رواج برای شروع، ثبت محصول، ثبت همراهی و مدیریت فعالیت‌ها.",
    images: ["/images/guide/og-guide.jpg"],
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#6d28d9",
};

export default function GuideLayout({ children }: { children: ReactNode }) {
  return <>
  <RavajHeader />
  {children}
  <RavajFooter showCta={false} />
  </>;
}
