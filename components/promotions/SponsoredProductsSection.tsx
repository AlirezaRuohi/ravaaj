"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BadgePercent, Package } from "lucide-react";
import { RuntimeImage } from "@/components/media/RuntimeImage";
import { createProductAnalyticsEvent, ensureAnalyticsSession, rememberProductDiscovery, sendProductAnalyticsEvent } from "@/lib/product-analytics/browser";

type Item = { orderId: string; product: { id: string; slug: string; title: string; tagline?: string | null; coverImage?: string | null; category?: string | null; ownerWorkspace?: { displayName: string; slug: string } | null } };

function SponsoredCard({ item }: { item: Item }) {
  const ref = useRef<HTMLAnchorElement | null>(null);
  const exposureId = useRef<string | null>(null);
  const sent = useRef(false);
  const currentExposureId = () => {
    if (!exposureId.current) exposureId.current = crypto.randomUUID();
    return exposureId.current;
  };

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let timer: number | undefined;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio >= 0.5);
      if (!visible) {
        if (timer) window.clearTimeout(timer);
        timer = undefined;
        return;
      }
      if (sent.current || timer) return;
      timer = window.setTimeout(() => {
        if (sent.current) return;
        sent.current = true;
        const base = ensureAnalyticsSession();
        const event = createProductAnalyticsEvent({
          eventType: "impression_card_product",
          productId: item.product.id,
          productSlug: item.product.slug,
          exposureId: currentExposureId(),
          promotionOrderId: item.orderId,
          context: {
            ...base,
            discoveryPlacement: "sponsored",
            discoveryPath: window.location.pathname,
            placementId: item.orderId,
            discoveryAt: new Date().toISOString(),
          },
        });
        void sendProductAnalyticsEvent(event).catch(() => {
          // The queued event is retried with the same eventId.
        });
      }, 1000);
    }, { threshold: [0, 0.5, 1] });
    observer.observe(node);
    return () => {
      observer.disconnect();
      if (timer) window.clearTimeout(timer);
    };
  }, [item]);

  const onClick = () => {
    rememberProductDiscovery({ productId: item.product.id, productSlug: item.product.slug, placement: "sponsored", placementId: item.orderId });
    const base = ensureAnalyticsSession();
    const event = createProductAnalyticsEvent({
      eventType: "click_card_product",
      productId: item.product.id,
      productSlug: item.product.slug,
      exposureId: currentExposureId(),
      promotionOrderId: item.orderId,
      context: {
        ...base,
        discoveryPlacement: "sponsored",
        discoveryPath: window.location.pathname,
        placementId: item.orderId,
        discoveryAt: new Date().toISOString(),
      },
    });
    void sendProductAnalyticsEvent(event).catch(() => {});
  };

  return (
    <Link ref={ref} href={`/products/${item.product.slug}`} onClick={onClick} data-product-id={item.product.id} data-product-placement="sponsored" data-product-placement-id={item.orderId} className="group rounded-[24px] border border-amber-100 bg-white p-3 no-underline shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[16/10] overflow-hidden rounded-[18px] bg-slate-50">
        {item.product.coverImage ? <RuntimeImage src={item.product.coverImage} alt={item.product.title} className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" /> : <div className="grid h-full place-items-center"><Package className="h-8 w-8 text-violet-300" /></div>}
        <span className="absolute right-2 top-2 rounded-full bg-white/95 px-2 py-1 text-[9px] font-black text-amber-700 shadow">ویژه</span>
      </div>
      <h3 className="mt-3 line-clamp-1 text-sm font-black text-slate-900">{item.product.title}</h3>
      <p className="mt-1 line-clamp-2 min-h-10 text-[11px] font-bold leading-5 text-slate-500">{item.product.tagline || item.product.category || "محصول معرفی‌شده در رواج"}</p>
      {item.product.ownerWorkspace ? <p className="mt-2 text-[10px] font-black text-violet-600">{item.product.ownerWorkspace.displayName}</p> : null}
    </Link>
  );
}

export default function SponsoredProductsSection() {
  const [items, setItems] = useState<Item[]>([]);
  useEffect(() => {
    let active = true;
    fetch("/api/me/revenue/plus-v2/discover?action=ad-policy", { credentials: "same-origin", cache: "no-store" })
      .then((r) => r.ok ? r.json() : null)
      .catch(() => null)
      .then((policy) => policy?.adFree === false
        ? fetch("/api/promotions/active", { cache: "no-store" }).then((r) => r.ok ? r.json() : null)
        : null)
      .then((d) => { if (active) setItems(Array.isArray(d?.items) ? d.items : []); })
      .catch(() => { if (active) setItems([]); });
    return () => { active = false; };
  }, []);
  if (!items.length) return null;
  return <section dir="rtl" className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 lg:px-8" aria-labelledby="sponsored-products-title">
    <div className="mb-4 flex items-end justify-between gap-3"><div><div className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-black text-amber-700"><BadgePercent className="h-3.5 w-3.5" /> ویژه / Sponsored</div><h2 id="sponsored-products-title" className="mt-2 text-xl font-black text-slate-950">پیشنهادهای ویژه</h2><p className="mt-1 text-xs font-bold text-slate-500">جایگاه خریداری‌شده؛ مستقل از رتبه و انتخاب ارگانیک «محصولات برتر».</p></div></div>
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{items.slice(0, 4).map((item) => <SponsoredCard key={item.orderId} item={item} />)}</div>
  </section>;
}
