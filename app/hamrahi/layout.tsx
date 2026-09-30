import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const dynamic = "force-dynamic";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");
const PAGE_PATH = "/hamrahi";
const PAGE_URL = `${SITE_URL}${PAGE_PATH}`;
const pageTitle = "همراهی و کرادفاندینگ محصول | کاربران اولیه، پیش‌خرید و تست MVP — رواج";
const pageDescription =
  "برای محصول و MVP کاربر اولیه و تستر پیدا کنید، بازخورد بگیرید و با پیش‌خرید، پیش‌دسترسی یا حمایت جمعی برای ساخت و عرضه محصول همراه جذب کنید.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: pageTitle,
  description: pageDescription,
  keywords: ["رواج", "همراهی با سازنده‌ها", "کرادفاندینگ محصول", "کرادفاندینگ استارتاپ", "crowdfunding", "تامین مالی جمعی محصول", "حمایت مالی جمعی", "حمایت جمعی از محصول", "حمایت از ساخت محصول", "پیش خرید محصول", "پیش فروش محصول", "پیش دسترسی محصول", "حمایت با هدیه", "کمپین حمایت مالی", "کاربران اولیه", "جذب کاربران اولیه", "تستر محصول", "تست MVP", "تست محصول", "بازخورد محصول", "بازخورد واقعی", "همراه برای ساخت محصول", "پیش لانچ", "رشد محصول", "همراهی با محصول"],
  alternates: { canonical: PAGE_PATH },
  openGraph: {
    title: pageTitle,
    description: pageDescription,
    url: PAGE_PATH,
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    images: [{ url: "/images/hamrahi/hero-banner.webp", width: 1200, height: 630, alt: "همراهی با محصولات در رواج" }],
  },
  twitter: {
    card: "summary_large_image",
    title: pageTitle,
    description: pageDescription,
    images: ["/images/hamrahi/hero-banner.webp"],
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#7c3aed",
  colorScheme: "light",
};

export default async function Layout({ children }: { children: ReactNode }) {
  const hamrahiItems = await dbListHamrahiPage({ page: 1, limit: 24, sort: "newest" }).catch(() => ({ items: [], total: 0 }));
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
        mainEntity: { "@id": `${PAGE_URL}#item-list` },
        keywords: ["همراهی با سازنده‌ها", "کرادفاندینگ محصول", "کرادفاندینگ استارتاپ", "crowdfunding", "تامین مالی جمعی محصول", "حمایت مالی جمعی", "حمایت جمعی از محصول", "حمایت از ساخت محصول", "پیش‌خرید محصول", "پیش‌فروش محصول", "پیش‌دسترسی محصول", "حمایت با هدیه", "کمپین حمایت مالی", "کاربران اولیه", "جذب کاربران اولیه", "تستر محصول", "تست MVP", "بازخورد محصول", "بازخورد واقعی", "همراه برای ساخت محصول", "پیش‌لانچ", "رشد محصول"],
      },
      {
        "@type": "ItemList",
        "@id": `${PAGE_URL}#item-list`,
        name: "همراهی‌های رواج",
        numberOfItems: hamrahiItems.total,
        itemListElement: hamrahiItems.items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          url: `${PAGE_URL}/${item.slug}`,
          name: item.title,
          description: item.description,
        })),
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${PAGE_URL}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "همراهی‌ها", item: PAGE_URL },
        ],
      },
    ],
  };

  return (
    <section dir="rtl" className="relative min-h-screen bg-[#f9f7fe] text-[#151126]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <RavajHeader />
      <main className="relative z-10">{children}</main>
      <RavajFooter showCta={false} showHamrahiCta />
    </section>
  );
}
