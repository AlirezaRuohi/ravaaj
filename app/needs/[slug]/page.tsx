import { dbGetNeedDetailBySlug } from "@/lib/data/needs";
import { notFound } from "next/navigation";
import NeedDetailsClient from "./NeedDetailsClient";

export const dynamic = "force-dynamic";

export default async function NeedDetailsPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const need = await dbGetNeedDetailBySlug(slug).catch(() => null);
  if (!need) notFound();
  return <NeedDetailsClient initialNeed={need} />;
}
