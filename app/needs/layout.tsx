import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const PAGE_PATH = "/needs";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const OG_IMAGE = "/images/og/needs.png";
const pageTitle = "کاش یکی می‌ساخت | نیاز واقعی بازار و ایده برای ساخت محصول — رواج";
const pageDescription =
  "نیازهای واقعی کاربران را ببینید، ایده برای ساخت محصول پیدا کنید، درخواست ساخت محصول ثبت کنید و قبل از MVP، مسئله و تقاضای واقعی بازار را اعتبارسنجی کنید.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: pageTitle,
  description: pageDescription,
  keywords: ["رواج", "کاش یکی می‌ساخت", "نیاز واقعی بازار", "ایده برای ساخت محصول", "چه محصولی بسازیم", "ثبت نیاز", "درخواست ساخت محصول", "اعتبارسنجی ایده", "کشف مسئله", "MVP", "نیاز کاربران", "حل مسئله"],
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: PAGE_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [{ url: OG_IMAGE, width: 1200, height: 630, alt: "ثبت و بررسی نیازها در رواج" }],
  },
  twitter: { card: "summary_large_image", title: pageTitle, description: pageDescription, images: [OG_IMAGE] },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-snippet": -1, "max-image-preview": "large", "max-video-preview": -1 },
  },
  creator: "رواج",
  publisher: "رواج",
  category: "user needs",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#7c3aed",
  colorScheme: "light",
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": ["WebPage", "CollectionPage"],
      "@id": `${PAGE_URL}#webpage`,
      url: PAGE_URL,
      name: pageTitle,
      description: pageDescription,
      inLanguage: "fa-IR",
      isPartOf: { "@id": `${SITE_URL}#website` },
      about: { "@id": `${SITE_URL}#organization` },
      keywords: ["کاش یکی می‌ساخت", "نیاز واقعی بازار", "ایده برای ساخت محصول", "چه محصولی بسازیم", "درخواست ساخت محصول", "اعتبارسنجی ایده", "کشف مسئله", "MVP"],
    },
    {
      "@type": "BreadcrumbList",
      "@id": `${PAGE_URL}#breadcrumb`,
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "نیازها", item: PAGE_URL },
      ],
    },
  ],
};

export default function NeedsLayout({ children }: { children: ReactNode }) {
  return (
    <section dir="rtl" className="relative min-h-screen bg-[#f9f7fe] text-[#151126]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <RavajHeader />
      <main className="relative z-10 pt-10">{children}</main>
      <RavajFooter showCta={false} showNeedsCta />
    </section>
  );
}
