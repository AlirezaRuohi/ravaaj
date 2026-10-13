import type { Metadata } from "next";
import PublicHeader from "@/components/layout/PublicHeader";
import Footer from "@/components/layout/Footer";
import PlusStoreClient from "./PlusStoreClient";
import { readPlusPublicAddonStates } from "@/lib/revenue/plus-public-addon-controls";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "رواج پلاس | پلن‌ها و خدمات",
  description: "امکانات و شرایط پلن‌های کشف، رشد و اوج و خدمات رواج پلاس را مقایسه کن.",
  robots: { index: false, follow: false },
};
export default async function PricingPage() {
  const states = await readPlusPublicAddonStates();
  return <><PublicHeader /><PlusStoreClient states={states}/><Footer /></>;
}
