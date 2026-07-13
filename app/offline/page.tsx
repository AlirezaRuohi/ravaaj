import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "اتصال قطع است | رواج", robots: { index: false, follow: false } };

export default function OfflinePage() {
  // Inline styles keep the cached fallback readable on a cold offline start,
  // even when the versioned Next.js CSS/JS assets were never visited before.
  return <main dir="rtl" style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: "#fbf9ff", padding: 20, fontFamily: "Tahoma, Arial, sans-serif" }}><section style={{ boxSizing: "border-box", width: "min(448px, 100%)", borderRadius: 28, border: "1px solid #ede9fe", background: "white", padding: 32, textAlign: "center", boxShadow: "0 24px 70px rgba(109,40,217,.12)" }}><object data="/icons/ravaj.svg" type="image/svg+xml" aria-label="رواج" style={{ width: 80, height: 80, margin: "0 auto", display: "block" }} /><h1 style={{ margin: "20px 0 0", fontSize: 24, fontWeight: 900, color: "#0f172a" }}>اتصال اینترنت در دسترس نیست</h1><p style={{ margin: "12px 0 0", fontSize: 14, fontWeight: 700, lineHeight: 2, color: "#64748b" }}>پس از وصل‌شدن اینترنت، صفحه را دوباره بارگذاری کن. اطلاعات حساب و عملیات پرداخت به‌صورت آفلاین ذخیره نمی‌شوند.</p><Link href="/" style={{ marginTop: 24, display: "inline-flex", borderRadius: 16, background: "#6d28d9", padding: "12px 20px", fontSize: 14, fontWeight: 900, color: "white", textDecoration: "none" }}>تلاش دوباره</Link></section></main>;
}
