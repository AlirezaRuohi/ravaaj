import RavajProductDetailPage from "@/components/products/RavajProductDetailPage";
import { dbGetProductBySlug, dbIncrementProductView } from "@/lib/data/products";
import { getEntityCounts, getEntityState } from "@/lib/data/interactions";
import { getSessionUserId } from "@/lib/auth/session";
import { decodeSlug } from "@/lib/slugify";
import { notFound, permanentRedirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

type ProductPageParams = {
  slug: string;
};

type ProductPageProps = {
  params: ProductPageParams | Promise<ProductPageParams>;
};

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = await dbGetProductBySlug(slug);

  if (!product) {
    // قالبِ سکشن «| رواج» را اضافه می‌کند؛ پس اینجا فقط بخشِ مخصوصِ صفحه را می‌دهیم.
    return { title: "محصول پیدا نشد" };
  }

  const desc = product.tagline || product.description?.slice(0, 160) || `«${product.name}» در رواج`;
  return {
    title: product.name,
    description: desc,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: `${product.name} | رواج`,
      description: desc,
      type: "website",
      images: product.gallery?.[0]?.src ? [{ url: product.gallery[0].src }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug: rawSlug } = await params;
  const slug = decodeSlug(rawSlug);

  // وضعیت تعامل کاربر را همین‌جا (سمت سرور) می‌خوانیم تا دکمه‌ها از همان اولین رندر درست باشند
  // و دیگر بعد از رفرش با تأخیر تغییر نکنند.
  const userId = await getSessionUserId();
  const product = await dbGetProductBySlug(slug, userId ?? undefined);

  if (!product) {
    const existing = await prisma.product.findUnique({ where: { slug }, select: { status: true } });
    if (existing?.status === "removed") {
      permanentRedirect(`/removed/products/${encodeURIComponent(slug)}`);
    }
    notFound();
  }

  // بازدیدِ این صفحه را بشمار (بازدیدِ خودِ سازنده نادیده گرفته می‌شود)
  await dbIncrementProductView(slug, userId ?? undefined);

  const [counts, state] = await Promise.all([
    getEntityCounts("product", slug),
    userId ? getEntityState(userId, "product", slug) : Promise.resolve(undefined),
  ]);

  return (
    <RavajProductDetailPage
      key={product.slug}
      product={product}
      initialInteraction={{ state, counts, loggedIn: Boolean(userId) }}
    />
  );
}
