import { ProductAdminClient } from "../../../_components/ProductAdminClient";

type EditPageParams = { id?: string };
type EditPageProps = { params: EditPageParams | Promise<EditPageParams> };

export default async function Page({ params }: EditPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  return <ProductAdminClient initialId={id} mode="edit" />;
}
