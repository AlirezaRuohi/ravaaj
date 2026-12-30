import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { listQualifiedProductCategoryHubs } from "@/lib/seo/product-category-data";
import { ChevronDown } from "lucide-react";
import ProductListClient, { type ApiProduct } from "./ProductListClient";
import { PRODUCTS_FAQS, productsCollectionStructuredData, withProductsItemList } from "./seo-data";
import { serializeJsonLd } from "@/lib/seo/json-ld";
import { dbCountProducts, dbListProducts } from "@/lib/data/products";
import { resolveProductCategoryQuery } from "@/lib/product-categories";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const PRODUCTS_PER_PAGE = 16;
const PODIUM_SIZE = 3;
const FEATURED_PLACEMENT_ENABLED = false;
const FEATURED_PLACEMENT_AUTO_LIMIT = 8;

// Filtering does not create new SEO landing pages: all query variants refer to /products.
export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}): Promise<Metadata> {
  const params = await searchParams;
  return Object.keys(params).some((key) => ["category", "page", "sort", "type", "q", "status"].includes(key))
    ? { robots: { index: false, follow: true }, alternates: { canonical: "/products" } }
    : {};
}

type ProductsPageSort = "hot" | "newest" | "support";

function resolveInitialSort(raw?: string | string[]): ProductsPageSort {
  const value = (Array.isArray(raw) ? raw[0] : raw)?.trim().toLowerCase();
  if (value === "newest") return "newest";
  if (value === "support") return "support";
  if (value === "top" || value === "popular" || value === "hot") return "hot";
  return "hot";
}

async function getInitialProducts(
  category?: string,
  kindGroup?: "website" | "app" | "digital",
  sort: "popular" | "newest" | "support" = "popular",
): Promise<{
  products: ApiProduct[];
  sponsoredProducts: ApiProduct[];
  total: number;
  totalPages: number;
  loaded: boolean;
}> {
  try {
    const options = {
      page: 1,
      pageSize: PRODUCTS_PER_PAGE,
      sort,
      category,
      kindGroup,
    };
    const [products, total] = await Promise.all([
      dbListProducts(options),
      dbCountProducts(options),
    ]);
    return {
      loaded: true,
      products,
      // تا زمان اتصال به پنل ادمین، چند محصول عمومی بعد از سه رتبه برتر به‌صورت خودکار انتخاب می‌شوند.
      sponsoredProducts: FEATURED_PLACEMENT_ENABLED
        ? products.slice(3, 3 + FEATURED_PLACEMENT_AUTO_LIMIT)
        : [],
      total,
      totalPages: Math.max(1, Math.ceil(total / PRODUCTS_PER_PAGE)),
    };
  } catch (error) {
    console.error("[products:page] initial server render failed", error);
    return {
      loaded: false,
      products: [],
      sponsoredProducts: [],
      total: 0,
      totalPages: 1,
    };
  }
}

async function getGlobalTopProducts(): Promise<ApiProduct[]> {
  try {
    return await dbListProducts({ page: 1, pageSize: PODIUM_SIZE, sort: "popular" });
  } catch (error) {
    console.error("[products:page] global ranking failed", error);
    return [];
  }
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; type?: string | string[]; sort?: string | string[] }>;
}) {
  const params = await searchParams;
  const rawCategory = Array.isArray(params.category)
    ? params.category[0]
    : params.category;
  const category = resolveProductCategoryQuery(rawCategory);
  const rawType = Array.isArray(params.type) ? params.type[0] : params.type;
  const kindGroup = rawType === "website" || rawType === "app" || rawType === "digital" ? rawType : undefined;
  const initialSort = resolveInitialSort(params.sort);
  const dbSort = initialSort === "newest" ? "newest" : initialSort === "support" ? "support" : "popular";
  const [initial, globalTopProducts] = await Promise.all([
    getInitialProducts(category, kindGroup, dbSort),
    category || kindGroup ? getGlobalTopProducts() : dbSort !== "popular" ? getGlobalTopProducts() : Promise.resolve(undefined),
  ]);
  const topProducts = globalTopProducts ?? initial.products.slice(0, PODIUM_SIZE);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(category || kindGroup || dbSort !== "popular" ? productsCollectionStructuredData : withProductsItemList(initial.products)),
        }}
      />
      <ProductListClient
        key={JSON.stringify([category, kindGroup, initialSort])}
        initialCategory={category}
        initialKind={kindGroup}
        initialSort={initialSort}
        initialProducts={initial.products}
        initialTopProducts={topProducts}
        initialSponsoredProducts={initial.sponsoredProducts}
        initialTotal={initial.total}
        initialTotalPages={initial.totalPages}
        initialDataLoaded={initial.loaded}
      />
      <Suspense fallback={null}><ProductsSeoContent /></Suspense>
    </>
  );
}

