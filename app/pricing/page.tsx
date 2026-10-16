import type { Metadata } from "next";
import PublicHeader from "@/components/layout/PublicHeader";
import Footer from "@/components/layout/Footer";
import PlusStoreClient from "./PlusStoreClient";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "رواج پلاس | پلن‌ها و خدمات",
  description: "امکانات و شرایط پلن‌های کشف، رشد و اوج و خدمات رواج پلاس را مقایسه کن.",
  robots: { index: false, follow: false },
};
export default async function PricingPage() {
  const [states, prices, addonPrices] = await Promise.all([
    readPlusPublicAddonStates(),
    prisma.plusV2Price.findMany({
      where: { active: true, approvedAt: { not: null }, currency: "IRT" },
      select: { planKey: true, termMonths: true, amount: true },
    }),
    prisma.plusV2AddonPrice.findMany({
      where: { active: true, approvedAt: { not: null }, currency: "IRT", termMonths: 1, units: 1 },
      select: { code: true, amount: true },
      take: 100,
    }),
  ]);
  return <><PublicHeader /><PlusStoreClient states={states} prices={prices} addonPrices={addonPrices}/><Footer /></>;
}
