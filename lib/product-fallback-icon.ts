export type ProductFallbackIconTone = {
  name: string;
  root: string;
  overlay: string;
  shadow: string;
  ring: string;
};

export const PRODUCT_FALLBACK_ICON_TONES: ProductFallbackIconTone[] = [
  {
    name: "violet",
    root: "bg-gradient-to-br from-violet-700 via-fuchsia-600 to-indigo-500 text-white",
    overlay: "bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.24),transparent_28%),radial-gradient(circle_at_82%_84%,rgba(255,255,255,0.12),transparent_34%)]",
    shadow: "shadow-[0_14px_30px_rgba(109,40,217,0.20)] sm:shadow-[0_18px_38px_rgba(109,40,217,0.22)]",
    ring: "ring-1 ring-violet-100/80",
  },
  {
    name: "emerald",
    root: "bg-gradient-to-br from-emerald-600 via-teal-500 to-cyan-500 text-white",
    overlay: "bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.24),transparent_28%),radial-gradient(circle_at_82%_84%,rgba(255,255,255,0.12),transparent_34%)]",
    shadow: "shadow-[0_14px_30px_rgba(13,148,136,0.18)] sm:shadow-[0_18px_38px_rgba(13,148,136,0.20)]",
    ring: "ring-1 ring-emerald-100/80",
  },
  {
    name: "sky",
    root: "bg-gradient-to-br from-sky-600 via-blue-600 to-indigo-500 text-white",
    overlay: "bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.24),transparent_28%),radial-gradient(circle_at_82%_84%,rgba(255,255,255,0.12),transparent_34%)]",
    shadow: "shadow-[0_14px_30px_rgba(37,99,235,0.18)] sm:shadow-[0_18px_38px_rgba(37,99,235,0.20)]",
    ring: "ring-1 ring-sky-100/80",
  },
  {
    name: "amber",
    root: "bg-gradient-to-br from-amber-500 via-orange-500 to-rose-500 text-white",
    overlay: "bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.24),transparent_28%),radial-gradient(circle_at_82%_84%,rgba(255,255,255,0.12),transparent_34%)]",
    shadow: "shadow-[0_14px_30px_rgba(234,88,12,0.18)] sm:shadow-[0_18px_38px_rgba(234,88,12,0.20)]",
    ring: "ring-1 ring-orange-100/80",
  },
  {
    name: "rose",
    root: "bg-gradient-to-br from-rose-600 via-pink-600 to-fuchsia-600 text-white",
    overlay: "bg-[radial-gradient(circle_at_24%_18%,rgba(255,255,255,0.24),transparent_28%),radial-gradient(circle_at_82%_84%,rgba(255,255,255,0.12),transparent_34%)]",
    shadow: "shadow-[0_14px_30px_rgba(219,39,119,0.18)] sm:shadow-[0_18px_38px_rgba(219,39,119,0.20)]",
    ring: "ring-1 ring-rose-100/80",
  },
];

export function getProductFallbackIconText(name: string): string {
  const compact = name.replace(/\s+/g, "").trim();
  return compact.slice(0, 2) || "ر";
}

export function getProductFallbackIconTone(seed: string): ProductFallbackIconTone {
  const value = seed.trim() || "ravaj-product";
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return PRODUCT_FALLBACK_ICON_TONES[hash % PRODUCT_FALLBACK_ICON_TONES.length];
}
