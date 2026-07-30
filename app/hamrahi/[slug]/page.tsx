import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";
import { notFound } from "next/navigation";
import HamrahiDetailClient from "./HamrahiDetailClient";

export const dynamic = "force-dynamic";

export default async function HamrahiDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  if (!item) notFound();
  return <HamrahiDetailClient initialItem={item} />;
}
