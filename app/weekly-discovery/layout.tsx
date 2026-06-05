import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";
import type { Metadata } from "next";

/**
 * مسیر پیشنهادی:
 * app/weekly-discovery/layout.tsx
 *
 * اگر مسیر کامپوننت‌های هدر/فوتر در پروژه فرق دارد،
 * فقط دو import بالا را مطابق ساختار پروژه تغییر بده.
 */

const title = "رواج | جعبه کشف هفتگی";
const description =
  "جعبه کشف هفتگی رواج؛ رقابت محبوب‌ترین محصول‌ها، ایده‌ها و کمپین‌های هفته بر اساس لایک و تعامل کاربران.";

export const metadata: Metadata = {
  title,
  description,
  applicationName: "رواج",
  keywords: [
    "رواج",
    "جعبه کشف هفتگی",
    "کشف هفتگی رواج",
    "رقابت هفتگی",
    "محصولات محبوب",
    "ایده‌های محبوب",
    "کمپین‌های محبوب",
    "کارت هفتگی رواج",
  ],
  authors: [{ name: "رواج" }],
  creator: "رواج",
  publisher: "رواج",
  metadataBase: new URL("https://rawag.ir"),
  alternates: {
    canonical: "/weekly-discovery",
  },
  openGraph: {
    title,
    description,
    url: "/weekly-discovery",
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [
      {
        url: "/images/weekly-discovery-og.png",
        width: 1200,
        height: 630,
        alt: "رواج | جعبه کشف هفتگی",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/images/weekly-discovery-og.png"],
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

export default function WeeklyDiscoveryLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <RavajHeader />
      {children}
      <RavajFooter />
    </>
  );
}
