import type { Metadata } from "next";
import type { ReactNode } from "react";
import RavajFooter from "@/components/layout/Footer";
import RavajHeader from "@/components/layout/Header";

export const metadata: Metadata = {
  title: "رواج | کاش یکی می‌ساخت",
  description:
    "صفحه ثبت و حمایت از نیازهایی که کاربران دوست دارند توسط سازنده‌ها به محصول واقعی تبدیل شوند.",
};

type NeedsLayoutProps = {
  children: ReactNode;
};

export default function NeedsLayout({ children }: NeedsLayoutProps) {
  return (
    <section
      dir="rtl"
      className="relative min-h-screen bg-[#f9f7fe] text-[#151126]"
    >
      <RavajHeader />
      <div className="relative z-10 pt-10">{children}</div>
      <RavajFooter />
    </section>
  );
}
