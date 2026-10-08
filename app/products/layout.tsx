import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import {
  PRODUCTS_FAQS,
  PRODUCTS_KEYWORDS,
  PRODUCTS_OG_IMAGE,
  PRODUCTS_PAGE_DESCRIPTION,
  PRODUCTS_PAGE_TITLE,
  PRODUCTS_PATH,
} from "./seo-data";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: PRODUCTS_PAGE_TITLE,
  description: PRODUCTS_PAGE_DESCRIPTION,
  keywords: [...PRODUCTS_KEYWORDS],
  alternates: { canonical: PRODUCTS_PATH },
  openGraph: {
    title: PRODUCTS_PAGE_TITLE,
    description: PRODUCTS_PAGE_DESCRIPTION,
    url: PRODUCTS_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [
      {
        url: PRODUCTS_OG_IMAGE,
        width: 1200,
        height: 630,
        alt: "کشف محصولات دیجیتال ایرانی و محصولات تازه در رواج",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: PRODUCTS_PAGE_TITLE,
    description: PRODUCTS_PAGE_DESCRIPTION,
    images: [PRODUCTS_OG_IMAGE],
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
  category: "products",
  creator: "رواج",
  publisher: "رواج",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#6D28D9",
  colorScheme: "light",
};

export default function ProductsLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <section
      dir="rtl"
      className="min-h-screen bg-[#FBFAFF] text-[#111827] antialiased"
    >
      <RavajHeader />
      <main className="relative isolate">{children}</main>
      <RavajFooter />
    </section>
  );
}