async function ProductsSeoContent() {
  const qualifiedHubs = await listQualifiedProductCategoryHubs();
  return (
    <section
      aria-labelledby="products-seo-heading"
      className="border-t border-violet-100/80 bg-[#FBFAFF] px-3 pb-16 pt-8 sm:px-5 sm:pb-20 sm:pt-10 lg:px-8 xl:px-10"
    >
      <div className="mx-auto w-full max-w-[1760px]">
        <div className="rounded-[1.75rem] border border-violet-100 bg-white p-5 shadow-[0_18px_54px_rgba(76,29,149,0.06)] sm:rounded-[2rem] sm:p-8 lg:p-10">
          <div className="max-w-4xl">
            <p className="text-xs font-black text-violet-700 sm:text-sm">
              کشف محصولات دیجیتال ایران
            </p>
            <h2
              id="products-seo-heading"
              className="mt-3 text-2xl font-black tracking-[-0.035em] text-slate-950 sm:text-3xl lg:text-4xl"
            >
              محصولات دیجیتال ایرانی را با سیگنال‌های واقعی جامعه کشف کنید
            </h2>
            <p className="mt-4 text-sm font-semibold leading-8 text-slate-600 sm:text-base sm:leading-9">
              رواج فقط یک فهرست لینک نیست. اینجا می‌توانید محصولات دیجیتال ایرانی،
              ابزارها، اپلیکیشن‌ها و محصولات تازه را ببینید و در کنار اطلاعات هر
              محصول، سیگنال‌هایی مثل حمایت، رأی، گفت‌وگو و وضعیت رشد را هم دنبال
              کنید. هدف این است که کشف محصول به شناخت بهتر بازار و تصمیم‌گیری
              دقیق‌تر برای سازنده‌ها و کاربران کمک کند.
            </p>
          </div>

          {qualifiedHubs.length > 0 ? (
            <nav className="mt-7 border-t border-violet-100 pt-6" aria-label="کشف محصولات بر اساس موضوع">
              <h3 className="text-lg font-black text-slate-900">کشف محصولات بر اساس موضوع</h3>
              <div className="mt-4 flex flex-wrap gap-3">
                {qualifiedHubs.map(({ hub }) => (
                  <Link key={hub.slug} href={hub.href} className="rounded-full border border-violet-200 bg-violet-50 px-4 py-2 text-sm font-black text-violet-700 hover:bg-violet-100">
                    {hub.title}
                  </Link>
                ))}
              </div>
            </nav>
          ) : null}
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <article className="rounded-[1.4rem] border border-slate-100 bg-slate-50/70 p-5">
              <h3 className="text-lg font-black text-slate-900">
                از نیاز واقعی تا معرفی محصول
              </h3>
              <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">
                با مرور{" "}
                <Link
                  href="/needs"
                  className="font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
                >
                  نیازهای واقعی بازار
                </Link>{" "}
                می‌توانید مسئله‌ها و تقاضاهای موجود را ببینید و بعد برای
                اعتبارسنجی، پیش‌لانچ، جذب کاربران اولیه و معرفی محصول از مسیر{" "}
                <Link
                  href="/launch"
                  className="font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
                >
                  لانچ و رشد محصول در رواج
                </Link>{" "}
                استفاده کنید.
              </p>
            </article>

            <article className="rounded-[1.4rem] border border-slate-100 bg-slate-50/70 p-5">
              <h3 className="text-lg font-black text-slate-900">
                محصولات تازه و در حال رشد
              </h3>
              <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">
                برای دنبال‌کردن محصولات تازه، تغییرات مهم و سیگنال‌های قابل‌توجه،
                بخش{" "}
                <Link
                  href="/weekly-discovery"
                  className="font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
                >
                  کشف هفتگی رواج
                </Link>{" "}
                را ببینید. محتوای تحلیلی مرتبط با ساخت، معرفی و رشد محصول نیز در{" "}
                <Link
                  href="/blog"
                  className="font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
                >
                  وبلاگ رواج
                </Link>{" "}
                منتشر می‌شود.
              </p>
            </article>

            <article className="rounded-[1.4rem] border border-slate-100 bg-slate-50/70 p-5">
              <h3 className="text-lg font-black text-slate-900">
                بازخورد و همراهی با سازنده‌ها
              </h3>
              <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">
                رشد محصول فقط با دیده‌شدن تمام نمی‌شود. در رواج می‌توانید بازخورد
                و واکنش جامعه را دنبال کنید و از طریق{" "}
                <Link
                  href="/hamrahi"
                  className="font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
                >
                  همراهی‌ها
                </Link>{" "}
                به فرصت‌های مشارکت و همکاری نزدیک‌تر با سازنده‌ها برسید.
              </p>
            </article>
          </div>

          <div className="mt-7 rounded-[1.25rem] border border-violet-100 bg-violet-50/70 p-5 sm:p-6">
            <h3 className="text-lg font-black text-slate-950">برای انتخاب محصول مناسب نیازت، از این راهنما شروع کن</h3>
            <p className="mt-2 text-sm font-semibold leading-7 text-slate-600">
              معیارهای تناسب با نیاز، امکانات، هزینه، امنیت و مقایسه ابزارهای دیجیتال ایرانی را در یک راهنمای کاربردی مرور کن.
            </p>
            <Link
              href="/guide/discover-iranian-digital-tools"
              className="mt-3 inline-flex font-black text-violet-700 underline decoration-violet-200 underline-offset-4 hover:text-violet-900"
            >
              راهنمای انتخاب و مقایسه محصولات دیجیتال ایرانی
            </Link>
          </div>

          <div className="mt-9 border-t border-slate-100 pt-8">
            <h2 className="text-2xl font-black tracking-[-0.03em] text-slate-950">
              سوال‌های رایج درباره کشف و معرفی محصول در رواج
            </h2>
            <div className="mt-5 grid gap-3 lg:grid-cols-2">
              {PRODUCTS_FAQS.map((item) => (
                <details
                  key={item.question}
                  className="group rounded-[1.25rem] border border-violet-100 bg-white p-4 open:bg-violet-50/40 sm:p-5"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 rounded-xl text-sm font-black leading-7 text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 sm:text-base [&::-webkit-details-marker]:hidden">
                    <span>{item.question}</span>
                    <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-violet-100 bg-violet-50 text-violet-700 transition-all duration-300 ease-out group-hover:border-violet-200 group-hover:bg-violet-100 group-open:rotate-180 group-open:bg-violet-700 group-open:text-white">
                      <ChevronDown className="h-5 w-5" />
                    </span>
                  </summary>
                  <p className="mt-3 text-sm font-semibold leading-7 text-slate-600">
                    {item.answer}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
