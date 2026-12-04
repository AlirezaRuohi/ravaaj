import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import RavajHeader from "@/components/layout/PublicHeader";
import RavajFooter from "@/components/layout/Footer";
import { getQualifiedProductCategoryHub } from "@/lib/seo/product-category-data";
import { listPublishedBlogArticlesByCategoryKeys } from "@/lib/blog/article-store";
import { getRelatedArticlesForProductCategoryHub } from "@/lib/seo/product-category-hubs";
import { getPublicSiteUrl } from "@/lib/site-url";
import { serializeJsonLd } from "@/lib/seo/json-ld";

export const dynamic = "force-dynamic";
const SITE_URL = getPublicSiteUrl();

type Props = { params: Promise<{ slug: string }> };

function textDirection(value: string): "rtl" | "ltr" {
  return /\p{Script=Arabic}/u.test(value) ? "rtl" : "ltr";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const qualified = await getQualifiedProductCategoryHub(slug);
  if (!qualified) return { title: "دستهٔ محصول پیدا نشد", robots: { index: false, follow: true } };
  const { hub } = qualified;
  const title = `محصولات ${hub.title} | معرفی و مقایسه در رواج`;
  const description = `${hub.description} فهرست محصولات دیجیتال منتشرشده و نکته‌های ارزیابی این حوزه در رواج.`;
  return {
    title: { absolute: title }, description,
    alternates: { canonical: hub.href },
    robots: { index: true, follow: true },
    openGraph: { title, description, url: hub.href, type: "website", siteName: "رواج", locale: "fa_IR" },
  };
}

