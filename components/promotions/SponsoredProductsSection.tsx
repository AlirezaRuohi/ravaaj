"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgePercent, Package } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";

type Item = { orderId: string; product: { id: string; slug: string; title: string; tagline?: string | null; coverImage?: string | null; category?: string | null; ownerWorkspace?: { displayName: string; slug: string } | null } };

function record(item: Item, eventType: "PROMOTION_IMPRESSION" | "PROMOTION_CLICK") {
  const payload = JSON.stringify({ eventType, entityType: "product", entityId: item.product.id, entitySlug: item.product.slug, source: "promotion", metadata: { promotionOrderId: item.orderId } });
  if (eventType === "PROMOTION_CLICK" && typeof navigator !== "undefined" && navigator.sendBeacon) {
    navigator.sendBeacon("/api/analytics/events", new Blob([payload], { type: "application/json" }));
    return;
  }
  void fetch("/api/analytics/events", { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, keepalive: true }).catch(() => {});
}

export default function SponsoredProductsSection() {
  const [items, setItems] = useState<Item[]>([]);
  const seen = useRef(new Set<string>());
  useEffect(() => {
    let active = true;
    fetch("/api/promotions/active")
      .then((r) => r.ok ? r.json() : null)
      .then((d) => { if (active) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => {});
    return () => { active = false; };
  }, []);
  useEffect(() => { items.forEach((item) => { if (!seen.current.has(item.orderId)) { seen.current.add(item.orderId); record(item, "PROMOTION_IMPRESSION"); } }); }, [items]);
  if (!items.length) return null;
  return <section dir="rtl" className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8" aria-labelledby="sponsored-products-title">
    <div className="mb-4 flex items-end justify-between gap-3"><div><div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-700"><BadgePercent className="h-3.5 w-3.5" /> ویژه / Sponsored</div><h2 id="sponsored-products-title" className="mt-2 text-xl font-black text-slate-950">پیشنهادهای ویژه</h2><p className="mt-1 text-xs font-bold text-slate-500">جایگاه خریداری‌شده؛ مستقل از رتبه و انتخاب ارگانیک «محصولات برتر».</p></div></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.slice(0, 4).map((item) => <Link key={item.orderId} href={`/products/${item.product.slug}`} onClick={() => record(item, "PROMOTION_CLICK")} className="group rounded-[24px] border border-amber-100 bg-white p-3 no-underline shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"><div className="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-slate-50">{item.product.coverImage ? <RuntimeImage src={item.product.coverImage} alt={item.product.title} className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center"><Package className="h-8 w-8 text-violet-300" /></div>}<span className="absolute right-2 top-2 rounded-full bg-white/95 px-2 py-1 text-[9px] font-black text-amber-700 shadow">ویژه</span></div><h3 className="mt-3 line-clamp-1 text-sm font-black text-slate-900">{item.product.title}</h3><p className="mt-1 line-clamp-2 min-h-10 text-[11px] font-bold leading-5 text-slate-500">{item.product.tagline || item.product.category || "محصول معرفی‌شده در رواج"}</p>{item.product.ownerWorkspace ? <p className="mt-2 text-[10px] font-black text-violet-600">{item.product.ownerWorkspace.displayName}</p> : null}</Link>)}</div>
  </section>;
}
