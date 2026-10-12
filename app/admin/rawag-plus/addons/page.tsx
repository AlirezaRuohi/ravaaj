import type { Metadata } from "next";
import PlusAddonAdminClient from "./PlusAddonAdminClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "مدیریت خدمات رواج پلاس", robots: { index: false, follow: false } };
export default function PlusAddonAdminPage() {
  return <PlusAddonAdminClient />;
}
