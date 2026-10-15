import type { Metadata } from "next";
import PublicHeader from "@/components/layout/PublicHeader";
import Footer from "@/components/layout/Footer";
import PlusStoreClient from "@/app/rawag-plus-preview/PlusStoreClient";

export const metadata: Metadata = {
  title: "رواج پلاس | پیش‌نمایش اشتراک‌ها و خدمات جانبی",
  description: "مقایسه پلن‌های کشف، رشد و اوج رواج پلاس و مرور خدمات جانبی در پیش‌نمایش طراحی.",
  robots: { index: false, follow: false },
};

export default function RawagPlusPreviewPage() {
  return (
    <>
      <PublicHeader />
      <PlusStoreClient />
      <Footer />
    </>
  );
}
