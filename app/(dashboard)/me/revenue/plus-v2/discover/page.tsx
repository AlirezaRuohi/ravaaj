import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSessionUserId } from "@/lib/auth/session";
import PlusV2DiscoverClient from "./PlusV2DiscoverClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "امکانات کشف | رواج پلاس", robots: { index: false, follow: false } };

export default async function PlusV2DiscoverPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue/plus-v2/discover");
  return <PlusV2DiscoverClient />;
}
