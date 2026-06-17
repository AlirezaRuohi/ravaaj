import { EntityDetailClient } from "../../_components/EntityDetailClient";

type DetailPageParams = { id?: string };
type DetailPageProps = { params: DetailPageParams | Promise<DetailPageParams> };

export default async function Page({ params }: DetailPageProps) {
  const resolvedParams = await params;
  const id = decodeURIComponent(String(resolvedParams?.id ?? ""));

  return <EntityDetailClient slug="manual-payments" id={id} />;
}
