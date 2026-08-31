import type { Metadata } from "next";
import type { ReactNode } from "react";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";

const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "وضعیت سرویس‌ها | رواج",
  description: "وضعیت زنده سرویس‌های اصلی رواج، احراز هویت، پیامک، پرداخت، رسانه و پردازش‌های پس‌زمینه.",
  alternates: { canonical: "/status" },
  openGraph: {
    type: "website",
    locale: "fa_IR",
    url: "/status",
    siteName: "رواج",
    title: "وضعیت سرویس‌های رواج",
    description: "وضعیت زنده زیرساخت و سرویس‌های اصلی رواج.",
  },
  robots: { index: true, follow: true },
};

export default function StatusLayout({ children }: { children: ReactNode }) {
  return (
    <div dir="rtl" lang="fa" className="min-h-screen bg-[#fbfcff] text-right text-slate-900 [direction:rtl]">
      <RavajHeader />
      {children}
      <RavajFooter showCta={false} />
    </div>
  );
}
