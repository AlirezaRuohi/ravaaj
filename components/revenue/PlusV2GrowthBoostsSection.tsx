"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Rocket, Package } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";

type Boost = { id: string; slug: string; title: string; tagline: string | null; coverImage: string | null };
export default function PlusV2GrowthBoostsSection() {
  const [items, setItems] = useState<Boost[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/me/revenue/plus-v2/discover?action=ad-policy", { credentials: "same-origin", cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then(policy => policy?.adFree === false ? fetch("/api/plus-v2/growth/boosts")
        .then(r => r.ok ? r.json() : null) : null)
      .then(payload => { if (active) setItems(Array.isArray(payload?.items) ? payload.items : []); })
      .catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, []);
  if (!items.length) return null;
  return <section dir="rtl" aria-labelledby="plus-v2-active-boosts-heading" className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6">
    <div className="mb-4 flex items-center gap-3"><Rocket size={22} className="text-amber-700"/>
      <div><h2 id="plus-v2-active-boosts-heading" className="text-lg font-black text-slate-950">محصولات معرفی‌شده</h2>
        <p className="mt-1 text-xs font-bold text-slate-500">جایگاه معرفی پولی یا اشتراکی؛ مستقل از رتبه‌بندی ارگانیک و بدون تضمین بازدید یا فروش.</p></div>
    </div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {items.slice(0, 4).map(item => <Link key={item.id} href={`/products/${encodeURIComponent(item.slug)}`}
        className="group rounded-2xl border border-amber-100 bg-white p-3 shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-violet-500">
        <div className="relative aspect-[16/10] overflow-hidden rounded-xl bg-slate-50">
          {item.coverImage ? <RuntimeImage src={item.coverImage} alt={item.title} className="absolute inset-0 h-full w-full object-cover" /> :
            <div className="grid h-full place-items-center"><Package size={28} className="text-violet-300"/></div>}
          <span className="absolute right-2 top-2 rounded-lg bg-white/95 px-2 py-1 text-[10px] font-black text-amber-800">معرفی ویژه</span>
        </div>
        <h3 className="mt-3 line-clamp-1 text-sm font-black text-slate-900">{item.title}</h3>
        {item.tagline && <p className="mt-1 line-clamp-2 text-xs leading-6 text-slate-500">{item.tagline}</p>}
      </Link>)}
    </div>
  </section>;
}
