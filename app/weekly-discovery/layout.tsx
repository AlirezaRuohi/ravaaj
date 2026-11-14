import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata, Viewport } from "next";
import { getPublicSiteUrl } from "@/lib/site-url";

const siteUrl = getPublicSiteUrl();
const pagePath = "/weekly-discovery";
const title =
  "کشف هفتگی محصولات تازه | لانچ‌ها و ترندهای رشد — رواج";
const description =
  "محصولات تازه، لانچ‌ها، نیازها و همراهی‌های در حال رشد رواج را بر اساس بازدید و تعامل واقعی هفته کشف کنید و زودتر به محصولات جدید برسید.";
const ogImage = "/images/weekly-discovery-og.webp";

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
    "نیازهای محبوب هفته",
    "همراهی‌های محبوب هفته",
    "محبوب‌ترین محصولات رواج",
    "رقابت هفتگی رواج",
    "کارت هفتگی رواج",
    "کشف محصول‌های تازه",
    "لانچ محصول",
    "محصولات دیجیتال",
    "ترند محصولات",
    "رشد محصول",
    "نیازهای کاربران",
    "رواج پذیری محصول",
  ],
  authors: [{ name: "رواج", url: siteUrl }],
  creator: "رواج",
  publisher: "رواج",
  alternates: { canonical: pagePath },
  openGraph: {
    title,
    description,
    url: pagePath,
    siteName: "رواج",
    type: "website",
    locale: "fa_IR",
    images: [{
      url: ogImage,
      width: 1200,
      height: 630,
      alt: "جعبه کشف هفتگی رواج؛ منتخب محصولات، نیازها و همراهی‌های هفته",
    }],
  },
  twitter: { card: "summary_large_image", title, description, images: [ogImage] },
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
