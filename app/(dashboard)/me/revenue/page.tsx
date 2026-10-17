import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import RevenueCenterClient from "./RevenueCenterClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "رشد و درآمد | رواج", robots: { index: false, follow: false } };

export default async function RevenueCenterPage({ searchParams }: {
  searchParams: Promise<{ view?: string; workspace?: string; workspaceId?: string }>;
}) {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue");
  const params = await searchParams;
  if (params.view === "pro") {
    const workspaceId = params.workspaceId || params.workspace;
    redirect(workspaceId ? "/me/plus?workspaceId=" + encodeURIComponent(workspaceId) : "/me/plus");
  }
  return <RevenueCenterClient />;
}
