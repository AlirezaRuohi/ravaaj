import ProductAnalyticsDetailClient from "./_components/ProductAnalyticsDetailClient";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const [{ id }, search] = await Promise.all([params, searchParams]);
  const returnTo =
    typeof search.returnTo === "string" && search.returnTo.startsWith("/admin/products")
      ? search.returnTo
      : "/admin/products";
  return <ProductAnalyticsDetailClient id={id} returnTo={returnTo} />;
}
