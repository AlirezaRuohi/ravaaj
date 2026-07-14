import type { Metadata, Viewport } from "next";
import "./globals.css";
import ReferralCapture from "@/components/ReferralCapture";
import GlobalTooltip from "@/components/GlobalTooltip";
import ScrollManager from "@/components/ScrollManager";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next"
import PwaRegistrar from "@/components/PwaRegistrar";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir").replace(/\/$/, "");

// تایتلِ پایه. هر سکشن (محصولات/نیازها/همراهی/راهنما) قالبِ «%s | رواج»ِ خودش را دارد؛ پس اینجا
// قالبِ سراسری نمی‌گذاریم تا روی صفحاتِ آن سکشن‌ها «رواج» تکراری نشود.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", type: "image/x-icon", sizes: "any" },
      { url: "/icons/ravaj.ico", type: "image/x-icon", sizes: "any" },
      { url: "/icons/ravaj.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: [
      { url: "/favicon.ico", type: "image/x-icon" },
      { url: "/icons/ravaj.ico", type: "image/x-icon" },
    ],
    apple: [
      { url: "/apple-icon.png", type: "image/png", sizes: "180x180" },
      { url: "/api/pwa-icon/180", type: "image/png", sizes: "180x180" },
    ],
  },
  appleWebApp: {
    capable: true,
    title: "رواج",
    statusBarStyle: "default",
  },
  title: "رواج | کشف، رأی و معرفیِ محصول‌های تازهٔ ایرانی",
  description:
    "رواج پلتفرمی برای کشف، رأی‌دهی و معرفیِ محصول‌ها، نیازها و کمپین‌های تازهٔ ایرانی است؛ محصولِ تازه‌ات را معرفی کن یا محصول‌های نوظهور را زودتر کشف کن.",
  keywords: ["رواج", "کشف محصول", "محصول ایرانی", "معرفی محصول", "نیاز بازار", "کاش یکی می‌ساخت", "کمپین همراهی", "محصولات تازه"],
  openGraph: { siteName: "رواج", locale: "fa_IR", type: "website", url: SITE_URL },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#6d28d9",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <ReferralCapture />
        <ScrollManager />
        <PwaRegistrar />
        {children}
        <GlobalTooltip />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
