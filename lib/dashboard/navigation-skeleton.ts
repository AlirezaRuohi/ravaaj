export function navigationSkeleton(url: URL) {
  const { searchParams } = url;
  const pathname = url.pathname.replace(/\/+$/, "") || "/";
  const view = searchParams.get("view");
  if (pathname === "/me" && view === "product-submit") return { kind: "product", label: "در حال باز کردن فرم ثبت محصول…" } as const;
  if (pathname === "/needs/submit" || (pathname === "/me" && view === "need-submit")) return { kind: "need", label: "در حال باز کردن فرم ثبت نیاز…" } as const;
  if (pathname === "/creator/campaigns/new" || (pathname === "/me" && view === "hamrahi-submit")) return { kind: "campaign", label: "در حال باز کردن فرم ثبت همراهی…" } as const;
  if (pathname === "/me" || pathname.startsWith("/me/")) return { kind: "dashboard", label: "در حال باز کردن داشبورد…" } as const;
  if (pathname === "/") return { kind: "home", label: "در حال بارگذاری خانه…" } as const;
  if (pathname === "/weekly-discovery") return { kind: "weekly", label: "در حال بارگذاری کشف هفتگی…" } as const;
  if (pathname === "/products") return { kind: "list", label: "در حال بارگذاری محصولات…" } as const;
  if (pathname === "/needs") return { kind: "needs-list", label: "در حال بارگذاری نیازها…" } as const;
  if (pathname === "/hamrahi") return { kind: "campaigns", label: "در حال بارگذاری همراهی‌ها…" } as const;
  if (/^\/products\/[^/]+$/.test(pathname)) return { kind: "product-detail", label: "در حال بارگذاری جزئیات محصول…" } as const;
  if (/^\/needs\/[^/]+$/.test(pathname)) return { kind: "need-detail", label: "در حال بارگذاری جزئیات نیاز…" } as const;
  if (/^\/hamrahi\/[^/]+$/.test(pathname)) return { kind: "campaign-detail", label: "در حال بارگذاری جزئیات همراهی…" } as const;
  if (/^\/services(?:\/|$)/.test(pathname)) return { kind: "services", label: "در حال بارگذاری خدمات…" } as const;
  if (pathname === "/blog") return { kind: "blog-list", label: "در حال بارگذاری مجله…" } as const;
  if (/^\/blog\/[^/]+$/.test(pathname)) return { kind: "article", label: "در حال بارگذاری مقاله…" } as const;
  if (/^\/categories(?:\/|$)/.test(pathname)) return { kind: "categories", label: "در حال بارگذاری دسته‌بندی‌ها…" } as const;
  if (pathname === "/search") return { kind: "search", label: "در حال بارگذاری نتایج…" } as const;
  if (/^\/auth2?(?:\/|$)/.test(pathname)) return { kind: "auth", label: "در حال باز کردن صفحه ورود…" } as const;
  return null;
}
