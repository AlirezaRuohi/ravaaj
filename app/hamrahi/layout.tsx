import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import { dbListHamrahiPage } from "@/lib/data/campaigns";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir";
const pageUrl = `${siteUrl}/hamrahi`;
const pageTitle = "همراهی رواج | حمایت از ایده‌ها و محصولات در حال ساخت";
const pageDescription = "دعوت‌های فعال همراهی، مدل تأمین مالی، پیشرفت واقعی، هدیه‌ها و وضعیت سازنده را در رواج بررسی کن.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "رواج",
  title: { default: pageTitle, template: "%s | رواج" },
  description: pageDescription,
  alternates: { canonical: "/hamrahi" },
  openGraph: { title: pageTitle, description: pageDescription, url: pageUrl, siteName: "رواج", locale: "fa_IR", type: "website", images: [{ url: "/images/hamrahi/hero-banner.webp", width: 1200, height: 630, alt: pageTitle }] },
  twitter: { card: "summary_large_image", title: pageTitle, description: pageDescription, images: ["/images/hamrahi/hero-banner.webp"] },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 5, themeColor: "#7c3aed", colorScheme: "light" };

export default async function Layout({ children }: { children: ReactNode }) {
  const campaigns = await dbListHamrahiPage({ page: 1, limit: 24, sort: "newest" }).catch(() => ({ items: [], total: 0 }));
  const structuredData = [
    { "@context": "https://schema.org", "@type": "Organization", "@id": `${siteUrl}#organization`, name: "رواج", url: siteUrl, logo: `${siteUrl}/images/logo.png` },
    { "@context": "https://schema.org", "@type": ["WebPage", "CollectionPage"], "@id": `${pageUrl}#webpage`, url: pageUrl, name: pageTitle, description: pageDescription, inLanguage: "fa-IR" },
    {
      "@context": "https://schema.org", "@type": "ItemList", "@id": `${pageUrl}#item-list`, name: "دعوت‌های همراهی رواج",
      numberOfItems: campaigns.total,
      itemListElement: campaigns.items.map((item, index) => ({ "@type": "ListItem", position: index + 1, url: `${pageUrl}/${item.slug}`, name: item.title, description: item.description })),
    },
  ];
  return (
    <section dir="rtl" className="relative min-h-screen bg-[#f9f7fe] text-[#151126]">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <RavajHeader />
      <main className="relative z-10">{children}</main>
      <RavajFooter showCta={false} showIdeaCta />
    </section>
  );
}
