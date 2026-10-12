import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getAdminSession } from "@/lib/auth/admin-auth";
import PilotAdminClient from "./PilotAdminClient";
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "آزمایش رواج پلاس بدون درگاه", robots: { index: false, follow: false } };
export default async function PilotAdminPage() {
  const session = await getAdminSession();
  if (!session || !["super_admin", "super admin", "سوپر ادمین"].includes(session.role.toLowerCase())) notFound();
  return <PilotAdminClient />;
}
