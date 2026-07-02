import { ProductAdminClient } from "../../_components/ProductAdminClient";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  return <ProductAdminClient initialId={id} mode="detail" />;
}
