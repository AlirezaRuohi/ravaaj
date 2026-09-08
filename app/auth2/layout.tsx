import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  metadataBase: new URL("https://rawag.ir"),
  title: {
    default: "ورود و ثبت‌نام رواج",
    template: "%s | رواج",
  },
  description:
    "ورود و ثبت‌نام در رواج با شماره موبایل یا ایمیل؛ ورود امن، تایید کد، تکمیل حساب کاربری و شروع استفاده از امکانات رواج.",
  applicationName: "رواج",
  creator: "رواج",
  publisher: "رواج",
  authors: [{ name: "رواج" }],
  category: "ورود و حساب کاربری",
  alternates: {
    canonical: "/auth2",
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#6d28d9",
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <>{children}</>;
}
