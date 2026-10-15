import { redirect } from "next/navigation";
export const dynamic = "force-dynamic";
export default function LegacyAddonPricingPage() {
  redirect("/admin/plus-v2/pricing");
}
