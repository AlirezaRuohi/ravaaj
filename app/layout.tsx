import type { Metadata, Viewport } from "next";
import "./globals.css";
import ReferralCapture from "@/components/ReferralCapture";
import GlobalTooltip from "@/components/GlobalTooltip";
import ScrollManager from "@/components/ScrollManager";
import SmoothScroll from "@/components/SmoothScroll";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import PwaRegistrar from "@/components/PwaRegistrar";
import { MediaUploadProgress } from "@/components/media/MediaUploadProgress";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://rawag.ir"
).replace(/\/$/, "");

// تایتلِ پایه. هر سکشن (محصولات/نیازها/همراهی/راهنما) قالبِ «%s | رواج»ِ خودش را دارد؛ پس اینجا
// 
// قالبِ سراسری نمی‌گذاریم تا روی صفحاتِ آن سکشن‌ها «رواج» تکراری نشود.
export const metadata: Metadata = {
  verification: {
    google: "o0xhVmx5hQ0-SZGG_XdhAChRz880rMSRsCOYdFGZNCI",
  },
  metadataBase: new URL(SITE_URL),
  applicationName: "رواج",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "رواج",
    statusBarStyle: "default",
  },
  title: "رواج | معرفی و کشف محصولات تازه",
  description:
    "رواج سکویی برای معرفی و کشف محصولات، ثبت نیازهای واقعی و همراهی با محصولاتی است که برای ساخت، تکمیل یا عرضه به همراه نیاز دارند.",
  keywords: [
    "رواج",
    "کشف محصول",
    "معرفی محصول",
    "ثبت نیاز",
    "همراهی با سازنده‌ها",
    "محصولات تازه",
  ],
  openGraph: {
    siteName: "رواج",
    locale: "fa_IR",
    type: "website",
    url: SITE_URL,
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#6d28d9",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <ReferralCapture />
        <SmoothScroll />
        <ScrollManager />
        <PwaRegistrar />
        <MediaUploadProgress />
        {children}
        <GlobalTooltip />
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
