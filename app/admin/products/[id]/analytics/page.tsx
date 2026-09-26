import ProductAnalyticsDetailClient from "./_components/ProductAnalyticsDetailClient";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <ProductAnalyticsDetailClient id={(await params).id} />;
}
