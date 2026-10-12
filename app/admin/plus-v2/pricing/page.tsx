import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import { PRICING_PERMISSION } from "@/lib/revenue/plus-v2-admin-pricing";
import PricingAdminClient from "./PricingAdminClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "مدیریت قیمت پلن‌ها و خدمات رواج پلاس",
  robots: { index: false, follow: false },
};
export default async function PricingPage() {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, PRICING_PERMISSION)) notFound();
  return <PricingAdminClient allowPilot={["super_admin", "super admin", "سوپر ادمین"].includes(admin.role.toLowerCase())} />;
}
