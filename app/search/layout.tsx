import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata } from "next";
import type { ReactNode } from "react";

const pageTitle = "جست‌وجو در رواج";
const pageDescription = "محصول، نیاز یا همراهی موردنظر خود را در رواج جست‌وجو کنید.";

export const metadata: Metadata = {
  title: pageTitle,
  description: pageDescription,
  alternates: { canonical: "/search" },
  openGraph: { title: pageTitle, description: pageDescription, type: "website", locale: "fa_IR", url: "/search", siteName: "رواج" },
  twitter: { card: "summary_large_image", title: pageTitle, description: pageDescription },
  robots: { index: false, follow: true },
};

export default function SearchLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RavajHeader />
      <main>{children}</main>
      <RavajFooter />
    </>
  );
}