export default async function ProductCategoryHubPage({ params }: Props) {
  const { slug } = await params;
  const qualified = await getQualifiedProductCategoryHub(slug);
  if (!qualified) notFound();

  const publicArticles = await listPublishedBlogArticlesByCategoryKeys(qualified.hub.blogKeys, 3).catch(() => []);
  const relatedArticles = getRelatedArticlesForProductCategoryHub(qualified.hub, publicArticles, 3);
  const { hub, products } = qualified;
  const url = `${SITE_URL}${hub.href}`;
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#webpage`, url,
        name: `محصولات ${hub.title}`, description: hub.description, inLanguage: "fa-IR",
        isPartOf: { "@id": `${SITE_URL}#website` },
        breadcrumb: { "@id": `${url}#breadcrumb` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: products.length,
          itemListElement: products.map((product, index) => ({
            "@type": "ListItem", position: index + 1,
            name: product.title,
            url: `${SITE_URL}/products/${encodeURIComponent(product.slug)}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "رواج", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "دسته‌بندی‌ها", item: `${SITE_URL}/categories` },
          { "@type": "ListItem", position: 3, name: hub.title, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(structuredData) }} />
      <RavajHeader />
      <main dir="rtl" lang="fa" className="min-h-screen bg-[#FBFAFF] px-4 pb-10 pt-[calc(var(--site-header-height)_+_1rem)] text-slate-950 sm:px-8 sm:pb-14">
        <div className="mx-auto max-w-6xl">
          <nav aria-label="مسیر صفحه" className="mb-4 flex flex-wrap gap-3 text-xs font-bold text-violet-700">
            <Link href="/">رواج</Link><span aria-hidden="true">/</span>
            <Link href="/categories">دسته‌بندی‌ها</Link><span aria-hidden="true">/</span>
            <span aria-current="page" className="text-slate-600">{hub.title}</span>
          </nav>
          <header className="rounded-[1.75rem] border border-violet-100 bg-white px-6 py-7 shadow-sm sm:px-9 sm:py-8">
            <p className="text-xs font-black text-violet-700">کشف موضوعی محصولات دیجیتال</p>
            <h1 className="mt-2 text-2xl font-black leading-relaxed text-slate-950 sm:text-3xl">محصولات {hub.title}</h1>
            <p className="mt-3 max-w-3xl text-sm font-medium leading-8 text-slate-600 sm:text-base">{hub.description}</p>
            <div className="mt-5 max-w-4xl rounded-2xl bg-violet-50/70 px-4 py-3 sm:px-5 sm:py-4">
              <p className="text-xs font-black text-violet-800">نکته‌ای برای بررسی این حوزه</p>
              <p className="mt-1 text-sm leading-7 text-slate-700">{hub.focus}</p>
            </div>
            <p className="mt-4 text-xs leading-6 text-slate-500">این فهرست فقط محصولات دارای معرفی عمومی را نشان می‌دهد؛ ترتیب نمایش و شرح محصول، تأیید مستقل کیفیت یا توصیهٔ خرید نیست.</p>
          </header>

          <section aria-labelledby="hub-products-title" className="mt-11">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-black text-violet-700">فهرست این دسته</p>
                <h2 id="hub-products-title" className="mt-1 text-xl font-black text-slate-950 sm:text-2xl">محصولات این حوزه</h2>
              </div>
              <p className="text-sm font-semibold text-slate-500">{products.length.toLocaleString("fa-IR")} محصول با معرفی عمومی</p>
            </div>
            <div className="mt-5 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => {
                const description = product.description?.trim() || product.tagline?.trim() || "برای این محصول توضیحی ثبت نشده است.";
                const titleDirection = textDirection(product.title);
                const descriptionDirection = textDirection(description);
                return (
                  <Link
                    key={product.slug}
                    href={`/products/${encodeURIComponent(product.slug)}`}
                    aria-label={`مشاهده معرفی ${product.title}`}
                    dir="rtl"
                    className="group flex min-h-[248px] flex-col rounded-2xl border border-slate-200 bg-white p-5 text-right transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_30px_rgba(76,29,149,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="rounded-full bg-violet-50 px-3 py-1 text-[11px] font-bold text-violet-800">محصول معرفی‌شده</span>
                      <span className="text-[11px] font-medium text-slate-400">رواج</span>
                    </div>
                    <h3
                      dir={titleDirection}
                      className={`mt-4 line-clamp-2 min-h-[3.5rem] text-lg font-black leading-7 text-slate-900 ${titleDirection === "rtl" ? "text-right" : "text-left"}`}
                    >
                      {product.title}
                    </h3>
                    <p
                      dir={descriptionDirection}
                      className={`mt-2 line-clamp-3 min-h-[5.25rem] text-sm leading-7 text-slate-600 ${descriptionDirection === "rtl" ? "text-right" : "text-left"}`}
                    >
                      {description}
                    </p>
                    <span className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-bold text-violet-700">
                      <span>مشاهده معرفی محصول</span>
                      <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1">←</span>
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="hub-guide-title" className="mt-12 border-y border-slate-200/80 py-9">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xs font-black text-violet-700">راهنمای انتخاب</p>
                <h2 id="hub-guide-title" className="mt-1 text-xl font-black text-slate-950 sm:text-2xl">پیش از انتخاب، این موارد را بررسی کن</h2>
              </div>
              <p className="max-w-xl text-sm leading-7 text-slate-500">چند معیار کاربردی برای مقایسه گزینه‌ها و انتخاب آگاهانه‌تر</p>
            </div>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {hub.checklist.map((item) => (
                <li key={item} className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4">
                  <span aria-hidden="true" className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-violet-50 text-sm font-black text-violet-700">✓</span>
                  <span className="text-sm font-semibold leading-7 text-slate-700">{item}</span>
                </li>
              ))}
            </ul>
            <nav aria-label="مسیرهای بیشتر در رواج" className="mt-5 flex flex-wrap gap-2 text-sm font-bold">
              <Link className="rounded-full bg-slate-100 px-4 py-2.5 text-slate-700 transition hover:bg-violet-50 hover:text-violet-800" href="/blog">راهنماهای مجلهٔ رواج</Link>
              <Link className="rounded-full bg-slate-100 px-4 py-2.5 text-slate-700 transition hover:bg-violet-50 hover:text-violet-800" href="/needs">نیازهای واقعی بازار</Link>
              <Link className="rounded-full bg-slate-100 px-4 py-2.5 text-slate-700 transition hover:bg-violet-50 hover:text-violet-800" href="/products">همهٔ محصولات</Link>
            </nav>
          </section>

          {relatedArticles.length ? (
            <section aria-labelledby="hub-related-articles-title" className="mt-12 pb-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-black text-violet-700">مطالعه بیشتر</p>
                  <h2 id="hub-related-articles-title" className="mt-1 text-xl font-black text-slate-950 sm:text-2xl">راهنماهای مرتبط با {hub.title}</h2>
                </div>
                <Link href="/blog" className="text-sm font-bold text-violet-700 transition hover:text-violet-900">همهٔ مطالب مجلهٔ رواج ←</Link>
              </div>
              <div className="mt-5 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {relatedArticles.map((article) => {
                  const titleDirection = textDirection(article.title);
                  const excerptDirection = textDirection(article.excerpt || "");
                  return (
                    <Link
                      key={article.slug}
                      href={`/blog/${encodeURIComponent(article.slug)}`}
                      dir="rtl"
                      className="group flex min-h-[220px] flex-col rounded-2xl border border-slate-200 bg-white p-5 transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-[0_12px_30px_rgba(76,29,149,0.06)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
                    >
                      <span className="w-fit rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold text-slate-600">راهنمای مجله</span>
                      <h3 dir={titleDirection} className={`mt-4 line-clamp-2 min-h-[3.5rem] text-base font-black leading-7 text-slate-900 ${titleDirection === "rtl" ? "text-right" : "text-left"}`}>{article.title}</h3>
                      <p dir={excerptDirection} className={`mt-2 line-clamp-3 min-h-[4.5rem] text-sm leading-6 text-slate-600 ${excerptDirection === "rtl" ? "text-right" : "text-left"}`}>{article.excerpt}</p>
                      <span className="mt-auto flex items-center justify-between border-t border-slate-100 pt-4 text-sm font-bold text-violet-700">
                        <span>مطالعه راهنما</span>
                        <span aria-hidden="true" className="transition-transform duration-200 group-hover:-translate-x-1">←</span>
                      </span>
                    </Link>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </main>
      <RavajFooter />
    </>
  );
}
