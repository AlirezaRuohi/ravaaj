import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import RevenueCenterClient from "./RevenueCenterClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "رشد و درآمد | رواج", robots: { index: false, follow: false } };

export default async function RevenueCenterPage({ searchParams }: {
  searchParams: Promise<{ view?: string; workspace?: string }>;
}) {
  const params = await searchParams;
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue");
  if (params.view === "pro" || params.view === "plus-v2") {
    redirect("/me/revenue/plus" + (params.workspace ? "?workspace=" + encodeURIComponent(params.workspace) : ""));
  }
  return <RevenueCenterClient />;
}
