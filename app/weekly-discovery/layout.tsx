import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";
import type { Metadata, Viewport } from "next";

/**
 * مسیر پیشنهادی:
 * app/weekly-discovery/layout.tsx
 *
 * اگر مسیر کامپوننت‌های هدر/فوتر در پروژه فرق دارد،
 * فقط دو import بالا را مطابق ساختار پروژه تغییر بده.
 */

const siteUrl = "https://rawag.ir";
const pagePath = "/weekly-discovery";
const title =
  "جعبه کشف هفتگی رواج | محبوب‌ترین محصول‌ها، ایده‌ها و کمپین‌های هفته";
const description =
  "در جعبه کشف هفتگی رواج، منتخب محصول‌ها، نیازها، ایده‌ها و کمپین‌هایی را ببین که این هفته بیشتر دیده شده‌اند و بیشترین واکنش کاربران را گرفته‌اند.";
const ogImage = "/images/weekly-discovery-og.png";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  applicationName: "رواج",
  category: "technology",
  keywords: [
    "رواج",
    "جعبه کشف هفتگی",
    "کشف‌های این هفته رواج",
    "باز کردن جعبه هفته",
    "محصولات محبوب هفته",
    "ایده‌های محبوب هفته",
    "کمپین‌های محبوب هفته",
    "محبوب‌ترین محصولات رواج",
    "رقابت هفتگی رواج",
    "کارت هفتگی رواج",
    "کشف محصول‌های تازه",
    "نیازهای کاربران",
    "رواج پذیری محصول",
  ],
  authors: [{ name: "رواج", url: siteUrl }],
  creator: "رواج",
  publisher: "رواج",
  alternates: {
    canonical: pagePath,
  },
  openGraph: {
    title,
    description,
    url: pagePath,
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: "جعبه کشف هفتگی رواج؛ منتخب محصول‌ها، نیازها، ایده‌ها و کمپین‌های هفته",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [ogImage],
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
  other: {
    "application-name": "رواج",
    "apple-mobile-web-app-title": "رواج",
  },
};

export const viewport: Viewport = {
  themeColor: "#7c3aed",
  colorScheme: "light",
};

export default function WeeklyDiscoveryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <RavajHeader />
      {children}
      <RavajFooter showCta={false} />
    </>
  );
}
