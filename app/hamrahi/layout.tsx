import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { pageTitle, pageDescription } from "./seo";
import { getPublicSiteUrl } from "@/lib/site-url";

const SITE_URL = getPublicSiteUrl();
const PAGE_PATH = "/hamrahi";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  title: pageTitle,
  description: pageDescription,
  keywords: ["رواج", "کرادفاندینگ محصول", "کرادفاندینگ استارتاپ", "crowdfunding", "تامین مالی جمعی محصول", "حمایت مالی جمعی", "حمایت جمعی از محصول", "حمایت از ساخت محصول", "پیش خرید محصول", "پیش فروش محصول", "پیش دسترسی محصول", "حمایت با هدیه", "کمپین حمایت مالی", "کاربران اولیه", "بازخورد واقعی", "رشد محصول", "پیش لانچ", "تست محصول", "همراهی با محصول"],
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

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <section dir="rtl" className="relative min-h-screen bg-[#f9f7fe] text-[#151126]">
      <RavajHeader />
      <main className="relative z-10">{children}</main>
      <RavajFooter showCta={false} showHamrahiCta />
    </section>
  );
}
