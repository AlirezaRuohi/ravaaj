import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "رواج | محصولات",
  description:
    "جایی برای پیدا کردن ابزارها، اپلیکیشن‌ها و محصولات فیزیکی تازه، کاربردی و خلاقانه.",
  openGraph: {
    title: "رواج | محصولات",
    description: "محصول‌ها را ببین، رأی بده و به رشد ایده‌های خوب کمک کن.",
    type: "website",
    locale: "fa_IR",
    siteName: "رواج",
  },
  twitter: {
    card: "summary_large_image",
    title: "رواج | محصولات",
    description:
      "جایی برای پیدا کردن ابزارها، اپلیکیشن‌ها و محصولات فیزیکی تازه، کاربردی و خلاقانه.",
  },
};

export default function ProductsLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <section
      dir="rtl"
      className="min-h-screen bg-[#FBFAFF] text-[#111827] antialiased"
    >
      <RavajHeader />
      <div className="relative isolate ">{children}</div>
      <RavajFooter />
    </section>
  );
}
