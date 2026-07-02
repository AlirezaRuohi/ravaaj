import type { ReactNode } from "react";
import type { Metadata } from "next";
import { dbGetNeedDetailBySlug } from "@/lib/data/needs";

// تایتل/متاِ مخصوصِ هر نیاز (نامِ خودِ نیاز). قالبِ «%s | رواج» از needs/layout اضافه می‌شود.
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const need = await dbGetNeedDetailBySlug(slug).catch(() => null);
  if (!need) return { title: "نیاز پیدا نشد" };
  const desc = (need.description || `نیازِ «${need.title}» در رواج — کاش یکی می‌ساخت.`).slice(0, 160);
  return {
    title: need.title,
    description: desc,
    alternates: { canonical: `/needs/${need.slug}` },
    openGraph: { title: `${need.title} | رواج`, description: desc, type: "article" },
  };
}

export default function NeedDetailLayout({ children }: { children: ReactNode }) {
  return children;
}
