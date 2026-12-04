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
      <main dir="rtl" lang="fa" className="min-h-screen bg-[#FBFAFF] px-4 py-10 text-slate-950 sm:px-8 sm:py-14">
        <div className="mx-auto max-w-6xl">
          <nav aria-label="مسیر صفحه" className="mb-8 flex flex-wrap gap-3 text-xs font-bold text-violet-700">
            <Link href="/">رواج</Link><span aria-hidden="true">/</span>
            <Link href="/categories">دسته‌بندی‌ها</Link><span aria-hidden="true">/</span>
            <span aria-current="page" className="text-slate-600">{hub.title}</span>
          </nav>
          <header className="rounded-[2rem] border border-violet-100 bg-white p-6 shadow-sm sm:p-10">
            <p className="text-sm font-black text-violet-700">کشف موضوعی محصولات دیجیتال</p>
            <h1 className="mt-3 text-3xl font-black leading-relaxed sm:text-4xl">محصولات {hub.title}</h1>
            <p className="mt-5 max-w-3xl text-base font-semibold leading-9 text-slate-600">{hub.description}</p>
            <p className="mt-3 max-w-3xl text-sm leading-8 text-slate-600">{hub.focus}</p>
            <p className="mt-4 text-xs font-bold text-slate-500">این فهرست فقط محصولات دارای معرفی عمومی را نشان می‌دهد؛ ترتیب نمایش و شرح محصول، تأیید مستقل کیفیت یا توصیهٔ خرید نیست.</p>
          </header>

          <section aria-labelledby="hub-products-title" className="mt-10">
            <h2 id="hub-products-title" className="text-2xl font-black">محصولات منتشرشده در این حوزه</h2>
            <p className="mt-2 text-sm text-slate-500">{products.length.toLocaleString("fa-IR")} محصول با توضیحات عمومی قابل بررسی</p>
            <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {products.map((product) => (
                <article key={product.slug} className="flex flex-col rounded-3xl border border-violet-100 bg-white p-5 shadow-sm">
                  <h3 className="text-lg font-black leading-8 text-slate-900">{product.title}</h3>
                  <p className="mt-3 line-clamp-4 flex-1 text-sm leading-8 text-slate-600">{product.description || product.tagline}</p>
                  <Link href={`/products/${encodeURIComponent(product.slug)}`} className="mt-6 inline-flex font-black text-violet-700 underline underline-offset-4">
                    مشاهدهٔ معرفی {product.title}
                  </Link>
                </article>
              ))}
            </div>
          </section>

          <section aria-labelledby="hub-guide-title" className="mt-10 rounded-3xl border border-slate-200 bg-white p-6 sm:p-9">
            <h2 id="hub-guide-title" className="text-2xl font-black">پیش از انتخاب چه چیزهایی را بررسی کنیم؟</h2>
            <ul className="mt-5 grid list-disc gap-3 pr-6 text-sm font-semibold leading-8 text-slate-600 sm:grid-cols-2">
              {hub.checklist.map((item) => <li key={item}>{item}</li>)}
            </ul>
            <div className="mt-7 flex flex-wrap gap-4 text-sm font-black text-violet-700">
              <Link href="/blog">راهنماهای مجلهٔ رواج</Link>
              <Link href="/needs">نیازهای واقعی بازار</Link>
              <Link href="/products">همهٔ محصولات</Link>
            </div>
          </section>

          {relatedArticles.length ? (
            <section aria-labelledby="hub-related-articles-title" className="mt-10">
              <h2 id="hub-related-articles-title" className="text-2xl font-black text-slate-950">راهنماهای مرتبط با {hub.title}</h2>
              <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {relatedArticles.map((article) => (
                  <article key={article.slug} className="rounded-3xl border border-violet-100 bg-white p-5 shadow-sm">
                    <h3 className="text-base font-black leading-8 text-slate-900">
                      <Link href={`/blog/${encodeURIComponent(article.slug)}`} className="hover:text-violet-700">{article.title}</Link>
                    </h3>
                    <p className="mt-3 text-sm leading-7 text-slate-600">{article.excerpt}</p>
                    <Link href={`/blog/${encodeURIComponent(article.slug)}`} className="mt-4 inline-flex text-sm font-black text-violet-700 underline underline-offset-4">مطالعه راهنما</Link>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </main>
      <RavajFooter />
    </>
  );
}
