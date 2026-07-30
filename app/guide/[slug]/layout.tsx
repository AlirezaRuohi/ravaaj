import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  metadataBase: new URL("https://rawag.ir"),
  title: {
    default: "آموزش‌های رواج",
    template: "%s | رواج",
  },
  description:
    "آموزش‌های مرحله‌به‌مرحله رواج برای ثبت‌نام، ثبت محصول، ثبت نیاز، ساخت همراهی، گفت‌وگو، پرداخت‌ها و مدیریت فعالیت‌ها.",
  applicationName: "رواج",
  creator: "رواج",
  publisher: "رواج",
  authors: [{ name: "رواج" }],
  category: "راهنما و آموزش",
  alternates: {
    canonical: "/guide",
  },
  openGraph: {
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    site: "@rawag",
    creator: "@rawag",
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

export default function GuideTrainingLayout({ children }: { children: ReactNode }) {
   return <>
  <RavajHeader />
  {children}
  <RavajFooter showCta={false} />
  </>;
}