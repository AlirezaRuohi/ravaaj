import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { getSessionUserId } from "@/lib/auth/session";
import SubscriptionManagerClient from "./SubscriptionManagerClient";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "مدیریت اشتراک رواج پلاس | رواج",
  robots: { index: false, follow: false },
};

export default async function SubscriptionManagerPage() {
  const userId = await getSessionUserId();
  if (!userId) redirect("/auth?next=/me/revenue/plus-v2/subscriptions");
  return <SubscriptionManagerClient />;
}
