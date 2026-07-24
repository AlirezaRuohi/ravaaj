import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/PublicHeader";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "جستجو در رواج | کشف محصولات تازه",
  description:
    "در رواج بین محصولات، ابزارها، ایده‌ها و نیازهای تازه جستجو کن و نزدیک‌ترین نتیجه را زودتر ببین.",
  keywords: [
    "رواج",
    "جستجوی محصول",
    "محصولات تازه",
    "ابزار مدیریت پروژه",
    "کشف محصول",
  ],
  alternates: {
    canonical: "/search",
  },
  openGraph: {
    title: "جستجو در رواج",
    description:
      "هر چیزی را راحت‌تر در رواج پیدا کن؛ محصول‌ها، ایده‌ها و نیازهای تازه.",
    type: "website",
    locale: "fa_IR",
    url: "/search",
    siteName: "رواج",
  },
  twitter: {
    card: "summary_large_image",
    title: "جستجو در رواج",
    description: "بین محصول‌ها، ایده‌ها و نیازهای تازه رواج جستجو کن.",
  },
};

export default function SearchLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <RavajHeader />
      {children}
      <RavajFooter />
    </>
  );
}
