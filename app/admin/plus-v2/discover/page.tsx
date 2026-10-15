import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { hasPermission } from "@/lib/auth/admin-rbac";
import DiscoverAdminClient from "./DiscoverAdminClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "مدیریت کشف رواج پلاس", robots: { index: false, follow: false } };
export default async function DiscoverAdminPage() {
  const admin = await getAdminSession();
  if (!admin || !hasPermission(admin, "settings.manage")) notFound();
  return <DiscoverAdminClient />;
}
