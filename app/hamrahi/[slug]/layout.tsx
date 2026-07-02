import type { ReactNode } from "react";
import type { Metadata } from "next";
import { dbGetHamrahiBySlug } from "@/lib/data/campaigns";

// تایتل/متاِ مخصوصِ هر همراهی (نامِ خودِ کمپین). قالبِ «%s | رواج» از hamrahi/layout اضافه می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const item = await dbGetHamrahiBySlug(slug).catch(() => null);
  if (!item) return { title: "همراهی پیدا نشد" };
  const desc = (item.description || item.subtitle || `همراهی با «${item.title}» در رواج.`).slice(0, 160);
  return {
    title: item.title,
    description: desc,
    alternates: { canonical: `/hamrahi/${item.slug}` },
    openGraph: { title: `${item.title} | رواج`, description: desc, type: "article" },
  };
}

export default function HamrahiDetailLayout({ children }: { children: ReactNode }) {
  return children;
}
