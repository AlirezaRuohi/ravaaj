import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import RevenueCenterClient from "./RevenueCenterClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "گزارش‌های مالی | رواج", robots: { index: false, follow: false } };

export default async function RevenueCenterPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue");
  return <RevenueCenterClient />;
}
