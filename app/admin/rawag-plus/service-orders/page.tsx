import type { Metadata } from "next";
import ServiceOrdersAdminClient from "./ServiceOrdersAdminClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "سفارش‌های خدمات رواج پلاس | مدیریت", robots: { index: false, follow: false } };
export default function ServiceOrdersAdminPage() { return <ServiceOrdersAdminClient />; }
