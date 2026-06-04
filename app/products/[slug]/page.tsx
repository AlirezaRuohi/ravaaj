import RavajProductDetailPage from "@/components/products/RavajProductDetailPage";
import { getProductBySlug, listProducts } from "../../../lib/ravaj-products";
import { notFound } from "next/navigation";
import RavajHeader from "@/components/layout/Header";
import RavajFooter from "@/components/layout/Footer";

type ProductPageParams = {
  slug: string;
};

type ProductPageProps = {
  params: ProductPageParams | Promise<ProductPageParams>;
};

export function generateStaticParams() {
  return listProducts().map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) {
    return {
      title: "محصول پیدا نشد | رواج",
    };
  }

  return {
    title: `${product.name} | رواج`,
    description: product.tagline,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);

  if (!product) notFound();

  return (
    <>
      <RavajProductDetailPage  key={product.slug} product={product} />
    </>
  );
}
