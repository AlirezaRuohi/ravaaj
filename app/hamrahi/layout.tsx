import type { Metadata } from "next";
import type { ReactNode } from "react";

import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";

export const metadata: Metadata = {
  title: "رواج | دعوت‌های همراهی",
  description:
    "صفحه دعوت‌های همراهی رواج برای مشاهده، همراهی و حمایت از ایده‌هایی که می‌توانند به محصول واقعی تبدیل شوند.",
};

type LayoutProps = {
  children: ReactNode;
};

export default function Layout({ children }: LayoutProps) {
  return (
    <section
      dir="rtl"
      className="relative min-h-screen bg-[#f9f7fe] text-[#151126]"
    >
      <RavajHeader />
      <main className="relative z-10">{children}</main>
      <RavajFooter />
    </section>
  );
}
