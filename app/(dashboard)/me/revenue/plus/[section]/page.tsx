import { notFound } from "next/navigation";
import type { Metadata } from "next";
import PlusCenterClient, { type PlusSection } from "../PlusCenterClient";
export const metadata: Metadata = { title: "رواج پلاس | پنل کاربری", robots: { index: false, follow: false } };
export default async function PlusSectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (section !== "services" && section !== "benefits" && section !== "tracking") notFound();
  return <PlusCenterClient section={section as PlusSection} />;
}
