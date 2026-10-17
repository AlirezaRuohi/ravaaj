import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import ServiceOrdersClient from "./ServiceOrdersClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "درخواست‌های خدمات | رواج", robots: { index: false, follow: false } };

export default async function ServiceOrdersPage({ searchParams }: { searchParams: Promise<{ service?: string; workspaceId?: string; productId?: string }> }) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/services");
  const params = await searchParams;
  return <ServiceOrdersClient initialServiceId={params.service ?? ""} initialWorkspaceId={params.workspaceId ?? ""} initialProductId={params.productId ?? ""} />;
}
