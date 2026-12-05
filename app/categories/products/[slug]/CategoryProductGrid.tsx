"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ResilientImage } from "@/components/media/ResilientImage";
import type { ApiProduct } from "@/app/products/ProductListClient";

/** A lightweight product preview that keeps the category page visual and easy to scan. */
export function CategoryProductGrid({ products }: { products: ApiProduct[] }) {
  return (
    <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {products.map((product) => (
        <Link
          key={product.slug}
          href={`/products/${product.slug}`}
          className="group flex min-w-0 flex-col overflow-hidden rounded-[1.45rem] border border-slate-200/80 bg-white transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[0_16px_38px_rgba(109,40,217,0.09)]"
        >
          <div className="relative aspect-[16/10] overflow-hidden bg-gradient-to-br from-violet-50 to-slate-100">
            {product.cover ? (
              <ResilientImage
                src={product.cover}
                alt={product.name}
                optimizeManagedMedia
                sizes="(max-width: 640px) calc(100vw - 32px), (max-width: 1024px) 50vw, 33vw"
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.035]"
              />
            ) : (
              <div className="flex h-full items-center justify-center">
                <span className="text-4xl font-black text-violet-300">{product.name.slice(0, 1)}</span>
              </div>
            )}
          </div>

          <div className="flex flex-1 flex-col p-4 sm:p-5">
            {product.category ? (
              <span className="mb-2 w-fit max-w-full truncate rounded-full bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-700">
                {product.category}
              </span>
            ) : null}
            <h3 dir="auto" className="line-clamp-1 text-base font-black text-slate-900 transition-colors group-hover:text-violet-700 sm:text-lg">
              {product.name}
            </h3>
            <p dir="auto" className="mt-2 line-clamp-2 min-h-12 text-sm font-medium leading-6 text-slate-600">
              {product.tagline || product.description || "معرفی محصول در رواج"}
            </p>
            <span className="mt-4 inline-flex items-center gap-2 text-xs font-extrabold text-violet-700">
              مشاهده محصول
              <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
}
