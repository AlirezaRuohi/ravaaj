import RavajHeader from "@/components/layout/Header";
import type { Metadata } from "next";
import type { ReactNode } from "react";

/**
 * layout.tsx مخصوص صفحه 403
 *
 * پیشنهاد مسیر:
 * app/403/layout.tsx
 *
 * هدر و فوتر اختصاصی خودت را از کامپوننت‌های آماده پروژه import کن
 * و در جای مشخص‌شده داخل ForbiddenLayout قرار بده.
 */

// import Header from "@/components/layout/Header";
// import Footer from "@/components/layout/Footer";

export const metadata: Metadata = {
  title: "دسترسی محدود | رواج",
  description:
    "شما به این صفحه دسترسی ندارید. برای مشاهده محتوا وارد حساب کاربری شوید یا مجوز دسترسی را از صاحب محتوا دریافت کنید.",
  robots: {
    index: false,
    follow: false,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
    },
  },
  openGraph: {
    title: "دسترسی محدود | رواج",
    description:
      "این محتوا ممکن است خصوصی، فقط برای اعضا یا نیازمند سطح دسترسی خاص باشد.",
    type: "website",
    locale: "fa_IR",
  },
  twitter: {
    card: "summary",
    title: "دسترسی محدود | رواج",
    description:
      "برای مشاهده این محتوا باید وارد حساب کاربری خود شوید یا مجوز دسترسی دریافت کنید.",
  },
};

export default function ForbiddenLayout({ children }: { children: ReactNode }) {
  return (
    <main
      dir="rtl"
      className="min-h-screen overflow-hidden bg-[#fbf9ff] text-[#15121d]"
    >
      {children}
    </main>
  );
}
